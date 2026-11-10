import { describe, expect, it } from 'vitest';
import {
  PLANE_MARGIN,
  computeLabelLod,
  selectCloserPlate,
  computeAddedLabelOpacity,
  computeGeometricLodLevel,
} from './usePlateVisibility';

describe('selectCloserPlate', () => {
  it('stays on front inside the margin', () => {
    expect(selectCloserPlate('front', -PLANE_MARGIN)).toBe('front');
    expect(selectCloserPlate('front', 0)).toBe('front');
  });

  it('switches to back past the margin', () => {
    expect(selectCloserPlate('front', -PLANE_MARGIN - 0.01)).toBe('back');
  });

  it('stays on back inside the margin', () => {
    expect(selectCloserPlate('back', PLANE_MARGIN)).toBe('back');
    expect(selectCloserPlate('back', 0)).toBe('back');
  });

  it('switches to front past the margin', () => {
    expect(selectCloserPlate('back', PLANE_MARGIN + 0.01)).toBe('front');
  });

  it('honours a custom margin', () => {
    expect(selectCloserPlate('front', -1, 2)).toBe('front');
  });
});

describe('computeLabelLod', () => {
  it('returns 1 for distance below or equal to nearDistance in proximity mode', () => {
    expect(computeLabelLod({ distance: 10 })).toBe(1);
    expect(computeLabelLod({ distance: 21 })).toBe(1);
  });

  it('returns 0 for distance greater than or equal to farDistance in proximity mode', () => {
    expect(computeLabelLod({ distance: 35 })).toBe(0);
    expect(computeLabelLod({ distance: 100 })).toBe(0);
  });

  it('smoothly interpolates between near and far distance', () => {
    // midpoint between 21 and 35 is 28 => 0.5
    expect(computeLabelLod({ distance: 28 })).toBeCloseTo(0.5);
  });

  it('always returns 1 when node is selected, regardless of distance or hidden mode', () => {
    expect(computeLabelLod({ distance: 200, selected: true, labelMode: 'hidden' })).toBe(1);
    expect(computeLabelLod({ distance: 150, selected: true, labelMode: 'proximity' })).toBe(1);
  });

  it('returns 0 in hidden mode if node is not selected', () => {
    expect(computeLabelLod({ distance: 10, selected: false, labelMode: 'hidden' })).toBe(0);
  });

  it('returns 1 when node is diffing (added/modified/removed) unless hidden mode is active', () => {
    expect(computeLabelLod({ distance: 100, isDiff: true, labelMode: 'proximity' })).toBe(1);
    expect(computeLabelLod({ distance: 100, isDiff: true, labelMode: 'always' })).toBe(1);
    expect(computeLabelLod({ distance: 100, isDiff: true, labelMode: 'hidden' })).toBe(0);
  });

  it('returns 1 when hovered in proximity mode even if distant', () => {
    expect(computeLabelLod({ distance: 120, hovered: true, labelMode: 'proximity' })).toBe(1);
  });

  it('returns 1 in always mode regardless of distance', () => {
    expect(computeLabelLod({ distance: 300, labelMode: 'always' })).toBe(1);
  });
});

describe('computeAddedLabelOpacity', () => {
  it('computes 250ms fade-in, 1000ms hold, and 1000ms fade-out', () => {
    // 0s => 0
    expect(computeAddedLabelOpacity(0, 0.25, 1.0, 1.0)).toBe(0);
    // 125ms => 0.5
    expect(computeAddedLabelOpacity(0.125, 0.25, 1.0, 1.0)).toBeCloseTo(0.5);
    // 250ms => 1.0 (end of fade in)
    expect(computeAddedLabelOpacity(0.25, 0.25, 1.0, 1.0)).toBe(1);
    // 750ms => 1.0 (mid-hold)
    expect(computeAddedLabelOpacity(0.75, 0.25, 1.0, 1.0)).toBe(1);
    // 1.25s => 1.0 (end of hold)
    expect(computeAddedLabelOpacity(1.25, 0.25, 1.0, 1.0)).toBe(1);
    // 1.75s => 0.5 (mid-fade out)
    expect(computeAddedLabelOpacity(1.75, 0.25, 1.0, 1.0)).toBeCloseTo(0.5);
    // 2.25s => 0 (end of fade out)
    expect(computeAddedLabelOpacity(2.25, 0.25, 1.0, 1.0)).toBe(0);
    // > 2.25s => 0
    expect(computeAddedLabelOpacity(3.0, 0.25, 1.0, 1.0)).toBe(0);
  });

  it('returns 0 for negative elapsed time', () => {
    expect(computeAddedLabelOpacity(-1)).toBe(0);
  });
});

describe('computeGeometricLodLevel', () => {
  it('always returns 0 when lodMode is off or node is hovered/selected', () => {
    expect(computeGeometricLodLevel(200, 'off', 0, false)).toBe(0);
    expect(computeGeometricLodLevel(200, 'aggressive', 2, true)).toBe(0);
  });

  it('transitions from 0 to 1 and 2 with hysteresis in balanced mode', () => {
    // Near => 0
    expect(computeGeometricLodLevel(30, 'balanced', 0)).toBe(0);
    // Mid distance (> 45 + 2.5 = 47.5) => 1
    expect(computeGeometricLodLevel(50, 'balanced', 0)).toBe(1);
    // Hysteresis keeps it at 1 until below 45 - 2.5 = 42.5
    expect(computeGeometricLodLevel(43, 'balanced', 1)).toBe(1);
    expect(computeGeometricLodLevel(40, 'balanced', 1)).toBe(0);
    // Far distance (> 85 + 2.5 = 87.5) => 2 (2D Impostor Sprite)
    expect(computeGeometricLodLevel(92, 'balanced', 1)).toBe(2);
    // Hysteresis keeps it at 2 until below 85 - 2.5 = 82.5
    expect(computeGeometricLodLevel(84, 'balanced', 2)).toBe(2);
    expect(computeGeometricLodLevel(80, 'balanced', 2)).toBe(1);
  });

  it('uses tighter distance thresholds in aggressive mode', () => {
    // Mid threshold is 26 (+2.5 = 28.5), far threshold is 50 (+2.5 = 52.5)
    expect(computeGeometricLodLevel(30, 'aggressive', 0)).toBe(1);
    expect(computeGeometricLodLevel(60, 'aggressive', 1)).toBe(2);
  });
});
