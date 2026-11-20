import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { calculateFocusDistance, computeFramingBounds, computeOrthoDesiredZoom, easeInOutQuint } from './cameraMath';

describe('cameraMath', () => {
  it('scales focus distance with node scale and clamps at minimum 6.5', () => {
    expect(calculateFocusDistance(0.2)).toBe(6.5);
    expect(calculateFocusDistance(1)).toBeCloseTo(9.5);
    expect(calculateFocusDistance(2)).toBeCloseTo(19);
  });

  it('computes monotonic quintic ease-in-out clamped to [0, 1]', () => {
    expect(easeInOutQuint(-1)).toBe(0);
    expect(easeInOutQuint(0)).toBe(0);
    expect(easeInOutQuint(0.5)).toBe(0.5);
    expect(easeInOutQuint(1)).toBe(1);
    expect(easeInOutQuint(2)).toBe(1);
    expect(easeInOutQuint(0.25)).toBeLessThan(0.25);
    expect(easeInOutQuint(0.75)).toBeGreaterThan(0.75);
  });

  it('computes framing bounds and perspective distance for active nodes', () => {
    const nodes = [
      { id: 'a', label: 'a' },
      { id: 'b', label: 'b' },
    ];
    const positions = new Map<string, THREE.Vector3>([
      ['a', new THREE.Vector3(-60, 0, 0)],
      ['b', new THREE.Vector3(60, 10, 0)],
    ]);

    const bounds = computeFramingBounds(nodes, positions, 0.5, -4, 50, 1200, 800);
    expect(bounds).not.toBeNull();
    expect(bounds!.centerWorldX).toBeCloseTo(0);
    expect(bounds!.centerWorldY).toBeCloseTo(-1.5);
    expect(bounds!.maxDistNeeded).toBeGreaterThan(25);
  });

  it('returns null when no active nodes have positions', () => {
    expect(computeFramingBounds([{ id: 'missing', label: 'missing' }], new Map(), 0.5, -4, 50, 1200, 800)).toBeNull();
  });

  it('computes clamped orthographic zoom accounting for side panel width', () => {
    const fullZoom = computeOrthoDesiredZoom(
      { minX: -20, maxX: 20, minY: -10, maxY: 10 },
      { left: -600, right: 600, top: 400, bottom: -400 },
      1200,
      800,
      0,
    );
    const narrowedZoom = computeOrthoDesiredZoom(
      { minX: -20, maxX: 20, minY: -10, maxY: 10 },
      { left: -600, right: 600, top: 400, bottom: -400 },
      1200,
      800,
      500,
    );
    expect(narrowedZoom).toBeLessThan(fullZoom);
    expect(narrowedZoom).toBeGreaterThanOrEqual(0.5);
  });
});
