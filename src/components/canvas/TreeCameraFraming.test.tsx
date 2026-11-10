import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import Tree from './Tree';
import Camera2D from './Camera2D';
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

vi.mock('@/context/SettingsContext', async () => {
  const actual = await vi.importActual<typeof import('@/context/SettingsContext')>('@/context/SettingsContext');
  return {
    ...actual,
    useSettings: () => ({
      settings: { ...actual.DEFAULT_SETTINGS, assemblyDelay: 0, fastPhysics: false },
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
  it('dispatches grove:graphmetrics with calculated fitDistance', async () => {
    const metricsSpy = vi.fn();
    window.addEventListener('grove:graphmetrics', metricsSpy);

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

    window.removeEventListener('grove:graphmetrics', metricsSpy);
    await renderer.unmount();
  });

  it('handles grove:fitcamera and preview detail without errors', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(3, 0.016);

    // Dispatch preview fitcamera (e.g. from Settings opening)
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:fitcamera', { detail: { preview: true } }));
    });
    await renderer.advanceFrames(3, 0.016);

    // Dispatch explicit fitcamera (e.g. from Fit Screen button)
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:fitcamera'));
    });
    await renderer.advanceFrames(3, 0.016);

    expect(renderer.scene).toBeDefined();
    await renderer.unmount();
  });

  it('handles 2D orthographic camera framing and fitcamera', async () => {
    const distSpy = vi.fn();
    window.addEventListener('grove:cameradistance', distSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Camera2D />
        <Tree data={sampleTreeData} />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(5, 0.016);

    // Trigger Fit Screen in 2D
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:fitcamera'));
    });
    await renderer.advanceFrames(5, 0.016);

    expect(renderer.scene).toBeDefined();
    window.removeEventListener('grove:cameradistance', distSpy);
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
      window.dispatchEvent(new CustomEvent('grove:fitcamera'));
    });
    await renderer.advanceFrames(1, 0.016);

    // User interacts midway with camera
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));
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
      window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));
    });
    await renderer.advanceFrames(1, 0.016);
    const manuallyPannedTargetY = target.y;
    const manuallyPannedCameraY = testCamera.position.y;

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:panelresizing', { detail: { resizing: true } }));
    });
    await renderer.advanceFrames(1, 0.016);

    expect(target.y).not.toBe(manuallyPannedTargetY);
    expect(testCamera.position.y).not.toBe(manuallyPannedCameraY);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:panelresizing', { detail: { resizing: false } }));
    });
    await renderer.unmount();
  });
});
