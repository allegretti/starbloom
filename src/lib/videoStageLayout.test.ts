import { describe, expect, it } from 'vitest';
import {
  VIDEO_STAGE_ASPECT,
  VIDEO_STAGE_BOTTOM_CHROME,
  VIDEO_STAGE_TOP_CHROME,
  computeVideoStageRect,
} from './videoStageLayout';

describe('computeVideoStageRect', () => {
  it('fits a 16:9 stage strictly between top and bottom chrome on a 16:10 laptop viewport', () => {
    const rect = computeVideoStageRect(1440, 900);
    expect(rect.top).toBeGreaterThanOrEqual(VIDEO_STAGE_TOP_CHROME);
    expect(rect.top + rect.height).toBeLessThanOrEqual(900 - VIDEO_STAGE_BOTTOM_CHROME);
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.left + rect.width).toBeLessThanOrEqual(1440);
    expect(Math.abs(rect.width / rect.height - VIDEO_STAGE_ASPECT)).toBeLessThan(0.01);
  });

  it('constrains by height and centers horizontally on an ultrawide viewport', () => {
    const rect = computeVideoStageRect(2560, 1080);
    expect(rect.top).toBeGreaterThanOrEqual(VIDEO_STAGE_TOP_CHROME);
    expect(rect.top + rect.height).toBeLessThanOrEqual(1080 - VIDEO_STAGE_BOTTOM_CHROME);
    expect(rect.width).toBeLessThan(2560);
    expect(Math.abs(rect.left - (2560 - rect.width) / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(rect.width / rect.height - VIDEO_STAGE_ASPECT)).toBeLessThan(0.01);
  });

  it('constrains by width and centers vertically on a narrow split-screen viewport', () => {
    const rect = computeVideoStageRect(900, 1000);
    expect(rect.left).toBeGreaterThanOrEqual(16);
    expect(rect.left + rect.width).toBeLessThanOrEqual(900 - 16);
    const innerCenterY = VIDEO_STAGE_TOP_CHROME + (1000 - VIDEO_STAGE_TOP_CHROME - VIDEO_STAGE_BOTTOM_CHROME) / 2;
    expect(Math.abs(rect.top + rect.height / 2 - innerCenterY)).toBeLessThanOrEqual(1);
    expect(Math.abs(rect.width / rect.height - VIDEO_STAGE_ASPECT)).toBeLessThan(0.01);
  });

  it('uses the full viewport without chrome padding in headless mode', () => {
    expect(computeVideoStageRect(1920, 1080, true)).toEqual({
      left: 0,
      top: 0,
      width: 1920,
      height: 1080,
    });
  });

  it('shrinks and re-centers the 16:9 stage when wrapped top or bottom chrome grows taller', () => {
    const defaultRect = computeVideoStageRect(1440, 900);
    const wrappedRect = computeVideoStageRect(1440, 900, false, {
      topChrome: 140,
      bottomChrome: 130,
    });
    expect(wrappedRect.top).toBeGreaterThanOrEqual(140);
    expect(wrappedRect.top + wrappedRect.height).toBeLessThanOrEqual(900 - 130);
    expect(wrappedRect.height).toBeLessThan(defaultRect.height);
    expect(Math.abs(wrappedRect.width / wrappedRect.height - VIDEO_STAGE_ASPECT)).toBeLessThan(0.01);
  });
});
