import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface ScreenshotEventDetail {
  highRes?: boolean;
  copyToClipboard?: boolean;
  fileName?: string;
}

export interface ScreenshotCompletedDetail {
  ok: boolean;
  copied?: boolean;
  fileName?: string;
  error?: string;
}

/**
 * Three.js canvas bridge that listens for screenshot capture requests,
 * renders at high-resolution (4K/2x), and downloads or copies the image.
 */
export default function ScreenshotCapture() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    const handleCapture = async (event: Event) => {
      const detail = (event as CustomEvent<ScreenshotEventDetail>).detail || {};
      const highRes = detail.highRes !== false;
      const copyToClipboard = Boolean(detail.copyToClipboard);
      const multiplier = highRes ? 2 : 1;

      const originalPixelRatio = gl.getPixelRatio();
      const originalSize = gl.getSize(new THREE.Vector2());

      try {
        // Temporarily set higher pixel ratio for crisp 4K/retina snapshot
        gl.setPixelRatio(Math.min(window.devicePixelRatio * multiplier, 4));
        gl.render(scene, camera);

        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10);
        const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
        const filename = detail.fileName || `node-grove-${dateStr}-${timeStr}.png`;

        if (copyToClipboard && 'clipboard' in navigator && typeof ClipboardItem !== 'undefined') {
          await new Promise<void>((resolve, reject) => {
            gl.domElement.toBlob(async (blob) => {
              if (!blob) {
                reject(new Error('Failed to generate image blob'));
                return;
              }
              try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                resolve();
              } catch (clipErr) {
                reject(clipErr);
              }
            }, 'image/png');
          });

          window.dispatchEvent(
            new CustomEvent<ScreenshotCompletedDetail>('grove:screenshotcompleted', {
              detail: { ok: true, copied: true, fileName: filename },
            }),
          );
        } else {
          const dataUrl = gl.domElement.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = filename;
          link.href = dataUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          window.dispatchEvent(
            new CustomEvent<ScreenshotCompletedDetail>('grove:screenshotcompleted', {
              detail: { ok: true, copied: false, fileName: filename },
            }),
          );
        }
      } catch (err) {
        window.dispatchEvent(
          new CustomEvent<ScreenshotCompletedDetail>('grove:screenshotcompleted', {
            detail: { ok: false, error: err instanceof Error ? err.message : 'Screenshot capture failed' },
          }),
        );
      } finally {
        gl.setPixelRatio(originalPixelRatio);
        gl.setSize(originalSize.x, originalSize.y);
      }
    };

    window.addEventListener('grove:capturescreenshot', handleCapture);
    return () => window.removeEventListener('grove:capturescreenshot', handleCapture);
  }, [gl, scene, camera]);

  return null;
}
