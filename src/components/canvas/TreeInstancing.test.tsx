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

/** Repeated custom icons (no SVG metadata) must never be instanced. */
const customIconData: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#3b82f6', icon: 'folder', scale: 1.5 },
  'react-a': { label: 'react-a', kind: 'dep', color: '#61dafb', icon: 'react' },
  'react-b': { label: 'react-b', kind: 'dep', color: '#61dafb', icon: 'react' },
  'react-c': { label: 'react-c', kind: 'dep', color: '#61dafb', icon: 'react' },
  'react-d': { label: 'react-d', kind: 'dep', color: '#61dafb', icon: 'react' },
};

/** Geometry seeded into `geometryCache`, so icon meshes can be identified. */
let seededGeometry: THREE.BufferGeometry;

function renderTree(diff: TreeDiff | null = null, data: Record<string, TechConfig> = treeData) {
  return ReactThreeTestRenderer.create(
    <InteractionProvider>
      <Tree data={data} diff={diff} />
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

/** Meshes that draw the seeded TypeScript layers (front/back face of the icon). */
function layerMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry === seededGeometry) meshes.push(mesh);
  });
  return meshes;
}

describe('Tree icon instancing', () => {
  beforeEach(() => {
    // Seed the extruded layers so both the per-node and instanced paths render
    // synchronously (no SVG fetch inside the test).
    seededGeometry = new THREE.BoxGeometry(1, 1, 1);
    geometryCache.set(TYPESCRIPT_CACHE_KEY, [{ geometry: seededGeometry, colorHex: null, zOffset: 0 }]);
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

    // The per-node icons are gone in the same render pass: only the two layer
    // faces (front + back) remain, and both belong to the instanced group.
    expect(layerMeshes(renderer.scene.instance)).toHaveLength(2);
    expect(layerMeshes(groups[0]!)).toHaveLength(2);

    await renderer.unmount();
  });

  it('keeps the per-node path while a diff is on screen, then returns to instancing', async () => {
    const diff: TreeDiff = { baseRef: 'main', base: baseData };
    const renderer = await renderTree(diff);
    await renderer.advanceFrames(10, 0.016);

    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);
    expect(instancedMeshes(renderer.scene.instance)).toHaveLength(0);
    // Every visible TypeScript atom draws its own copy of the layers.
    expect(layerMeshes(renderer.scene.instance).length).toBeGreaterThan(0);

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
    expect(layerMeshes(renderer.scene.instance)).toHaveLength(2);
    expect(layerMeshes(groups[0]!)).toHaveLength(2);

    // A new diff turns it off again and the per-node copies come back.
    await ReactThreeTestRenderer.act(async () => {
      await renderer.update(
        <InteractionProvider>
          <Tree data={treeData} diff={diff} />
        </InteractionProvider>,
      );
    });
    await renderer.advanceFrames(10, 0.016);

    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);
    expect(layerMeshes(renderer.scene.instance).length).toBeGreaterThan(0);

    await renderer.unmount();
  });

  it('never instances repeated custom icons that lack SVG metadata', async () => {
    const renderer = await renderTree(null, customIconData);
    await renderer.advanceFrames(10, 0.016);

    let nodes = 0;
    renderer.scene.instance.traverse((object) => {
      if (object.name.startsWith('physics-node:')) nodes += 1;
    });

    expect(nodes).toBe(5);
    expect(instancedIconGroups(renderer.scene.instance)).toHaveLength(0);
    expect(instancedMeshes(renderer.scene.instance)).toHaveLength(0);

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

  it('keeps instancing active when diff is set with stableDiffLayout (TimelineTree)', async () => {
    const diff: TreeDiff = { baseRef: 'main', base: baseData };
    const renderer = await ReactThreeTestRenderer.create(
      <InteractionProvider>
        <Tree data={treeData} diff={diff} stableDiffLayout />
      </InteractionProvider>,
    );
    await renderer.advanceFrames(10, 0.016);

    const groups = instancedIconGroups(renderer.scene.instance);
    expect(groups).toHaveLength(1);
    expect(instancedMeshes(groups[0]!)).toHaveLength(3);

    await renderer.unmount();
  });
});
