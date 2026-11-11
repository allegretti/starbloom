import ReactThreeTestRenderer from '@react-three/test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree, { type TreeDiff } from './Tree';
import type { TechConfig } from '@/config/techIcons';
import { InteractionProvider } from '@/context/InteractionContext';
import { DEFAULT_SETTINGS } from '@/context/SettingsContext';
import { geometryCache } from './NodeAtom/icons/SvgIcon';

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

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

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

const TYPESCRIPT_CACHE_KEY = '/logos/typescript.svg|0';

/** Four dev dependencies share the `typescript` SVG icon, so they can instance. */
const treeData: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#3b82f6', icon: 'folder', scale: 1.5 },
  'ts-a': { label: 'typescript-a', kind: 'devDep', color: '#3178c6', icon: 'typescript' },
  'ts-b': { label: 'typescript-b', kind: 'devDep', color: '#3178c6', icon: 'typescript' },
  'ts-c': { label: 'typescript-c', kind: 'devDep', color: '#3178c6', icon: 'typescript' },
  'ts-d': { label: 'typescript-d', kind: 'devDep', color: '#3178c6', icon: 'typescript' },
};

const baseData: Record<string, TechConfig> = {
  ...treeData,
  // Present only in the base scan: renders as a removed ghost.
  'ts-gone': { label: 'typescript-gone', kind: 'devDep', color: '#3178c6', icon: 'typescript' },
};

function renderTree(diff: TreeDiff | null = null) {
  return ReactThreeTestRenderer.create(
    <InteractionProvider>
      <Tree data={treeData} diff={diff} />
    </InteractionProvider>,
  );
}

function instancedIconGroups(root: THREE.Object3D): THREE.Group[] {
  const groups: THREE.Group[] = [];
  root.traverse((object) => {
    if (object.name === 'instanced-icon-group') groups.push(object as THREE.Group);
  });
  return groups;
}

function instancedMeshes(root: THREE.Object3D): THREE.InstancedMesh[] {
  const meshes: THREE.InstancedMesh[] = [];
  root.traverse((object) => {
    if ((object as THREE.InstancedMesh).isInstancedMesh && object.parent?.name === 'instanced-icon-group') {
      meshes.push(object as THREE.InstancedMesh);
    }
  });
  return meshes;
}

describe('Tree icon instancing', () => {
  beforeEach(() => {
    // Seed the extruded layers so both the per-node and instanced paths render
    // synchronously (no SVG fetch inside the test).
    geometryCache.set(TYPESCRIPT_CACHE_KEY, [{ geometry: new THREE.BoxGeometry(1, 1, 1), colorHex: null, zOffset: 0 }]);
    state.settings = {
      ...DEFAULT_SETTINGS,
      assemblyDelay: 0,
      assemblyBatchSize: 80,
      fastPhysics: false,
      rotateOrbitals: false,
      autoQuality: false,
      // Labels are irrelevant here and their deferred mounting would schedule
      // state updates outside `act`.
      labelMode: 'hidden',
    };
  });

  afterEach(() => {
    geometryCache.delete(TYPESCRIPT_CACHE_KEY);
  });

  it('hands settled repeated icons over to a single full-detail instanced group', async () => {
    const renderer = await renderTree();
    await renderer.advanceFrames(10, 0.016);

    const groups = instancedIconGroups(renderer.scene.instance);
    expect(groups).toHaveLength(1);

    const meshes = instancedMeshes(groups[0]!);
    // Full sandwich detail (front + back + backing) proves `lodLevel` stays 0:
    // a degraded LOD would collapse this to one mesh.
    expect(meshes).toHaveLength(3);
    expect(meshes.every((mesh) => mesh.count === 4)).toBe(true);

    await renderer.unmount();
  });

  it('keeps the per-node path while a diff is on screen, then returns to instancing', async () => {
    const diff: TreeDiff = { baseRef: 'main', base: baseData };
    const renderer = await renderTree(diff);
    await renderer.advanceFrames(10, 0.016);

    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);
    expect(instancedMeshes(renderer.scene.instance)).toHaveLength(0);

    // Diff cleared: the hand-off back to the instanced path must happen in the
    // same render pass that hides the per-node icons.
    await ReactThreeTestRenderer.act(async () => {
      await renderer.update(
        <InteractionProvider>
          <Tree data={treeData} diff={null} />
        </InteractionProvider>,
      );
    });
    await renderer.advanceFrames(10, 0.016);

    const groups = instancedIconGroups(renderer.scene.instance);
    expect(groups).toHaveLength(1);
    expect(instancedMeshes(groups[0]!)).toHaveLength(3);

    // A new diff turns it off again.
    await ReactThreeTestRenderer.act(async () => {
      await renderer.update(
        <InteractionProvider>
          <Tree data={treeData} diff={diff} />
        </InteractionProvider>,
      );
    });
    await renderer.advanceFrames(10, 0.016);

    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);

    await renderer.unmount();
  });

  it('never instances while the progressive assembly is still revealing atoms', async () => {
    state.settings = {
      ...state.settings,
      assemblyDelay: 5000,
      assemblyBatchSize: 1,
    };

    const renderer = await renderTree();
    await renderer.advanceFrames(10, 0.016);

    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);

    await renderer.unmount();
  });
});
