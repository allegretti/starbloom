import { useState, useRef, useCallback, useEffect } from 'react';
import type { VideoOverlayRenderOptions } from '@/lib/videoOverlays';
import { compositeVideoFrame, compositeStageLayers, type StageCompositeContext } from '@/lib/videoOverlays';
import type { VideoStageLayer } from '@/lib/videoStudioTypes';
import { setAdaptiveActive, resetAdaptivePerformance } from '@/lib/adaptivePerformance';

export interface VideoRecordOptions {
  fps?: 30 | 60;
  format?: 'mp4' | 'webm';
  resolution?: '1080p' | '4k';
  fileName?: string;
  overlays?: VideoOverlayRenderOptions;
  getOverlays?: () => VideoOverlayRenderOptions;
  getStageLayers?: () => VideoStageLayer[];
  getStageContext?: () => StageCompositeContext;
  adaptivePerformance?: boolean;
}

export interface FrameExactRenderOptions {
  fps: 30 | 60;
  format: 'mp4' | 'webm';
  resolution: '1080p' | '4k';
  durationSec: number;
  fileName?: string;
  getStageLayers: () => VideoStageLayer[];
  getStageContext: () => StageCompositeContext;
  onStepFrame?: (frame: number, totalFrames: number, dtSec: number) => void | Promise<void>;
  onError?: (message: string) => void;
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
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function waitAnimationFrames(count = 2): Promise<void> {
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
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const optionsRef = useRef<VideoRecordOptions>({});
  const rafRef = useRef<number | null>(null);
  const isLoopActiveRef = useRef(false);
  const frameCancelRef = useRef(false);

  // Clean up timers, loops, and adaptive flags on unmount
  useEffect(() => {
    return () => {
      frameCancelRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      isLoopActiveRef.current = false;
      setAdaptiveActive(false);
      resetAdaptivePerformance();
    };
  }, []);

  const preloadLogoImages = (layers: VideoStageLayer[]): Record<string, HTMLImageElement> => {
    const cache: Record<string, HTMLImageElement> = {};
    for (const layer of layers) {
      if (layer.kind === 'logo' && layer.src) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = layer.src;
        cache[layer.id] = img;
      }
    }
    return cache;
  };

