import { useState, useRef, useCallback, useEffect } from 'react';
import type { VideoOverlayRenderOptions } from '@/lib/videoOverlays';
import { compositeVideoFrame } from '@/lib/videoOverlays';
import { setAdaptiveActive, resetAdaptivePerformance } from '@/lib/adaptivePerformance';

export interface VideoRecordOptions {
  fps?: 30 | 60;
  format?: 'mp4' | 'webm';
  resolution?: '1080p' | '4k';
  fileName?: string;
  overlays?: VideoOverlayRenderOptions;
  getOverlays?: () => VideoOverlayRenderOptions;
  adaptivePerformance?: boolean;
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

export function useVideoRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const optionsRef = useRef<VideoRecordOptions>({});
  const rafRef = useRef<number | null>(null);
  const isLoopActiveRef = useRef(false);

  // Clean up timer and animation loop on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      isLoopActiveRef.current = false;
      setAdaptiveActive(false);
      resetAdaptivePerformance();
    };
  }, []);

  const startRecording = useCallback((options: VideoRecordOptions = {}) => {
    setError(null);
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
      const hasOverlayRequest = Boolean(options.getOverlays || options.overlays);

      if (hasOverlayRequest) {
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
              const currentOverlays = options.getOverlays ? options.getOverlays() : options.overlays;
              if (currentOverlays) {
                compositeVideoFrame(ctx, canvas, {
                  ...currentOverlays,
                  customLogoImg: currentOverlays.customLogoImg ?? logoImg,
                });
              } else {
                ctx.drawImage(canvas, 0, 0, compositeCanvas.width, compositeCanvas.height);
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

        // Reset adaptive performance to baseline fidelity
        setAdaptiveActive(false);
        resetAdaptivePerformance();

        // Stop all stream tracks to release GPU/camera resources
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
        const filename = optionsRef.current.fileName || `node-grove-${dateStr}-${timeStr}.${format}`;

        try {
          // Upload to server export endpoint
          const res = await fetch(`/api/video/export?format=${format}&fps=${fps}`, {
            method: 'POST',
            headers: { 'Content-Type': mimeType },
            body: blob,
          });

          if (!res.ok) {
            throw new Error(`Export server error ${res.status}`);
          }

          const data = await res.json();
          const downloadUrl = data.downloadUrl || URL.createObjectURL(blob);

          // Trigger download
          const link = document.createElement('a');
          link.href = downloadUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch {
          // Fallback: direct browser download of the captured WebM blob
          const localUrl = URL.createObjectURL(blob);
          const fallbackName = filename.replace(/\.mp4$/, '.webm');
          const link = document.createElement('a');
          link.href = localUrl;
          link.download = fallbackName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } finally {
          setIsProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500); // 500ms timeSlice chunks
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

  return {
    isRecording,
    isProcessing,
    durationSec,
    error,
    startRecording,
    stopRecording,
  };
}

export default useVideoRecorder;
