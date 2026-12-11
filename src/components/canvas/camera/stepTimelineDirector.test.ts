import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTimelineSpringState } from './cameraTypes';
import { stepTimelineDirector } from './stepTimelineDirector';

describe('stepTimelineDirector', () => {
  it('zooms out beyond 46 units to keep distant active-laser nodes within camera view', () => {
    const spring = createTimelineSpringState();
    const positions = new Map<string, THREE.Vector3>([
      ['src/a.ts', new THREE.Vector3(-25, 0, 0)],
      ['src/b.ts', new THREE.Vector3(25, 0, 0)],
      ['src/c.ts', new THREE.Vector3(0, 0, 0)],
    ]);

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    camera.position.set(0, 8, 25);
    const controls = {
      target: new THREE.Vector3(0, 0, 0),
      update: () => {},
    };
    camera.lookAt(controls.target);

    // Even when current commit only lists src/c.ts, activeLaserNodeIdsRef includes the earlier beams
    const activeLaserNodeIdsRef = { current: new Set<string>(['src/a.ts', 'src/b.ts', 'src/c.ts']) };

    for (let i = 0; i < 180; i++) {
      stepTimelineDirector({
        spring,
        positions,
        computedTargetActions: [{ id: 'src/c.ts', type: 'modified' }],
        targetNodeIds: undefined,
        activeLaserNodeIdsRef,
        camera,
        controls,
        orthoCam: null,
        s: 1,
        py: 0,
        delta: 1 / 60,
      });
    }

    const finalDist = camera.position.distanceTo(controls.target);
    expect(finalDist).toBeGreaterThan(46);
  });

  it('keeps a compact camera distance when active laser nodes are tightly clustered', () => {
    const spring = createTimelineSpringState();
    const positions = new Map<string, THREE.Vector3>([
      ['src/a.ts', new THREE.Vector3(-1, 0, 0)],
      ['src/b.ts', new THREE.Vector3(1, 0, 0)],
    ]);

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    camera.position.set(0, 8, 26);
    const controls = {
      target: new THREE.Vector3(0, 0, 0),
      update: () => {},
    };
    camera.lookAt(controls.target);

    const activeLaserNodeIdsRef = { current: new Set<string>(['src/a.ts', 'src/b.ts']) };

    for (let i = 0; i < 60; i++) {
      stepTimelineDirector({
        spring,
        positions,
        computedTargetActions: [{ id: 'src/a.ts', type: 'modified' }],
        targetNodeIds: undefined,
        activeLaserNodeIdsRef,
        camera,
        controls,
        orthoCam: null,
        s: 1,
        py: 0,
        delta: 1 / 60,
      });
    }

    const finalDist = camera.position.distanceTo(controls.target);
    expect(finalDist).toBeLessThanOrEqual(32);
    expect(finalDist).toBeGreaterThanOrEqual(22);
  });
});
