import { useState, useRef, useCallback, useEffect } from 'react';
import type { VideoOverlayRenderOptions } from '@/lib/videoOverlays';
import { compositeVideoFrame, compositeStageLayers, type StageCompositeContext } from '@/lib/videoOverlays';
import { VIDEO_RESOLUTION_DIMS, type VideoResolution, type VideoStageLayer } from '@/lib/videoStudioTypes';
import { setAdaptiveActive, resetAdaptivePerformance } from '@/lib/adaptivePerformance';
import { emit } from '@/lib/starbloomEvents';

export interface VideoRecordOptions {
  fps?: 30 | 60;
  format?: 'mp4' | 'webm';
  resolution?: VideoResolution;
  fileName?: string;
  overlays?: VideoOverlayRenderOptions;
  getOverlays?: () => VideoOverlayRenderOptions;
  getStageLayers?: () => VideoStageLayer[];
  getStageContext?: () => StageCompositeContext;
  adaptivePerformance?: boolean;
  durationSec?: number;
  explicitDuration?: boolean;
  stopWhenSettled?: () => boolean;
  settledTailSec?: number;
  onStepFrame?: (frame: number, totalFrames: number, dtSec: number) => void | Promise<void>;
  skipServerExport?: boolean;
  onComplete?: (result: { filename: string }) => void;
  onStop?: () => void;
}

export interface FrameExactRenderOptions {
  fps: 30 | 60;
  format: 'mp4' | 'webm';
  resolution: VideoResolution;
  durationSec: number;
  fileName?: string;
  getStageLayers: () => VideoStageLayer[];
  getStageContext: () => StageCompositeContext;
  onStepFrame?: (frame: number, totalFrames: number, dtSec: number) => void | Promise<void>;
  onError?: (message: string) => void;
  suppressDownload?: boolean;
  onComplete?: (result: { jobId: string; downloadUrl: string | null }) => void;
  stopWhenSettled?: () => boolean;
  settledTailSec?: number;
  explicitDuration?: boolean;
}

export interface RenderProgressState {
  frame: number;
  totalFrames: number;
}

function getSupportedMimeType(): string {
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
  for (const t of types) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) {
      return t;
    }
  }
  return 'video/webm';
}

function triggerDownloadUrl(url: string, filename: string): void {
  const link = document.createElement('a');
  const shouldAppendFilename = url.startsWith('/api/video/download') && filename.trim().length > 0;
  link.href = shouldAppendFilename
    ? `${url}${url.includes('?') ? '&' : '?'}filename=${encodeURIComponent(filename)}`
    : url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function waitAnimationFrames(count = 1): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode canvas PNG frame'));
    }, 'image/png');
  });
}

