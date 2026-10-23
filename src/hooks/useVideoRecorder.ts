import { useState, useRef, useCallback, useEffect } from 'react';

export interface VideoRecordOptions {
  fps?: 30 | 60;
  format?: 'mp4' | 'webm';
  fileName?: string;
}

export interface VideoExportEventDetail {
  ok: boolean;
  format: string;
  downloadUrl?: string;
  error?: string;
}

function getSupportedMimeType(): string {
  const types = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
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

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = useCallback((options: VideoRecordOptions = {}) => {
    setError(null);
    optionsRef.current = options;
    const fps = options.fps ?? 60;

    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      setError('WebGL Canvas not found in DOM');
      return false;
    }

    try {
      // @ts-ignore - captureStream exists on HTMLCanvasElement in modern browsers
      const stream: MediaStream = canvas.captureStream ? canvas.captureStream(fps) : null;
      if (!stream) {
        setError('Canvas captureStream not supported by this browser');
        return false;
      }

      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8_000_000, // 8 Mbps high-definition
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);

        // Stop all stream tracks to release GPU/camera resources
        stream.getTracks().forEach((track) => track.stop());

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

          window.dispatchEvent(
            new CustomEvent<VideoExportEventDetail>('grove:videoexportcompleted', {
              detail: { ok: true, format, downloadUrl },
            }),
          );
        } catch (uploadErr) {
          // Fallback: direct browser download of the captured WebM blob
          const localUrl = URL.createObjectURL(blob);
          const fallbackName = filename.replace(/\.mp4$/, '.webm');
          const link = document.createElement('a');
          link.href = localUrl;
          link.download = fallbackName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          window.dispatchEvent(
            new CustomEvent<VideoExportEventDetail>('grove:videoexportcompleted', {
              detail: {
                ok: true,
                format: 'webm',
                downloadUrl: localUrl,
                error: uploadErr instanceof Error ? uploadErr.message : 'Server transcode fallback',
              },
            }),
          );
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
