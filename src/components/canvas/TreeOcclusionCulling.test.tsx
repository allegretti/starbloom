import ReactThreeTestRenderer from '@react-three/test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree from './Tree';
import type { TechConfig } from '@/config/techIcons';
import { InteractionProvider } from '@/context/InteractionContext';
import { DEFAULT_SETTINGS } from '@/context/SettingsContext';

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
});