  const startRecording = useCallback((options: VideoRecordOptions = {}) => {
    setError(null);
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

      if (hasStageLayers || hasLegacyOverlays) {
        try {
          const targetW = options.resolution === '4k' ? 3840 : canvas.width || 1920;
          const targetH = options.resolution === '4k' ? 2160 : canvas.height || 1080;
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
              hasStageLayers && options.getStageLayers ? preloadLogoImages(options.getStageLayers()) : {};
            const initial = options.getOverlays ? options.getOverlays() : options.overlays;
            const customLogoSrc =
              initial && 'customLogo' in initial ? (initial as { customLogo?: unknown }).customLogo : undefined;
            if (customLogoSrc && typeof customLogoSrc === 'string') {
              logoImg = new Image();
              logoImg.crossOrigin = 'anonymous';
              logoImg.src = customLogoSrc;
            }

            isLoopActiveRef.current = true;
            const renderLoop = () => {
              if (!isLoopActiveRef.current) return;
              const frameW = options.resolution === '4k' ? 3840 : canvas.width || 1920;
              const frameH = options.resolution === '4k' ? 2160 : canvas.height || 1080;
              if (compositeCanvas.width !== frameW || compositeCanvas.height !== frameH) {
                compositeCanvas.width = frameW;
                compositeCanvas.height = frameH;
              }
              if (hasStageLayers && options.getStageLayers) {
                const layers = options.getStageLayers();
                const stageCtx = options.getStageContext ? options.getStageContext() : {};
                compositeStageLayers(ctx, canvas, layers, {
                  ...stageCtx,
                  logoImages: { ...stageLogos, ...stageCtx.logoImages },
                });
              } else {
                const currentOverlays = options.getOverlays ? options.getOverlays() : options.overlays;
                if (currentOverlays) {
                  compositeVideoFrame(ctx, canvas, {
                    ...currentOverlays,
                    customLogoImg: currentOverlays.customLogoImg ?? logoImg,
                  });
                } else {
                  ctx.drawImage(canvas, 0, 0, compositeCanvas.width, compositeCanvas.height);
                }
              }
              rafRef.current = requestAnimationFrame(renderLoop);
            };
            renderLoop();

            // @ts-ignore - captureStream exists on HTMLCanvasElement in modern browsers
            targetStream = compositeCanvas.captureStream(fps);
          }
        } catch {
          // Fallback to direct WebGL stream if 2D context fails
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
        videoBitsPerSecond: options.resolution === '4k' ? 16_000_000 : 8_000_000,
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

        setAdaptiveActive(false);
        resetAdaptivePerformance();
        targetStream?.getTracks().forEach((track) => track.stop());

        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size === 0) {
          setError('No video data captured');
          return;
        }

        setIsProcessing(true);
        const format = optionsRef.current.format ?? 'mp4';
        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10);
        const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
        const filename = optionsRef.current.fileName || `starbloom-${dateStr}-${timeStr}.${format}`;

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
   * Deterministic offline frame-by-frame renderer (`dt = 1 / fps`), disabling Auto-Quality
   * so every frame is captured at full fidelity and assembled by FFmpeg on the local server.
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
    // Lock maximum fidelity: disable Auto-Quality degradation for frame-exact rendering
    setAdaptiveActive(false);
    resetAdaptivePerformance();

    const totalFrames = Math.max(1, Math.round(options.durationSec * options.fps));
    const dtSec = 1 / options.fps;
    const targetW = options.resolution === '4k' ? 3840 : 1920;
    const targetH = options.resolution === '4k' ? 2160 : 1080;

    setRenderProgress({ frame: 0, totalFrames });

    try {
      const initRes = await fetch(`/api/video/export?mode=frames&format=${options.format}&fps=${options.fps}`, {
        method: 'POST',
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

      for (let frame = 0; frame < totalFrames; frame += 1) {
        if (frameCancelRef.current) {
          setIsRecording(false);
          setRenderProgress(null);
          return false;
        }

        await options.onStepFrame?.(frame, totalFrames, dtSec);
        await waitAnimationFrames(2);

        const layers = options.getStageLayers();
        const stageCtx = options.getStageContext();
        ctx.clearRect(0, 0, targetW, targetH);
        compositeStageLayers(ctx, canvas, layers, {
          ...stageCtx,
          logoImages: { ...preloadedLogos, ...stageCtx.logoImages },
        });

        const pngBlob = await canvasToPngBlob(compositeCanvas);
        const frameRes = await fetch(`/api/video/frame?jobId=${encodeURIComponent(jobId)}&index=${frame}`, {
          method: 'POST',
          headers: { 'Content-Type': 'image/png' },
          body: pngBlob,
        });
        if (!frameRes.ok) {
          throw new Error(`Failed uploading frame ${frame} (${frameRes.status})`);
        }
        setRenderProgress({ frame: frame + 1, totalFrames });
      }

      if (frameCancelRef.current) {
        setIsRecording(false);
        setRenderProgress(null);
        return false;
      }

      setIsRecording(false);
      setIsProcessing(true);

      const finalRes = await fetch(
        `/api/video/finalize?jobId=${encodeURIComponent(jobId)}&totalFrames=${totalFrames}`,
        { method: 'POST' },
      );
      if (!finalRes.ok) {
        throw new Error(`Finalization failed (${finalRes.status})`);
      }
      const finalData = (await finalRes.json()) as { downloadUrl?: string | null };
      if (finalData.downloadUrl) {
        const fallbackName = `starbloom-${new Date().toISOString().slice(0, 10)}.${options.format}`;
        triggerDownloadUrl(finalData.downloadUrl, options.fileName || fallbackName);
      }

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Frame-exact rendering failed';
      setError(msg);
      options.onError?.(msg);
      return false;
    } finally {
      setIsRecording(false);
      setIsProcessing(false);
      setRenderProgress(null);
      resetAdaptivePerformance();
    }
  }, []);

  const cancelRender = useCallback(() => {
    frameCancelRef.current = true;
    stopRecording();
    setRenderProgress(null);
    setIsRecording(false);
    setIsProcessing(false);
  }, [stopRecording]);

  return {
    isRecording,
    isProcessing,
    isFrameExact,
    renderProgress,
    durationSec,
    error,
    startRecording,
    stopRecording,
    startFrameExactRender,
    cancelRender,
  };
}

export default useVideoRecorder;
