import { describe, expect, it } from 'vitest';
import { computeStageSnap } from './StageOverlayEditor';
import { STAGE_SAFE_MARGIN_PCT } from '@/lib/videoStudioTypes';

describe('computeStageSnap', () => {
  it('snaps to stage center X and Y when within threshold', () => {
    const result = computeStageSnap({ x: 40.3, y: 40.2, width: 20, height: 20 }, [], 1000, 1000, 8);
    expect(result.x).toBeCloseTo(40, 2);
    expect(result.y).toBeCloseTo(40, 2);
    expect(result.guidesX).toEqual([50]);
    expect(result.guidesY).toEqual([50]);
  });

  it('snaps to safe stage edges when dragged near borders', () => {
    const leftEdge = computeStageSnap({ x: 1.9, y: 20, width: 20, height: 10 }, [], 1000, 1000, 8);
    expect(leftEdge.x).toBeCloseTo(STAGE_SAFE_MARGIN_PCT, 2);
    expect(leftEdge.guidesX).toEqual([STAGE_SAFE_MARGIN_PCT]);

    const rightEdge = computeStageSnap({ x: 78.1, y: 20, width: 20, height: 10 }, [], 1000, 1000, 8);
    expect(rightEdge.x + 20).toBeCloseTo(100 - STAGE_SAFE_MARGIN_PCT, 2);
    expect(rightEdge.guidesX).toEqual([100 - STAGE_SAFE_MARGIN_PCT]);
  });

  it('snaps to neighboring elements edges and centers', () => {
    const neighbor = { x: 20, y: 20, width: 25, height: 15 };
    const result = computeStageSnap({ x: 20.5, y: 35.4, width: 20, height: 10 }, [neighbor], 1000, 1000, 8);
    expect(result.x).toBeCloseTo(20, 2);
    expect(result.y).toBeCloseTo(35, 2);
    expect(result.guidesX).toEqual([20]);
    expect(result.guidesY).toEqual([35]);
  });

  it('does not snap when distance exceeds thresholdPx', () => {
    const result = computeStageSnap({ x: 35, y: 35, width: 20, height: 20 }, [], 1000, 1000, 4);
    expect(result.x).toBe(35);
    expect(result.y).toBe(35);
    expect(result.guidesX).toEqual([]);
    expect(result.guidesY).toEqual([]);
  });
});
