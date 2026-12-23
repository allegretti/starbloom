import { useEffect, useState } from 'react';

export const VIDEO_STAGE_HEADER_HEIGHT = 50;
export const VIDEO_STAGE_TOOLBAR_DEFAULT_HEIGHT = 42;
export const VIDEO_STAGE_SCRUBBER_DEFAULT_HEIGHT = 54;
export const VIDEO_STAGE_FOOTER_DEFAULT_HEIGHT = 38;
export const VIDEO_STAGE_TOP_CHROME = VIDEO_STAGE_HEADER_HEIGHT + VIDEO_STAGE_TOOLBAR_DEFAULT_HEIGHT;
export const VIDEO_STAGE_BOTTOM_CHROME = VIDEO_STAGE_SCRUBBER_DEFAULT_HEIGHT + VIDEO_STAGE_FOOTER_DEFAULT_HEIGHT;
export const VIDEO_STAGE_PAD_X = 16;
export const VIDEO_STAGE_PAD_Y = 12;
export const VIDEO_STAGE_ASPECT = 16 / 9;

export interface VideoStageChromeHeights {
  topChrome?: number;
  bottomChrome?: number;
}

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
export function computeVideoStageRect(
  viewportW: number,
  viewportH: number,
  isHeadless = false,
  chrome?: VideoStageChromeHeights,
): VideoStagePixelRect {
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

  const topChrome = Math.max(0, chrome?.topChrome ?? VIDEO_STAGE_TOP_CHROME);
  const bottomChrome = Math.max(0, chrome?.bottomChrome ?? VIDEO_STAGE_BOTTOM_CHROME);

  const availW = Math.max(320, safeW - VIDEO_STAGE_PAD_X * 2);
  const availH = Math.max(120, safeH - topChrome - bottomChrome - VIDEO_STAGE_PAD_Y * 2);

  let width: number;
  let height: number;
  if (availW / availH > VIDEO_STAGE_ASPECT) {
    height = Math.floor(availH);
    width = Math.floor(height * VIDEO_STAGE_ASPECT);
  } else {
    width = Math.floor(availW);
    height = Math.floor(width / VIDEO_STAGE_ASPECT);
  }

  const innerH = Math.max(height, safeH - topChrome - bottomChrome);
  const left = Math.max(0, Math.floor((safeW - width) / 2));
  const top = Math.max(topChrome, Math.floor(topChrome + (innerH - height) / 2));

  return { left, top, width, height };
}

function readChromeHeights(): VideoStageChromeHeights {
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') {
    return { topChrome: VIDEO_STAGE_TOP_CHROME, bottomChrome: VIDEO_STAGE_BOTTOM_CHROME };
  }
  const style = getComputedStyle(document.documentElement);
  const rawToolbar = parseFloat(style.getPropertyValue('--starbloom-video-toolbar-height'));
  const rawFooter = parseFloat(style.getPropertyValue('--starbloom-footer-height'));
  const toolbarH = Number.isFinite(rawToolbar) && rawToolbar > 0 ? rawToolbar : VIDEO_STAGE_TOOLBAR_DEFAULT_HEIGHT;
  const footerH = Number.isFinite(rawFooter) && rawFooter > 0 ? rawFooter : VIDEO_STAGE_FOOTER_DEFAULT_HEIGHT;
  return {
    topChrome: VIDEO_STAGE_HEADER_HEIGHT + toolbarH,
    bottomChrome: VIDEO_STAGE_SCRUBBER_DEFAULT_HEIGHT + footerH,
  };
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
        const next = computeVideoStageRect(
          window.innerWidth,
          window.innerHeight,
          isHeadless,
          isHeadless ? undefined : readChromeHeights(),
        );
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
    window.addEventListener('starbloom:chromeresize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('starbloom:chromeresize', update);
    };
  }, [enabled, isHeadless]);

  return rect;
}
