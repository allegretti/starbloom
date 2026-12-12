import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  calculateFocusDistance,
  computeFramingBounds,
  computeOrthoDesiredZoom,
  computeProjectedVerticalCenterY,
  easeInOutQuint,
} from './cameraMath';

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

  it('balances top and bottom perspective projections at angled camera elevations', () => {
    const elevRad = (10 * Math.PI) / 180;
    const dirY = Math.sin(elevRad);
    const dirZ = Math.cos(elevRad);
    const dist = 120;
    const nodes = [
      { id: 'front', label: 'front' },
      { id: 'back', label: 'back' },
    ];
    // Wide horizontal spread along Z: front node (+Z) projects lower than back node (-Z)
    const positions = new Map<string, THREE.Vector3>([
      ['front', new THREE.Vector3(0, 0, 80)],
      ['back', new THREE.Vector3(0, 0, -80)],
    ]);

    const bounds = computeFramingBounds(nodes, positions, 0.5, -4, 50, 1200, 800)!;
    const adjustedY = computeProjectedVerticalCenterY(
      nodes,
      positions,
      0.5,
      -4,
      bounds.centerWorldX,
      bounds.centerWorldY,
      bounds.centerWorldZ,
      0,
      dirY,
      dirZ,
      dist,
    );

    expect(adjustedY).toBeLessThan(bounds.centerWorldY);

    // Project both nodes from the adjusted camera target/position
    const target = new THREE.Vector3(bounds.centerWorldX, adjustedY, bounds.centerWorldZ);
    const camPos = new THREE.Vector3(target.x, target.y + dirY * dist, target.z + dirZ * dist);
    const forward = target.clone().sub(camPos).normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const proj = Array.from(positions.values()).map((p) => {
      const rel = new THREE.Vector3(p.x * 0.5, -4 + p.y * 0.5, p.z * 0.5).sub(camPos);
      return rel.dot(up) / rel.dot(forward);
    });
    const minProjY = Math.min(...proj);
    const maxProjY = Math.max(...proj);
    expect(Math.abs(minProjY + maxProjY)).toBeLessThan(0.005);
  });

  it('falls back to raw centerWorldY when near vertical or no nodes have positions', () => {
    const nodes = [{ id: 'a', label: 'a' }];
    const positions = new Map<string, THREE.Vector3>([['a', new THREE.Vector3(0, 0, 20)]]);

    // Near top-down camera (rLen < 0.25)
    expect(computeProjectedVerticalCenterY(nodes, positions, 0.5, -4, 0, -4, 0, 0, 0.99, 0.1, 80)).toBe(-4);

    // Empty positions
    expect(computeProjectedVerticalCenterY(nodes, new Map(), 0.5, -4, 0, -4, 0, 0, 0.17, 0.98, 80)).toBe(-4);
  });
});
