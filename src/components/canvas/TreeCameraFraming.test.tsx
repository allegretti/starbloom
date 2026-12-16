import ReactThreeTestRenderer from '@react-three/test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import Tree from './Tree';
import Camera2D from './Camera2D';
import {
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_CAMERA_ELEVATION_DEG,
  DEFAULT_CAMERA_ELEVATION_RAD,
  DEFAULT_CAMERA_POSITION,
} from './Camera';
import { computeFrontierOrbitDirection, stepFrontierOrbitCoast } from './camera/stepAutoFraming';
import { unfreezePhysics } from './physicsControl';
import type { TechConfig } from '@/config/techIcons';
import { InteractionProvider } from '@/context/InteractionContext';

vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} name='text-mesh' userData={props} />;
  });
  const Sparkles = (props: { color?: string; [key: string]: unknown }) => <group name='sparkles' userData={props} />;
  const Billboard = ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <group name='billboard' userData={props}>
      {children}
    </group>
  );
  return { ...actual, Text, Sparkles, Billboard };
});

import type { StarBloomSettings } from '@/context/SettingsContext';

let mockSettingsOverrides: Partial<StarBloomSettings> = {};

vi.mock('@/context/SettingsContext', async () => {
  const actual = await vi.importActual<typeof import('@/context/SettingsContext')>('@/context/SettingsContext');
  return {
    ...actual,
    useSettings: () => ({
      settings: { ...actual.DEFAULT_SETTINGS, assemblyDelay: 0, fastPhysics: false, ...mockSettingsOverrides },
      updateSetting: () => {},
      updateMultiple: () => {},
      applyPreset: () => {},
      resetDefaults: () => {},
      exportJson: () => '{}',
      importJson: () => true,
    }),
  };
});

const sampleTreeData: Record<string, TechConfig> = {
  root: {
    label: 'my-project',
    kind: 'folder',
    color: '#3b82f6',
    icon: 'folder',
    scale: 1.5,
  },
  'package.json': {
    label: 'package.json',
    kind: 'file',
    color: '#eab308',
    icon: 'packagejson',
    scale: 1.0,
  },
  react: {
    label: 'react',
    kind: 'dep',
    color: '#06b6d4',
    icon: 'react',
    scale: 1.2,
  },
};

function RegisterTestControls({
  target,
  onCamera,
}: {
  target: THREE.Vector3;
  onCamera: (camera: THREE.Camera) => void;
}) {
  const camera = useThree((state) => state.camera);
  const set = useThree((state) => state.set);

  useEffect(() => {
    const controls = { target, object: camera, update: vi.fn() };
    set((state) => Object.assign({}, state, { controls }));
    onCamera(camera);
  }, [camera, onCamera, set, target]);

  return null;
}

