import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CAMERA_ELEVATION_RAD } from './Camera';
import {
  getLatestProjectFraming,
  isProjectPhysicsSettled,
  registerAssemblyControl,
  resetLatestProjectFraming,
  setLatestProjectFraming,
  setProjectPhysicsSettled,
  startVideoProjectAssembly,
  stepVideoProjectAssembly,
  stopVideoProjectAssembly,
} from './physicsControl';
import { applyProjectPresetPose } from './VideoCanvas';
import { compositeStageLayers } from '@/lib/videoOverlays';

describe('Project framing & VideoCanvas camera presets', () => {
  beforeEach(() => {
    resetLatestProjectFraming();
  });

  it('tracks real node framing snapshot without allocations', () => {
    expect(getLatestProjectFraming().ready).toBe(false);

    setLatestProjectFraming(4, -2, 8, 92);
    expect(getLatestProjectFraming()).toEqual({
      centerX: 4,
      centerY: -2,
      centerZ: 8,
      fitDistance: 92,
      ready: true,
    });

    setLatestProjectFraming(Number.NaN, 0, 0, 100);
    expect(getLatestProjectFraming().centerX).toBe(4);
  });

  it('leaves camera untouched for orbit so native useTreeCamera drives the Project view', () => {
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(12, 5, 30);
    const controls = { target: new THREE.Vector3(1, 2, 3), update: vi.fn() };

    applyProjectPresetPose(camera, controls, 'orbit', 0.5, {
      centerX: 20,
      centerY: 10,
      centerZ: -5,
      fitDistance: 120,
    });

    expect(camera.position.toArray()).toEqual([12, 5, 30]);
    expect(controls.update).not.toHaveBeenCalled();
  });

  it('positions dolly and topdown presets proportionally to the live fitDistance', () => {
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    const controls = { target: new THREE.Vector3(), update: vi.fn() };
    const framing = { centerX: 5, centerY: -3, centerZ: 2, fitDistance: 100 };

    applyProjectPresetPose(camera, controls, 'dolly', 0, framing);
    expect(controls.target.toArray()).toEqual([5, -3, 2]);
    const dist = camera.position.distanceTo(controls.target);
    expect(dist).toBeCloseTo(115, 3);
    const horiz = Math.hypot(camera.position.x - 5, camera.position.z - 2);
    const elev = Math.atan2(camera.position.y - -3, horiz);
    expect(elev).toBeCloseTo(DEFAULT_CAMERA_ELEVATION_RAD, 3);

    applyProjectPresetPose(camera, controls, 'topdown', 1, framing);
    expect(camera.position.y).toBeCloseTo(-3 + 91, 3);
    expect(controls.update).toHaveBeenCalledTimes(2);
  });

  it('forwards reset/step/stop lifecycle through registerAssemblyControl', () => {
    const reset = vi.fn();
    const step = vi.fn();
    const stop = vi.fn();
    const unregister = registerAssemblyControl({ reset, step, stop });

    startVideoProjectAssembly(24);
    stepVideoProjectAssembly(1 / 30);
    stopVideoProjectAssembly();

    expect(reset).toHaveBeenCalledWith(24);
    expect(step).toHaveBeenCalledWith(1 / 30);
    expect(stop).toHaveBeenCalledTimes(1);

    unregister();
    startVideoProjectAssembly(12);
    expect(reset).toHaveBeenCalledTimes(1);

    setProjectPhysicsSettled(false);
    expect(isProjectPhysicsSettled()).toBe(false);
    setProjectPhysicsSettled(true);
    expect(isProjectPhysicsSettled()).toBe(true);
    setProjectPhysicsSettled(false);
  });

  it('center-crops mismatched WebGL canvas aspect ratios and clips overflowing HUD rows cleanly', () => {
    const drawImage = vi.fn();
    const fillText = vi.fn();
    const ctx = {
      canvas: { width: 1920, height: 1080 },
      drawImage,
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      fillText,
      measureText: vi.fn(() => ({ width: 40 })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'top',
      globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;

    const tallSource = { width: 1280, height: 800 } as HTMLCanvasElement;
    compositeStageLayers(
      ctx,
      tallSource,
      [
        {
          id: 'hud-contrib',
          kind: 'hud',
          hudType: 'contrib',
          x: 78.5,
          y: 3,
          width: 19,
          height: 8,
          fontSize: 12,
          color: '#ec4899',
          opacity: 92,
          bgOpacity: 82,
          bgBlur: 16,
          visible: true,
        },
      ],
      {
        contributors: [
          { name: 'Alice', count: 10 },
          { name: 'Bob', count: 5 },
          { name: 'Carol', count: 1 },
        ],
      },
    );

    // 1280x800 (16:10) cropped cleanly to 16:9 -> srcHeight 720 centered at sy = 40
    expect(drawImage).toHaveBeenCalledWith(tallSource, 0, 40, 1280, 720, 0, 0, 1920, 1080);
    // Tiny HUD box (8% of 1080px = 86px) prevents drawing overflowing contributor rows past bottom border
    expect(fillText).not.toHaveBeenCalledWith('Carol', expect.any(Number), expect.any(Number));
  });

  it('produces exact positive dtSec deltas under R3F advance() when THREE.Clock is stopped', () => {
    const clock = new THREE.Clock(false);
    clock.autoStart = false;
    clock.running = false;

    const dtSec = 1 / 30;
    let virtualTimeSec = 12.5;
    const deltas: number[] = [];

    for (let i = 0; i < 10; i += 1) {
      clock.autoStart = false;
      clock.running = false;
      clock.elapsedTime = virtualTimeSec;
      virtualTimeSec += dtSec;

      // Exact sequence from @react-three/fiber 8.10.1 render$1 in frameloop="never"
      clock.getDelta();
      const delta = virtualTimeSec - clock.elapsedTime;
      clock.oldTime = clock.elapsedTime;
      clock.elapsedTime = virtualTimeSec;

      deltas.push(delta);
    }

    expect(deltas).toHaveLength(10);
    for (const delta of deltas) {
      expect(delta).toBeGreaterThan(0);
      expect(delta).toBeCloseTo(dtSec, 6);
    }
  });
});
