import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree from './Tree';
import type { TechConfig } from '@/config/techIcons';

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

const folderTreeData: Record<string, TechConfig> = {
  root: {
    label: 'my-project',
    kind: 'folder',
    color: '#3b82f6',
    icon: 'folder',
    scale: 1.5,
  },
  src: {
    label: 'src',
    kind: 'folder',
    color: '#eab308',
    icon: 'folder',
    scale: 1.2,
  },
  'src/index.ts': {
    label: 'index.ts',
    kind: 'file',
    color: '#38bdf8',
    icon: null,
    scale: 0.8,
  },
  'src/components': {
    label: 'components',
    kind: 'folder',
    color: '#eab308',
    icon: 'folder',
    scale: 1.0,
  },
  'src/components/Button.tsx': {
    label: 'Button.tsx',
    kind: 'file',
    color: '#38bdf8',
    icon: null,
    scale: 0.8,
  },
};

const allNamed = (root: THREE.Object3D, name: string) => {
  const found: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === name) found.push(o);
  });
  return found;
};

describe('3D Folder Collapse & Expansion in Tree', () => {
  it('renders all nodes when folders are expanded', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tree data={folderTreeData} />);
    await renderer.advanceFrames(3, 0.016);

    const textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    const labels = textMeshes.map((m) => m.userData['children']);

    expect(labels).toContain('src');
    expect(labels).toContain('index.ts');
    expect(labels).toContain('components');
    expect(labels).toContain('Button.tsx');
    await renderer.unmount();
  });

  it('hides descendants and shows collapsed count badge when folder is collapsed', async () => {
    const collapsed = new Set(['src']);
    const renderer = await ReactThreeTestRenderer.create(<Tree data={folderTreeData} collapsedFolderIds={collapsed} />);
    await renderer.advanceFrames(3, 0.016);

    const textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    const labels = textMeshes.map((m) => m.userData['children']);

    // Folder 'src' shows (+3) because index.ts, components and Button.tsx are inside it
    expect(labels).toContain('src (+3)');
    // Descendants must be hidden
    expect(labels).not.toContain('index.ts');
    expect(labels).not.toContain('components');
    expect(labels).not.toContain('Button.tsx');
    await renderer.unmount();
  });

  it('supports nested folder collapse (subfolder collapsed, parent expanded)', async () => {
    const collapsed = new Set(['src/components']);
    const renderer = await ReactThreeTestRenderer.create(<Tree data={folderTreeData} collapsedFolderIds={collapsed} />);
    await renderer.advanceFrames(3, 0.016);

    const textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    const labels = textMeshes.map((m) => m.userData['children']);

    // 'src' and 'index.ts' are still visible
    expect(labels).toContain('src');
    expect(labels).toContain('index.ts');
    // 'components' is collapsed with (+1) for Button.tsx
    expect(labels).toContain('components (+1)');
    // Button.tsx is hidden
    expect(labels).not.toContain('Button.tsx');
    await renderer.unmount();
  });

  it('responds to grove:togglefolder, grove:collapseall, and grove:expandall window events', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tree data={folderTreeData} />);
    await renderer.advanceFrames(3, 0.016);

    // 1. Collapse 'src' via event
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:togglefolder', { detail: { folderId: 'src' } }));
    });
    // Wait for the 350ms collapse animation timer to settle
    await new Promise((resolve) => setTimeout(resolve, 400));
    await renderer.advanceFrames(5, 0.016);

    let textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    let labels = textMeshes.map((m) => m.userData['children']);
    expect(labels).toContain('src (+3)');
    expect(labels).not.toContain('index.ts');

    // 2. Expand all via event
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:expandall'));
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
    await renderer.advanceFrames(5, 0.016);

    textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    labels = textMeshes.map((m) => m.userData['children']);
    expect(labels).toContain('src');
    expect(labels).toContain('index.ts');

    // 3. Collapse all via event
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('grove:collapseall'));
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
    await renderer.advanceFrames(5, 0.016);

    textMeshes = allNamed(renderer.scene.instance, 'text-mesh');
    labels = textMeshes.map((m) => m.userData['children']);
    expect(labels).toContain('src (+3)');
    expect(labels).not.toContain('index.ts');

    await renderer.unmount();
  });
});