describe('Tree Camera Framing & User Interaction', () => {
  beforeEach(() => {
    mockSettingsOverrides = {};
    document.documentElement.style.setProperty('--starbloom-settings-width', '0px');
  });

  it('dispatches starbloom:graphmetrics with calculated fitDistance', async () => {
    const metricsSpy = vi.fn();
    window.addEventListener('starbloom:graphmetrics', metricsSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);

    expect(metricsSpy).toHaveBeenCalled();
    const lastEvent = metricsSpy.mock.calls[metricsSpy.mock.calls.length - 1]![0] as CustomEvent;
    expect(lastEvent.detail.nodesCount).toBe(3);
    expect(lastEvent.detail.fitDistance).toBeGreaterThanOrEqual(25);

    window.removeEventListener('starbloom:graphmetrics', metricsSpy);
    await renderer.unmount();
  });

  it('handles starbloom:fitcamera and preview detail without errors', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(3, 0.016);

    // Dispatch preview fitcamera (e.g. from Settings opening)
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera', { detail: { preview: true } }));
    });
    await renderer.advanceFrames(3, 0.016);

    // Dispatch explicit fitcamera (e.g. from Fit Screen button)
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
    });
    await renderer.advanceFrames(3, 0.016);

    expect(renderer.scene).toBeDefined();
    await renderer.unmount();
  });

  it('handles 2D orthographic camera framing and fitcamera', async () => {
    const distSpy = vi.fn();
    window.addEventListener('starbloom:cameradistance', distSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Camera2D />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);

    // Trigger Fit Screen in 2D
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
    });
    await renderer.advanceFrames(5, 0.016);

    expect(renderer.scene).toBeDefined();
    window.removeEventListener('starbloom:cameradistance', distSpy);
    await renderer.unmount();
  });

  it('halts fitcamera immediately when user camera interaction occurs midway', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(2, 0.016);

    // Trigger Fit Screen
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
    });
    await renderer.advanceFrames(1, 0.016);

    // User interacts midway with camera
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    await renderer.advanceFrames(2, 0.016);

    expect(renderer.scene).toBeDefined();
    await renderer.unmount();
  });

  it('vertically recenters the universe while either side panel is being resized', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(4, 0.016);
    target.y += 100;
    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');
    testCamera.position.y += 100;

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    await renderer.advanceFrames(1, 0.016);
    const manuallyPannedTargetY = target.y;
    const manuallyPannedCameraY = testCamera.position.y;

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: true } }));
    });
    await renderer.advanceFrames(1, 0.016);

    expect(target.y).not.toBe(manuallyPannedTargetY);
    expect(testCamera.position.y).not.toBe(manuallyPannedCameraY);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: false } }));
    });
    await renderer.unmount();
  });

  it('horizontally recenters the starbloom immediately during a panel resize, even after a manual pan', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    // Let the starbloom settle so its geometric centre is stable.
    await renderer.advanceFrames(900, 0.016);
    const centeredTargetX = target.x;
    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');
    const centeredCameraX = testCamera.position.x;

    // Simulate the user manually panning away from the centre.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    target.x += 120;
    testCamera.position.x += 120;
    await renderer.advanceFrames(1, 0.016);

    const pannedTargetY = target.y;

    // A panel opens/resizes during the drag: X snaps back in a single frame.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: true } }));
      window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 640 } }));
    });
    await renderer.advanceFrames(1, 0.016);

    expect(target.x).toBeCloseTo(centeredTargetX, 1);
    // The camera eye moves by the same amount, preserving the viewing angle.
    expect(testCamera.position.x).toBeCloseTo(centeredCameraX, 1);
    // Horizontal only: the panel re-centring never moves Y.
    expect(target.y).toBeCloseTo(pannedTargetY, 5);

    await renderer.unmount();
  });

  it('glides the starbloom back to the screen centre on X and Y when a panel closes', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    await renderer.advanceFrames(900, 0.016);
    const centeredTargetX = target.x;
    const centeredTargetY = target.y;
    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');
    const centeredCameraX = testCamera.position.x;
    const centeredCameraY = testCamera.position.y;

    // Open a panel (no drag) and let the X/Y glide settle.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 640 } }));
    });
    await renderer.advanceFrames(120, 0.016);

    // Pan away on X and Y while the panel is open.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    target.x -= 90;
    testCamera.position.x -= 90;
    target.y -= 50;
    testCamera.position.y -= 50;
    await renderer.advanceFrames(1, 0.016);

    // Closing the panel (`panellayout` is the Diagnostics/Settings/Video parity
    // event) glides the orbit target back to the graph centre on X and Y.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
    });
    await renderer.advanceFrames(200, 0.016);

    expect(target.x).toBeCloseTo(centeredTargetX, 1);
    expect(testCamera.position.x).toBeCloseTo(centeredCameraX, 1);
    expect(target.y).toBeCloseTo(centeredTargetY, 1);
    expect(testCamera.position.y).toBeCloseTo(centeredCameraY, 1);

    await renderer.unmount();
  });

  it('preserves zoom distance (does not zoom out) when opening or closing a panel', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    await renderer.advanceFrames(320, 0.016);
    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    // Simulate user zooming in much closer than fitDistance (~25+).
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    const dir = new THREE.Vector3().subVectors(testCamera.position, target).normalize();
    testCamera.position.copy(target).addScaledVector(dir, 10);
    await renderer.advanceFrames(2, 0.016);
    expect(testCamera.position.distanceTo(target)).toBeCloseTo(10, 1);

    // Open a panel and let horizontal recentering finish.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 640 } }));
    });
    await renderer.advanceFrames(120, 0.016);
    expect(testCamera.position.distanceTo(target)).toBeCloseTo(10, 1);

    // Close the panel and let horizontal recentering finish.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
    });
    await renderer.advanceFrames(120, 0.016);
    expect(testCamera.position.distanceTo(target)).toBeCloseTo(10, 1);

    await renderer.unmount();
  });

  it('preserves zoom distance when deselecting a node even with a pending panel layout change', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} selectedNodeId='react' />
      </InteractionProvider>,
    );

    // Let flight-to-node complete so the camera is zoomed in on the node.
    await renderer.advanceFrames(140, 0.016);
    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');
    const zoomedDistance = testCamera.position.distanceTo(target);

    // Trigger a panel layout change while the node is selected, then deselect.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 640 } }));
    });
    await renderer.update(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} selectedNodeId={null} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(120, 0.016);

    expect(testCamera.position.distanceTo(target)).toBeCloseTo(zoomedDistance, 1);

    await renderer.unmount();
  });

  it('rotates and zooms toward the active commit cluster in timelineMode', async () => {
    const timelineTreeData: Record<string, TechConfig> = {
      ...sampleTreeData,
      lodash: { label: 'lodash', kind: 'dep', color: '#3b82f6', icon: 'node', scale: 1.0 },
      axios: { label: 'axios', kind: 'dep', color: '#8b5cf6', icon: 'node', scale: 1.0 },
      three: { label: 'three', kind: 'dep', color: '#ffffff', icon: 'three', scale: 1.1 },
      vitest: { label: 'vitest', kind: 'devDep', color: '#22c55e', icon: 'vitest', scale: 1.0 },
      eslint: { label: 'eslint', kind: 'devDep', color: '#6366f1', icon: 'eslint', scale: 1.0 },
      tailwind: { label: 'tailwindcss', kind: 'dep', color: '#38bdf8', icon: 'tailwind', scale: 1.0 },
    };

    const target = new THREE.Vector3(0, 0, 0);
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree
          data={timelineTreeData}
          timelineMode
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'react', type: 'added' }]}
        />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    // Start far away looking along straight +Z axis
    testCamera.position.set(0, 0, 110);
    const startAngle = Math.atan2(testCamera.position.x - target.x, testCamera.position.z - target.z);

    // Advance frames so force layout seeds nodes and timeline director smoothly zooms & orbits toward cluster
    await renderer.advanceFrames(60, 0.03);

    const endDist = testCamera.position.distanceTo(target);
    const endAngle = Math.atan2(testCamera.position.x - target.x, testCamera.position.z - target.z);

    // Camera should zoom closer than 65 (well inside initial 110, approaching clamp [18, 48])
    expect(endDist).toBeLessThan(65);
    expect(endDist).toBeGreaterThanOrEqual(17);
    // Camera azimuth/elevation should engage around cluster (non-zero Y elevation or rotated azimuth)
    expect(Math.abs(endAngle - startAngle) + Math.abs(testCamera.position.y)).toBeGreaterThan(0.1);

    await renderer.unmount();
  });

  it('pauses timeline camera follow on starbloom:usercamerainteraction and resumes only on starbloom:timelineplay', async () => {
    const timelineTreeData: Record<string, TechConfig> = {
      ...sampleTreeData,
      lodash: { label: 'lodash', kind: 'dep', color: '#3b82f6', icon: 'node', scale: 1.0 },
      axios: { label: 'axios', kind: 'dep', color: '#8b5cf6', icon: 'node', scale: 1.0 },
      three: { label: 'three', kind: 'dep', color: '#ffffff', icon: 'three', scale: 1.1 },
    };

    const target = new THREE.Vector3(0, 0, 0);
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree
          data={timelineTreeData}
          timelineMode
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'react', type: 'modified' }]}
        />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    await renderer.advanceFrames(25, 0.03);

    // Simulate user grabbing the camera manually
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    testCamera.position.set(12, 6, 95);

    // Director must stay paused and leave manual camera position untouched
    await renderer.advanceFrames(25, 0.03);
    expect(testCamera.position.x).toBeCloseTo(12, 4);
    expect(testCamera.position.z).toBeCloseTo(95, 4);

    // Playing: false must NOT resume camera follow
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:timelineplay', { detail: { playing: false } }));
    });
    await renderer.advanceFrames(20, 0.03);
    expect(testCamera.position.z).toBeCloseTo(95, 4);

    // Playing: true resumes timeline camera follow smoothly toward cluster
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:timelineplay', { detail: { playing: true } }));
    });
    await renderer.advanceFrames(50, 0.03);
    expect(testCamera.position.distanceTo(target)).toBeLessThan(65);

    await renderer.unmount();
  });

  it('does not auto-resume timeline follow after 3s when playback is stopped and starbloom:fitcamera is triggered', async () => {
    vi.useFakeTimers();
    try {
      const target = new THREE.Vector3(0, 0, 0);
      const cameraRef: { current: THREE.Camera | null } = { current: null };
      const captureCamera = (camera: THREE.Camera) => {
        cameraRef.current = camera;
      };

      const renderer = await ReactThreeTestRenderer.create(
        <InteractionProvider>
          <RegisterTestControls target={target} onCamera={captureCamera} />
          <Tree
            data={sampleTreeData}
            timelineMode
            author={{ name: 'Alice' }}
            targetActions={[{ id: 'react', type: 'modified' }]}
          />
        </InteractionProvider>,
      );

      const testCamera = cameraRef.current;
      if (!testCamera) throw new Error('Test camera was not registered');

      // Playback ends
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:timelineplay', { detail: { playing: false } }));
      });
      // User clicks Fit Screen
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
      });
      await renderer.advanceFrames(60, 0.03);
      const fittedDistance = testCamera.position.distanceTo(target);

      // Simulate user interaction and advance 4 seconds (> 3s resume timer)
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
        vi.advanceTimersByTime(4000);
      });
      await renderer.advanceFrames(40, 0.03);

      // Camera must NOT zoom back into cluster follow
      expect(testCamera.position.distanceTo(target)).toBeCloseTo(fittedDistance, 1);
      await renderer.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('interpolates camera slower when starbloom:fitcamera is dispatched with slow: true', async () => {
    const runFitAndMeasureDelta = async (slow: boolean) => {
      const target = new THREE.Vector3(0, 0, 0);
      const cameraRef: { current: THREE.Camera | null } = { current: null };
      const captureCamera = (camera: THREE.Camera) => {
        cameraRef.current = camera;
      };

      const renderer = await ReactThreeTestRenderer.create(
        <InteractionProvider>
          <RegisterTestControls target={target} onCamera={captureCamera} />
          <Tree data={sampleTreeData} timelineMode />
        </InteractionProvider>,
      );

      const testCamera = cameraRef.current;
      if (!testCamera) throw new Error('Test camera was not registered');

      // Start zoomed far out so fitcamera must dolly inward
      testCamera.position.set(0, 0, 120);
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:fitcamera', { detail: { slow } }));
      });
      await renderer.advanceFrames(10, 0.03);
      const distAfter = testCamera.position.distanceTo(target);
      await renderer.unmount();
      return 120 - distAfter;
    };

    const normalProgress = await runFitAndMeasureDelta(false);
    const slowProgress = await runFitAndMeasureDelta(true);

    expect(normalProgress).toBeGreaterThan(0);
    expect(slowProgress).toBeGreaterThan(0);
    expect(slowProgress).toBeLessThan(normalProgress);
  });

  it('flies smoothly to a newly added node in project mode without selecting it', async () => {
    const target = new THREE.Vector3(0, 0, 0);
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };
    const selectSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    await renderer.advanceFrames(200, 0.016);
    testCamera.position.set(0, 0, 120);
    await renderer.advanceFrames(5, 0.016);
    const startAngle = Math.atan2(testCamera.position.x - target.x, testCamera.position.z - target.z);

    const updatedData: Record<string, TechConfig> = {
      ...sampleTreeData,
      zod: {
        label: 'zod',
        kind: 'dep',
        color: '#3b82f6',
        icon: 'node',
        scale: 1.0,
      },
    };

    await renderer.update(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={updatedData} />
      </InteractionProvider>,
    );

    // Advance enough frames for the cinematic flight (~2.0s) to finish
    await renderer.advanceFrames(140, 0.02);

    const endAngle = Math.atan2(testCamera.position.x - target.x, testCamera.position.z - target.z);

    // Camera orbited around the starbloom and flew closer to the focused distance without selecting
    expect(Math.abs(endAngle - startAngle)).toBeGreaterThan(0.01);
    expect(testCamera.position.distanceTo(target)).toBeLessThan(20);
    // Flight must NOT select the node
    expect(selectSpy).not.toHaveBeenCalled();

    window.removeEventListener('starbloom:selectnode', selectSpy);
    await renderer.unmount();
  });

  it('does not fly to a newly added node when the user has already interacted with the camera', async () => {
    const target = new THREE.Vector3(0, 0, 0);
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    await renderer.advanceFrames(60, 0.016);
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));
    });
    testCamera.position.set(15, 5, 115);
    const manualDistance = testCamera.position.distanceTo(target);

    const updatedData: Record<string, TechConfig> = {
      ...sampleTreeData,
      zod: {
        label: 'zod',
        kind: 'dep',
        color: '#3b82f6',
        icon: 'node',
        scale: 1.0,
      },
    };

    await renderer.update(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={updatedData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(120, 0.02);

    expect(testCamera.position.distanceTo(target)).toBeCloseTo(manualDistance, 2);

    await renderer.unmount();
  });

  it('keeps auto-framing and new-node flights active after opening and closing a side panel', async () => {
    const target = new THREE.Vector3();
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    await renderer.advanceFrames(200, 0.016);

    // Open then close a panel without interacting with the camera.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 520 } }));
    });
    await renderer.advanceFrames(150, 0.016);
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 0 } }));
    });
    await renderer.advanceFrames(150, 0.016);

    testCamera.position.set(0, 0, 120);
    const distBeforeNewNode = testCamera.position.distanceTo(target);
    const updatedData: Record<string, TechConfig> = {
      ...sampleTreeData,
      zod: {
        label: 'zod',
        kind: 'dep',
        color: '#3b82f6',
        icon: 'node',
        scale: 1.0,
      },
    };

    await renderer.update(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={updatedData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(140, 0.02);

    // Panel recenter must NOT lock userInteractedRef and block new-node flight.
    expect(testCamera.position.distanceTo(target)).toBeLessThan(distBeforeNewNode);

    await renderer.unmount();
  });

  it('still allows manual fitcamera and panel recenter when autoFitToScreen is disabled', async () => {
    mockSettingsOverrides = { autoFitToScreen: false };
    const target = new THREE.Vector3(0, 0, 0);
    const cameraRef: { current: THREE.Camera | null } = { current: null };
    const captureCamera = (camera: THREE.Camera) => {
      cameraRef.current = camera;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={captureCamera} />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );

    const testCamera = cameraRef.current;
    if (!testCamera) throw new Error('Test camera was not registered');

    testCamera.position.set(0, 0, 140);
    const initialDistance = testCamera.position.distanceTo(target);
    await renderer.advanceFrames(60, 0.016);
    // Passive auto-framing stays off when autoFitToScreen is false.
    expect(testCamera.position.distanceTo(target)).toBeCloseTo(initialDistance, 1);

    // Pan away then close panel: panel recenter still works without changing zoom depth.
    target.x += 50;
    testCamera.position.x += 50;
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 400 } }));
    });
    await renderer.advanceFrames(180, 0.016);
    expect(target.x).toBeLessThan(20);

    // Explicit Fit Screen (`starbloom:fitcamera`) still frames the starbloom.
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
    });
    await renderer.advanceFrames(120, 0.02);
    expect(testCamera.position.distanceTo(target)).toBeLessThan(initialDistance);

    await renderer.unmount();
  });

  it('orbits horizontal azimuth toward the newly created frontier while keeping overview elevation and distance', () => {
    const camPos = new THREE.Vector3(0, 20, 100);
    const target = new THREE.Vector3(0, 0, 0);
    const positions = new Map<string, THREE.Vector3>([['new-node', new THREE.Vector3(40, 0, 0)]]);
    const smoothedXZ = { x: 0, z: 0, initialized: false, angularVelocity: 0 };
    const outDir = new THREE.Vector3();

    const startAngle = Math.atan2(camPos.x - target.x, camPos.z - target.z);
    for (let i = 0; i < 600; i++) {
      const moved = computeFrontierOrbitDirection(
        camPos,
        target,
        0,
        0,
        ['new-node'],
        positions,
        0.5,
        0.05,
        smoothedXZ,
        outDir,
      );
      expect(Math.abs(smoothedXZ.angularVelocity)).toBeLessThanOrEqual(0.08 + 1e-6);
      if (moved) {
        camPos.copy(target).addScaledVector(outDir, 100);
      }
      if (i === 0) {
        // First frame ramps smoothly from zero angular velocity instead of snapping.
        const stepAngle = Math.atan2(camPos.x - target.x, camPos.z - target.z);
        expect(Math.abs(stepAngle - startAngle)).toBeLessThan(0.03);
      }
    }

    // Camera orbited around to the +X side so the frontier node at (+20, 0, 0) is directly in front.
    expect(camPos.x).toBeGreaterThan(80);
    expect(Math.abs(camPos.z)).toBeLessThan(15);
    // Elevation (+y = 20 at distance ~102) is preserved.
    expect(camPos.y).toBeCloseTo(19.6, 0);
  });

  it('orbits toward progressive assembly frontier when enabled and stays stationary when disabled', async () => {
    const multiNodeData: Record<string, TechConfig> = {
      ...sampleTreeData,
      deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'node', scale: 1.0 },
      src: { label: 'src', kind: 'folder', color: '#e3a857', icon: 'folder', scale: 1.1 },
      'src/a.ts': { label: 'a.ts', kind: 'file', color: '#3178c6', icon: 'file', scale: 0.7 },
      'src/b.ts': { label: 'b.ts', kind: 'file', color: '#3178c6', icon: 'file', scale: 0.7 },
      'src/c.ts': { label: 'c.ts', kind: 'file', color: '#3178c6', icon: 'file', scale: 0.7 },
      'src/d.ts': { label: 'd.ts', kind: 'file', color: '#3178c6', icon: 'file', scale: 0.7 },
      'src/e.ts': { label: 'e.ts', kind: 'file', color: '#3178c6', icon: 'file', scale: 0.7 },
    };

    mockSettingsOverrides = { assemblyBatchSize: 4, assemblyDelay: 0, fastPhysics: false, cameraFollowNewNodes: true };
    const targetOn = new THREE.Vector3();
    const camRefOn: { current: THREE.Camera | null } = { current: null };
    const rOn = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls
          target={targetOn}
          onCamera={(c) => {
            camRefOn.current = c;
          }}
        />
        <Tree data={multiNodeData} />
      </InteractionProvider>,
    );
    const camOn = camRefOn.current!;
    camOn.position.set(0, 10, 120);
    const startAngleOn = Math.atan2(camOn.position.x - targetOn.x, camOn.position.z - targetOn.z);
    await rOn.advanceFrames(120, 0.02);
    const endAngleOn = Math.atan2(camOn.position.x - targetOn.x, camOn.position.z - targetOn.z);
    const overviewDistOn = camOn.position.distanceTo(targetOn);
    await rOn.unmount();

    mockSettingsOverrides = {
      assemblyBatchSize: 4,
      assemblyDelay: 0,
      fastPhysics: false,
      cameraFollowNewNodes: false,
    };
    const targetOff = new THREE.Vector3();
    const camRefOff: { current: THREE.Camera | null } = { current: null };
    const rOff = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls
          target={targetOff}
          onCamera={(c) => {
            camRefOff.current = c;
          }}
        />
        <Tree data={multiNodeData} />
      </InteractionProvider>,
    );
    const camOff = camRefOff.current!;
    camOff.position.set(0, 10, 120);
    const startAngleOff = Math.atan2(camOff.position.x - targetOff.x, camOff.position.z - targetOff.z);
    await rOff.advanceFrames(120, 0.02);
    const endAngleOff = Math.atan2(camOff.position.x - targetOff.x, camOff.position.z - targetOff.z);
    await rOff.unmount();

    // Overview framing distance stays zoomed out (>= 25), NOT tight node focus (< 20).
    expect(overviewDistOn).toBeGreaterThanOrEqual(25);
    expect(Math.abs(endAngleOn - startAngleOn)).toBeGreaterThan(0.05);
    expect(Math.abs(endAngleOff - startAngleOff)).toBeLessThan(0.02);
  });

  it('ignores empty initial scan for flyntonode and triggers starbloom:fitcamera on large branch switches', async () => {
    const flySpy = vi.fn();
    const fitSpy = vi.fn();
    window.addEventListener('starbloom:flyntonode', flySpy);
    window.addEventListener('starbloom:fitcamera', fitSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={{}} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);

    // Transition from empty placeholder scan to initial project data: must NOT emit tight flyntonode.
    await renderer.update(
      <InteractionProvider>
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);
    expect(flySpy).not.toHaveBeenCalled();

    // Large branch switch (>25 added nodes) emits starbloom:fitcamera rather than tight cluster flight.
    const branchData: Record<string, TechConfig> = { ...sampleTreeData };
    for (let i = 0; i < 30; i++) {
      branchData[`pkg-${i}`] = { label: `pkg-${i}`, kind: 'dep', color: '#3b82f6', icon: 'node', scale: 1 };
    }
    fitSpy.mockClear();
    flySpy.mockClear();

    await renderer.update(
      <InteractionProvider>
        <Tree data={branchData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);

    expect(fitSpy).toHaveBeenCalledTimes(1);
    expect(flySpy).not.toHaveBeenCalled();

    window.removeEventListener('starbloom:flyntonode', flySpy);
    window.removeEventListener('starbloom:fitcamera', fitSpy);
    await renderer.unmount();
  });

  it('positions the default 3D camera ~10 degrees above horizontal for better halo visibility', () => {
    const [x, y, z] = DEFAULT_CAMERA_POSITION;
    const distance = Math.hypot(x, y, z);
    const elevationDeg = (Math.atan2(y, z) * 180) / Math.PI;

    expect(x).toBe(0);
    expect(distance).toBeCloseTo(DEFAULT_CAMERA_DISTANCE, 2);
    expect(elevationDeg).toBeCloseTo(DEFAULT_CAMERA_ELEVATION_DEG, 1);
  });

  it('gently elevates a flat 0-degree camera toward 10 degrees during frontier orbit while preserving higher angles', () => {
    const target = new THREE.Vector3(0, 0, 0);
    const positions = new Map<string, THREE.Vector3>([['new-node', new THREE.Vector3(0, 0, 40)]]);
    const smoothedXZ = { x: 0, z: 0, initialized: false, angularVelocity: 0 };
    const outDir = new THREE.Vector3();

    const flatCam = new THREE.Vector3(0, 0, 100);
    for (let i = 0; i < 80; i++) {
      if (
        computeFrontierOrbitDirection(flatCam, target, 0, 0, ['new-node'], positions, 0.5, 0.05, smoothedXZ, outDir)
      ) {
        flatCam.copy(target).addScaledVector(outDir, 100);
      }
    }
    const finalElevRad = Math.atan2(flatCam.y, Math.hypot(flatCam.x, flatCam.z));
    expect(finalElevRad).toBeGreaterThan(DEFAULT_CAMERA_ELEVATION_RAD * 0.85);
    expect(finalElevRad).toBeLessThanOrEqual(DEFAULT_CAMERA_ELEVATION_RAD + 0.01);

    // Already elevated (>= 10 deg) stays unchanged
    const elevatedCam = new THREE.Vector3(0, 30, 100);
    const startElev = Math.atan2(elevatedCam.y, Math.hypot(elevatedCam.x, elevatedCam.z));
    const settled = computeFrontierOrbitDirection(
      elevatedCam,
      target,
      0,
      0,
      ['new-node'],
      positions,
      0.5,
      0.05,
      { x: 0, z: 0, initialized: false, angularVelocity: 0 },
      outDir,
    );
    expect(settled).toBe(false);
    expect(startElev).toBeGreaterThan(DEFAULT_CAMERA_ELEVATION_RAD);
  });

  it('coasts with exponential inertia and preserves elevation before gently stopping', () => {
    const camPos = new THREE.Vector3(0, 20, 100);
    const target = new THREE.Vector3(0, 0, 0);
    const smoothedXZ = { x: 0, z: 0, initialized: true, angularVelocity: 0.25 };
    const outDir = new THREE.Vector3();

    const startAngle = Math.atan2(camPos.x - target.x, camPos.z - target.z);
    const startElev = Math.atan2(camPos.y, Math.hypot(camPos.x, camPos.z));
    let prevSpeed = smoothedXZ.angularVelocity;
    let activeSteps = 0;

    for (let i = 0; i < 200; i++) {
      const moved = stepFrontierOrbitCoast(camPos, target, 0.05, smoothedXZ, outDir);
      if (!moved) break;
      activeSteps++;
      expect(smoothedXZ.angularVelocity).toBeLessThan(prevSpeed);
      prevSpeed = smoothedXZ.angularVelocity;
      camPos.copy(target).addScaledVector(outDir, 100);
    }

    const endAngle = Math.atan2(camPos.x - target.x, camPos.z - target.z);
    const endElev = Math.atan2(camPos.y, Math.hypot(camPos.x, camPos.z));

    expect(activeSteps).toBeGreaterThan(20);
    expect(endAngle).toBeGreaterThan(startAngle + 0.1);
    expect(endElev).toBeCloseTo(startElev, 3);
    expect(smoothedXZ.angularVelocity).toBe(0);
    expect(stepFrontierOrbitCoast(camPos, target, 0.05, smoothedXZ, outDir)).toBe(false);
  });

  it('ignores camera-triggered unfreezePhysics when stableDiffLayout and freezeInitialLayout are active', async () => {
    const target = new THREE.Vector3(0, 0, 0);
    const metricsEvents: Array<{ isPhysicsFrozen?: boolean }> = [];
    const onMetrics = (e: Event) => {
      metricsEvents.push((e as CustomEvent<{ isPhysicsFrozen?: boolean }>).detail);
    };
    window.addEventListener('starbloom:graphmetrics', onMetrics);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <RegisterTestControls target={target} onCamera={() => {}} />
        <Tree
          data={sampleTreeData}
          diff={{
            baseRef: 'base-sha',
            base: {
              root: sampleTreeData['root']!,
              'package.json': sampleTreeData['package.json']!,
            },
          }}
          stableDiffLayout
          freezeInitialLayout
          timelineMode
        />
      </InteractionProvider>,
    );

    await ReactThreeTestRenderer.act(async () => {
      await renderer.advanceFrames(2, 0.016);
    });

    metricsEvents.length = 0;
    await ReactThreeTestRenderer.act(async () => {
      unfreezePhysics();
      await renderer.advanceFrames(3, 0.016);
    });

    window.removeEventListener('starbloom:graphmetrics', onMetrics);
    expect(metricsEvents.some((m) => m.isPhysicsFrozen === false)).toBe(false);
    await renderer.unmount();
  });
});