export function useVideoRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isFrameExact, setIsFrameExact] = useState(true);
  const [renderProgress, setRenderProgress] = useState<RenderProgressState | null>(null);
  const [encodeProgress, setEncodeProgress] = useState<number | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const optionsRef = useRef<VideoRecordOptions>({});
  const rafRef = useRef<number | null>(null);
  const isLoopActiveRef = useRef(false);
  const frameCancelRef = useRef(false);

  useEffect(() => {
    return () => {
      frameCancelRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      isLoopActiveRef.current = false;
      setAdaptiveActive(false);
      resetAdaptivePerformance();
      emit('starbloom:videorendermode', { active: false });
    };
  }, []);

  const preloadLogoImages = (
    layers: VideoStageLayer[],
  ): { cache: Record<string, HTMLImageElement>; ready: Promise<void> } => {
    const cache: Record<string, HTMLImageElement> = {};
    const pending: Promise<void>[] = [];
    for (const layer of layers) {
      if (layer.kind === 'logo' && layer.src) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const waitForLoad = new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, 2000);
          img.onload = () => finish();
          img.onerror = () => finish();
          img.src = layer.src!;
          if (img.complete && img.naturalWidth > 0) {
            finish();
          } else if (typeof img.decode === 'function') {
            img.decode().then(finish, finish);
          }
        });
        pending.push(waitForLoad);
        cache[layer.id] = img;
      }
    }
    return {
      cache,
      ready: pending.length > 0 ? Promise.all(pending).then(() => undefined) : Promise.resolve(),
    };
  };

  const startRecording = useCallback((options: VideoRecordOptions = {}) => {
    setError(null);
    setEncodeProgress(null);
    setIsFrameExact(false);
    optionsRef.current = options;
    const fps = options.fps ?? 60;
    const adaptiveMode = options.adaptivePerformance ?? true;
    setAdaptiveActive(adaptiveMode);

    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      setError('WebGL Canvas not found in DOM');
      return false;
    }

    try {
      let targetStream: MediaStream | null = null;
      const hasStageLayers = typeof options.getStageLayers === 'function';
      const hasLegacyOverlays = Boolean(options.getOverlays || options.overlays);
      const shouldStepScene = hasStageLayers || typeof options.onStepFrame === 'function';

      if (hasStageLayers || hasLegacyOverlays) {
        try {
          const dims = options.resolution ? VIDEO_RESOLUTION_DIMS[options.resolution] : null;
          const targetW = dims ? dims.width : canvas.width || 1920;
          const targetH = dims ? dims.height : canvas.height || 1080;
          const compositeCanvas = document.createElement('canvas');
          compositeCanvas.width = targetW;
          compositeCanvas.height = targetH;
          const ctx = compositeCanvas.getContext('2d');

          const capturableCanvas = compositeCanvas as HTMLCanvasElement & {
            captureStream?: (frameRate?: number) => MediaStream;
          };
          if (ctx && typeof capturableCanvas.captureStream === 'function') {
            let logoImg: HTMLImageElement | null = null;
            const stageLogos =
              hasStageLayers && options.getStageLayers ? preloadLogoImages(options.getStageLayers()).cache : {};
            const initial = options.getOverlays ? options.getOverlays() : options.overlays;
            const customLogoSrc =
              initial && 'customLogo' in initial ? (initial as { customLogo?: unknown }).customLogo : undefined;
            if (customLogoSrc && typeof customLogoSrc === 'string') {
              logoImg = new Image();
              logoImg.crossOrigin = 'anonymous';
              logoImg.src = customLogoSrc;
            }

            const drawCompositeFrame = (sourceCanvas: HTMLCanvasElement) => {
              if (compositeCanvas.width !== targetW || compositeCanvas.height !== targetH) {
                compositeCanvas.width = targetW;
                compositeCanvas.height = targetH;
              }
              if (hasStageLayers && options.getStageLayers) {
                const layers = options.getStageLayers();
                const stageCtx = options.getStageContext ? options.getStageContext() : {};
                compositeStageLayers(ctx, sourceCanvas, layers, {
                  ...stageCtx,
                  logoImages: { ...stageLogos, ...stageCtx.logoImages },
                });
              } else {
                const currentOverlays = options.getOverlays ? options.getOverlays() : options.overlays;
                if (currentOverlays) {
                  compositeVideoFrame(ctx, sourceCanvas, {
                    ...currentOverlays,
                    customLogoImg: currentOverlays.customLogoImg ?? logoImg,
                  });
                } else {
                  ctx.drawImage(sourceCanvas, 0, 0, compositeCanvas.width, compositeCanvas.height);
                }
              }
            };

            isLoopActiveRef.current = true;
            if (shouldStepScene) {
              emit('starbloom:videorendermode', {
                active: true,
                durationSec: options.durationSec,
                explicitDuration: options.explicitDuration,
              });
            }

            const totalDurationSec =
              typeof options.durationSec === 'number' && options.durationSec > 0 ? options.durationSec : 0;
            const totalFrames = Math.max(1, Math.round((totalDurationSec || 1) * fps));
            const fixedDtSec = 1 / fps;
            const settledTailSec = options.settledTailSec ?? 2.5;
            let lastTickMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            let elapsedSec = 0;
            let settledAccumSec = 0;
            let stepInFlight = false;

            const scheduleNextTick = () => {
              if (isLoopActiveRef.current) {
                rafRef.current = requestAnimationFrame(renderLoop);
              }
            };

            const renderLoop = () => {
              if (!isLoopActiveRef.current) return;
              if (stepInFlight) {
                scheduleNextTick();
                return;
              }

              const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
              const dtSec = Math.min(0.1, Math.max(1 / 120, (nowMs - lastTickMs) / 1000));
              lastTickMs = nowMs;

              if (!shouldStepScene) {
                drawCompositeFrame(canvas);
                scheduleNextTick();
                return;
              }

              elapsedSec += dtSec;
              const frameIndex = totalDurationSec > 0 ? Math.min(totalFrames - 1, Math.floor(elapsedSec * fps)) : 0;

              const runStep = async () => {
                stepInFlight = true;
                try {
                  if (options.onStepFrame) {
                    await options.onStepFrame(frameIndex, totalFrames, fixedDtSec);
                  }
                  if (!isLoopActiveRef.current) return;

                  // Synchronously composite inside onRendered right after R3F advance(),
                  // because Scene uses preserveDrawingBuffer: false.
                  let rendered = false;
                  emit('starbloom:videostepframe', {
                    dtSec,
                    onRendered: (glCanvas: HTMLCanvasElement) => {
                      rendered = true;
                      drawCompositeFrame(glCanvas);
                    },
                  });
                  if (!rendered) {
                    drawCompositeFrame(canvas);
                  }

                  if (options.stopWhenSettled) {
                    if (elapsedSec >= 3 && options.stopWhenSettled()) {
                      settledAccumSec += dtSec;
                    } else {
                      settledAccumSec = 0;
                    }
                  }

                  const hitDurationLimit = totalDurationSec > 0 && elapsedSec >= totalDurationSec;
                  const hitSettledLimit = Boolean(options.stopWhenSettled) && settledAccumSec >= settledTailSec;
                  if (hitDurationLimit || hitSettledLimit) {
                    isLoopActiveRef.current = false;
                    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                      mediaRecorderRef.current.stop();
                    }
                    return;
                  }
                } finally {
                  stepInFlight = false;
                }
                scheduleNextTick();
              };

              void runStep();
            };
            renderLoop();

            // @ts-ignore - captureStream exists on HTMLCanvasElement in modern browsers
            targetStream = compositeCanvas.captureStream(fps);
          }
        } catch {
          // Fallback to direct WebGL stream
        }
      }

      if (!targetStream) {
        // @ts-ignore - captureStream exists on HTMLCanvasElement in modern browsers
        targetStream = canvas.captureStream ? canvas.captureStream(fps) : null;
      }

      if (!targetStream) {
        setError('Canvas captureStream not supported by this browser');
        return false;
      }

      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(targetStream, {
        mimeType,
        videoBitsPerSecond:
          options.resolution === '4k' ? 16_000_000 : options.resolution === '1080p' ? 8_000_000 : 4_500_000,
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        isLoopActiveRef.current = false;
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);

        emit('starbloom:videorendermode', { active: false });
        setAdaptiveActive(false);
        resetAdaptivePerformance();
        targetStream?.getTracks().forEach((track) => track.stop());

        try {
          const blob = new Blob(chunksRef.current, { type: mimeType });
          if (blob.size === 0) {
            setError('No video data captured');
            return;
          }

          const format = optionsRef.current.format ?? 'mp4';
          const now = new Date();
          const dateStr = now.toISOString().slice(0, 10);
          const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
          const filename = optionsRef.current.fileName || `starbloom-${dateStr}-${timeStr}.${format}`;

          if (optionsRef.current.skipServerExport) {
            const localUrl = URL.createObjectURL(blob);
            triggerDownloadUrl(localUrl, filename);
            setTimeout(() => URL.revokeObjectURL(localUrl), 10_000);
            optionsRef.current.onComplete?.({ filename });
            return;
          }

          setIsProcessing(true);
          try {
            const res = await fetch(`/api/video/export?format=${format}&fps=${fps}`, {
              method: 'POST',
              headers: { 'Content-Type': mimeType },
              body: blob,
            });

            if (!res.ok) {
              throw new Error(`Export server error ${res.status}`);
            }

            const data = (await res.json()) as { downloadUrl?: string };
            const downloadUrl = data.downloadUrl || URL.createObjectURL(blob);
            triggerDownloadUrl(downloadUrl, filename);
          } catch {
            const localUrl = URL.createObjectURL(blob);
            const fallbackName = filename.replace(/\.mp4$/, '.webm');
            triggerDownloadUrl(localUrl, fallbackName);
          } finally {
            setIsProcessing(false);
          }
        } finally {
          optionsRef.current.onStop?.();
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setIsRecording(true);
      setDurationSec(0);

      timerRef.current = setInterval(() => {
        setDurationSec((prev) => prev + 1);
      }, 1000);

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize MediaRecorder';
      setError(msg);
      return false;
    }
  }, []);

  const stopRecording = useCallback(() => {
    isLoopActiveRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAdaptiveActive(false);
    resetAdaptivePerformance();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  /**
   * Deterministic offline frame-by-frame renderer (`dt = 1 / fps`), driving R3F via
   * `advance(clock.elapsedTime + dt)` so icons, lasers, avatars, and camera move cleanly
   * without wall-clock jitter.
   */
  const startFrameExactRender = useCallback(async (options: FrameExactRenderOptions): Promise<boolean> => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      const msg = 'WebGL Canvas not found in DOM';
      setError(msg);
      options.onError?.(msg);
      return false;
    }

    frameCancelRef.current = false;
    setError(null);
    setIsFrameExact(true);
    setIsRecording(true);
    setIsProcessing(false);
    setEncodeProgress(null);
    setAdaptiveActive(false);
    resetAdaptivePerformance();
    emit('starbloom:videorendermode', {
      active: true,
      durationSec: options.durationSec,
      explicitDuration: Boolean(options.explicitDuration),
    });

    const totalFrames = Math.max(1, Math.round(options.durationSec * options.fps));
    const dtSec = 1 / options.fps;
    const { width: targetW, height: targetH } = VIDEO_RESOLUTION_DIMS[options.resolution];

    setRenderProgress({ frame: 0, totalFrames });

    try {
      const initRes = await fetch(`/api/video/export?mode=frames&format=${options.format}&fps=${options.fps}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Network error';
        throw new Error(`Init export request failed (${msg})`);
      });
      if (!initRes.ok) {
        throw new Error(`Failed to initialize export job (${initRes.status})`);
      }
      const initData = (await initRes.json()) as { jobId?: string; id?: string };
      const jobId = initData.jobId || initData.id;
      if (!jobId) {
        throw new Error('Missing export jobId from server');
      }

      const compositeCanvas = document.createElement('canvas');
      compositeCanvas.width = targetW;
      compositeCanvas.height = targetH;
      const ctx = compositeCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to create 2D composite context');
      }

      const preloadedLogos = preloadLogoImages(options.getStageLayers());
      await preloadedLogos.ready;

      const drawCompositeFrame = (sourceCanvas: HTMLCanvasElement) => {
        const layers = options.getStageLayers();
        const stageCtx = options.getStageContext();
        ctx.clearRect(0, 0, targetW, targetH);
        compositeStageLayers(ctx, sourceCanvas, layers, {
          ...stageCtx,
          logoImages: { ...preloadedLogos.cache, ...stageCtx.logoImages },
        });
      };

      const minExploreFrames = Math.round(options.fps * 3);
      let actualFrames = totalFrames;
      let settledSinceFrame: number | null = null;

      for (let frame = 0; frame < totalFrames; frame += 1) {
        if (frameCancelRef.current) {
          setIsRecording(false);
          setRenderProgress(null);
          return false;
        }

        await options.onStepFrame?.(frame, totalFrames, dtSec);
        if (frameCancelRef.current) {
          setIsRecording(false);
          setRenderProgress(null);
          return false;
        }

        await waitAnimationFrames(1);

        let capturedViaClock = false;
        emit<{ dtSec?: number; onRendered?: (webglCanvas: HTMLCanvasElement) => void }>('starbloom:videostepframe', {
          dtSec,
          onRendered: (webglCanvas) => {
            capturedViaClock = true;
            drawCompositeFrame(webglCanvas);
          },
        });
        if (!capturedViaClock) {
          drawCompositeFrame(canvas);
        }

        const pngBlob = await canvasToPngBlob(compositeCanvas);
        const frameRes = await fetch(`/api/video/frame?jobId=${encodeURIComponent(jobId)}&index=${frame}`, {
          method: 'POST',
          headers: { 'Content-Type': 'image/png' },
          body: pngBlob,
        }).catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Network error';
          throw new Error(`Uploading frame ${frame} failed (${msg})`);
        });
        if (!frameRes.ok) {
          throw new Error(`Failed uploading frame ${frame} (${frameRes.status})`);
        }
        setRenderProgress({ frame: frame + 1, totalFrames });

        if (frame >= minExploreFrames && options.stopWhenSettled?.()) {
          if (settledSinceFrame === null) settledSinceFrame = frame;
          if ((frame - settledSinceFrame) * dtSec >= (options.settledTailSec ?? 2.5)) {
            actualFrames = frame + 1;
            setRenderProgress({ frame: actualFrames, totalFrames: actualFrames });
            break;
          }
        } else {
          settledSinceFrame = null;
        }
      }

      if (frameCancelRef.current) {
        setIsRecording(false);
        setRenderProgress(null);
        return false;
      }

      setIsRecording(false);
      setIsProcessing(true);
      setEncodeProgress(50);

      const finalRes = await fetch(
        `/api/video/finalize?jobId=${encodeURIComponent(jobId)}&totalFrames=${actualFrames}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        },
      ).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Network error';
        throw new Error(`Finalize request failed (${msg})`);
      });
      if (!finalRes.ok) {
        throw new Error(`Finalization failed (${finalRes.status})`);
      }
      const finalData = (await finalRes.json()) as {
        jobId?: string;
        status?: string;
        progress?: number;
        downloadUrl?: string | null;
        error?: string | null;
      };
      const resolvedJobId = finalData.jobId || jobId;
      let jobStatus = finalData.status;
      let downloadUrl = finalData.downloadUrl ?? null;
      let jobError = finalData.error ?? null;
      if (typeof finalData.progress === 'number') {
        setEncodeProgress(Math.max(50, Math.min(100, finalData.progress)));
      }

      while (!downloadUrl && jobStatus !== 'done') {
        if (jobStatus === 'error') {
          throw new Error(jobError || 'Video encoding failed');
        }
        if (frameCancelRef.current) {
          setIsRecording(false);
          setRenderProgress(null);
          return false;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (frameCancelRef.current) {
          setIsRecording(false);
          setRenderProgress(null);
          return false;
        }
        const statusRes = await fetch(`/api/video/status?jobId=${encodeURIComponent(resolvedJobId)}`, {
          cache: 'no-store',
        }).catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Network error';
          throw new Error(`Status polling failed (${msg})`);
        });
        if (!statusRes.ok) {
          throw new Error(`Failed polling export status (${statusRes.status})`);
        }
        const statusData = (await statusRes.json()) as {
          status?: string;
          progress?: number;
          downloadUrl?: string | null;
          error?: string | null;
        };
        jobStatus = statusData.status;
        downloadUrl = statusData.downloadUrl ?? null;
        jobError = statusData.error ?? null;
        if (typeof statusData.progress === 'number') {
          setEncodeProgress(Math.max(50, Math.min(100, statusData.progress)));
        }
      }

      setEncodeProgress(100);

      if (downloadUrl && !options.suppressDownload) {
        const fallbackName = `starbloom-${new Date().toISOString().slice(0, 10)}.${options.format}`;
        triggerDownloadUrl(downloadUrl, options.fileName || fallbackName);
      }
      options.onComplete?.({ jobId: resolvedJobId, downloadUrl });

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Frame-exact rendering failed';
      setError(msg);
      options.onError?.(msg);
      return false;
    } finally {
      emit('starbloom:videorendermode', { active: false });
      setIsRecording(false);
      setIsProcessing(false);
      setRenderProgress(null);
      setEncodeProgress(null);
      resetAdaptivePerformance();
    }
  }, []);

  const cancelRender = useCallback(() => {
    frameCancelRef.current = true;
    stopRecording();
    emit('starbloom:videorendermode', { active: false });
    setRenderProgress(null);
    setEncodeProgress(null);
    setIsRecording(false);
    setIsProcessing(false);
  }, [stopRecording]);

  return {
    isRecording,
    isProcessing,
    isFrameExact,
    renderProgress,
    encodeProgress,
    durationSec,
    error,
    startRecording,
    stopRecording,
    startFrameExactRender,
    cancelRender,
  };
}

export default useVideoRecorder;
