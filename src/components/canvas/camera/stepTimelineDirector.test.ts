import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTimelineSpringState } from './cameraTypes';
import { stepTimelineDirector } from './stepTimelineDirector';

describe('stepTimelineDirector', () => {
  it('projects laser bounds per axis: fits vertical/extreme spreads without zooming horizontal spreads too far', () => {
    const springH = createTimelineSpringState();
    const positionsH = new Map<string, THREE.Vector3>([
      ['src/a.ts', new THREE.Vector3(-25, 0, 0)],
      ['src/b.ts', new THREE.Vector3(25, 0, 0)],
      ['src/c.ts', new THREE.Vector3(0, 0, 0)],
    ]);

    const cameraH = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    cameraH.position.set(0, 8, 25);
    const controlsH = { target: new THREE.Vector3(0, 0, 0), update: () => {} };
    cameraH.lookAt(controlsH.target);

    // Even when current commit only lists src/c.ts, activeLaserNodeIdsRef includes the earlier beams
    const activeLaserNodeIdsRef = { current: new Set<string>(['src/a.ts', 'src/b.ts', 'src/c.ts']) };

    for (let i = 0; i < 180; i++) {
      stepTimelineDirector({
        spring: springH,
        positions: positionsH,
        computedTargetActions: [{ id: 'src/c.ts', type: 'modified' }],
        targetNodeIds: undefined,
        activeLaserNodeIdsRef,
        camera: cameraH,
        controls: controlsH,
        orthoCam: null,
        s: 1,
        py: 0,
        delta: 1 / 60,
      });
    }

    // Horizontal widescreen FOV holds +-25 comfortably under 55 (was >75 with isotropic sphere)
    const distH = cameraH.position.distanceTo(controlsH.target);
    expect(distH).toBeGreaterThan(36);
    expect(distH).toBeLessThan(55);

    // Vertically tall active lasers zoom further out cleanly beyond 46
    const springV = createTimelineSpringState();
    const positionsV = new Map<string, THREE.Vector3>([
      ['src/top.ts', new THREE.Vector3(0, 22, 0)],
      ['src/bot.ts', new THREE.Vector3(0, -22, 0)],
    ]);
    const cameraV = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    cameraV.position.set(0, 8, 25);
    const controlsV = { target: new THREE.Vector3(0, 0, 0), update: () => {} };
    cameraV.lookAt(controlsV.target);

    for (let i = 0; i < 180; i++) {
      stepTimelineDirector({
        spring: springV,
        positions: positionsV,
        computedTargetActions: [{ id: 'src/top.ts', type: 'added' }],
        targetNodeIds: undefined,
        activeLaserNodeIdsRef: { current: new Set(['src/top.ts', 'src/bot.ts']) },
        camera: cameraV,
        controls: controlsV,
        orthoCam: null,
        s: 1,
        py: 0,
        delta: 1 / 60,
      });
    }

    expect(cameraV.position.distanceTo(controlsV.target)).toBeGreaterThan(46);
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
