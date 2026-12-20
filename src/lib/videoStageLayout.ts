import { useEffect, useState } from 'react';

export const VIDEO_STAGE_TOP_CHROME = 92;
export const VIDEO_STAGE_BOTTOM_CHROME = 92;
export const VIDEO_STAGE_PAD_X = 16;
export const VIDEO_STAGE_PAD_Y = 12;
export const VIDEO_STAGE_ASPECT = 16 / 9;

export interface VideoStagePixelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const DEFAULT_STAGE_RECT: VideoStagePixelRect = {
  left: 0,
  top: VIDEO_STAGE_TOP_CHROME,
  width: 1280,
  height: 720,
};

/**
 * Computes the centered 16:9 Video Studio stage rectangle bounded between the
 * top toolbar and bottom scrubber bar (or full viewport in headless mode).
 */
export function computeVideoStageRect(viewportW: number, viewportH: number, isHeadless = false): VideoStagePixelRect {
  const safeW = Number.isFinite(viewportW) && viewportW > 0 ? viewportW : 1280;
  const safeH = Number.isFinite(viewportH) && viewportH > 0 ? viewportH : 720;

  if (isHeadless) {
    return {
      left: 0,
      top: 0,
      width: Math.max(1, Math.floor(safeW)),
      height: Math.max(1, Math.floor(safeH)),
    };
  }

  const availW = Math.max(320, safeW - VIDEO_STAGE_PAD_X * 2);
  const availH = Math.max(180, safeH - VIDEO_STAGE_TOP_CHROME - VIDEO_STAGE_BOTTOM_CHROME - VIDEO_STAGE_PAD_Y * 2);

  let width: number;
  let height: number;
  if (availW / availH > VIDEO_STAGE_ASPECT) {
    height = Math.floor(availH);
    width = Math.floor(height * VIDEO_STAGE_ASPECT);
  } else {
    width = Math.floor(availW);
    height = Math.floor(width / VIDEO_STAGE_ASPECT);
  }

  const innerH = safeH - VIDEO_STAGE_TOP_CHROME - VIDEO_STAGE_BOTTOM_CHROME;
  const left = Math.max(0, Math.floor((safeW - width) / 2));
  const top = Math.max(VIDEO_STAGE_TOP_CHROME, Math.floor(VIDEO_STAGE_TOP_CHROME + (innerH - height) / 2));

  return { left, top, width, height };
}

/**
 * Hydration-safe hook tracking the exact 16:9 Video Studio stage rect.
 * Never reads `window` synchronously during initial render.
 */
export function useVideoStageRect(enabled: boolean, isHeadless = false): VideoStagePixelRect {
  const [rect, setRect] = useState<VideoStagePixelRect>(DEFAULT_STAGE_RECT);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const update = () => {
      setRect((prev) => {
        const next = computeVideoStageRect(window.innerWidth, window.innerHeight, isHeadless);
        if (
          prev.left === next.left &&
          prev.top === next.top &&
          prev.width === next.width &&
          prev.height === next.height
        ) {
          return prev;
        }
        return next;
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [enabled, isHeadless]);

  return rect;
}
