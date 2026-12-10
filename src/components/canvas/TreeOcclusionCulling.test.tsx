import ReactThreeTestRenderer from '@react-three/test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import Tree from './Tree';
import type { TechConfig } from '@/config/techIcons';
import { InteractionProvider } from '@/context/InteractionContext';
import { DEFAULT_SETTINGS } from '@/context/SettingsContext';

const cameraState = { camera: null as THREE.Camera | null };

/** Captures the R3F camera so tests can move it directly between frames. */
function CameraCapture() {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    cameraState.camera = camera;
  }, [camera]);
  return null;
}

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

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
      settings: state.settings,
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
  root: { label: 'my-project', kind: 'folder', color: '#3b82f6', icon: 'folder', scale: 1.5 },
  'package.json': { label: 'package.json', kind: 'file', color: '#eab308', icon: 'packagejson', scale: 1.0 },
  react: { label: 'react', kind: 'dep', color: '#06b6d4', icon: 'react', scale: 1.2 },
};

function nodeGroups(renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>): THREE.Group[] {
  const groups: THREE.Group[] = [];
  renderer.scene.instance.traverse((obj) => {
    if (obj.name.startsWith('physics-node:')) {
      groups.push(obj as THREE.Group);
    }
  });
  return groups;
}

async function renderTree() {
  const renderer = await ReactThreeTestRenderer.create(
    <InteractionProvider>
      <Tree data={sampleTreeData} />
      <CameraCapture />
    </InteractionProvider>,
  );
  await renderer.advanceFrames(5, 0.016);
  return renderer;
}

describe('Tree occlusion culling', () => {
  beforeEach(() => {
    state.settings = {
      ...DEFAULT_SETTINGS,
      assemblyDelay: 0,
      fastPhysics: false,
      occlusionCulling: false,
      occlusionCullingDistance: 1,
    };
  });

  it('keeps every node visible when occlusion culling is off', async () => {
    const renderer = await renderTree();
    const groups = nodeGroups(renderer);

    expect(groups).toHaveLength(3);
    expect(groups.every((group) => group.visible)).toBe(true);

    await renderer.unmount();
  });

  it('hides nodes beyond the configured camera distance', async () => {
    state.settings = { ...state.settings, occlusionCulling: true };
    const renderer = await renderTree();
    const groups = nodeGroups(renderer);

    expect(groups).toHaveLength(3);
    expect(groups.every((group) => group.visible === false)).toBe(true);

    await renderer.unmount();
  });

  it('restores visibility when nodes fall back inside the threshold', async () => {
    state.settings = { ...state.settings, occlusionCulling: true, occlusionCullingDistance: 10000 };
    const renderer = await renderTree();
    const groups = nodeGroups(renderer);

    expect(groups.every((group) => group.visible)).toBe(true);

    await renderer.unmount();
  });

  it('keeps the selected node visible even beyond the culling distance', async () => {
    state.settings = { ...state.settings, occlusionCulling: true };
    const renderer = await renderTree();

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: 'react' } }));
    });
    await renderer.advanceFrames(2, 0.016);

    const selected = renderer.scene.instance.getObjectByName('physics-node:react') as THREE.Group;
    expect(selected.visible).toBe(true);
    expect(
      nodeGroups(renderer)
        .filter((group) => group !== selected)
        .every((group) => !group.visible),
    ).toBe(true);

    await renderer.unmount();
  });

  it('updates visibility when the camera moves after physics settles', async () => {
    state.settings = {
      ...state.settings,
      occlusionCulling: true,
      occlusionCullingDistance: 1,
      // Keep auto-framing from fighting the simulated orbit.
      autoFitToScreen: false,
    };
    const renderer = await renderTree();

    // Run long enough for auto-freeze to kick in.
    await renderer.advanceFrames(80, 0.016);
    const react = renderer.scene.instance.getObjectByName('physics-node:react') as THREE.Group;
    expect(react.visible).toBe(false);

    // Move the camera onto the node: it must become visible even while frozen.
    react.updateWorldMatrix(true, false);
    const world = react.getWorldPosition(new THREE.Vector3());
    expect(cameraState.camera).not.toBeNull();
    cameraState.camera!.position.set(world.x, world.y, world.z);
    await renderer.advanceFrames(2, 0.016);

    expect(react.visible).toBe(true);

    await renderer.unmount();
  });
});
