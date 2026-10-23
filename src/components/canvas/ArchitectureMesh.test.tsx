import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ArchitectureMesh } from './ArchitectureMesh';
import type { ArchitectureLink } from '@/lib/architectureMesh';

describe('ArchitectureMesh', () => {
  it('renders nothing when enabled is false or links are empty', async () => {
    const positions = new Map<string, THREE.Vector3>();
    const renderer = await ReactThreeTestRenderer.create(
      <ArchitectureMesh links={[]} positions={positions} isFrozen={() => true} enabled={false} />,
    );
    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders lineSegments when valid links with positions are provided', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['fileA', new THREE.Vector3(0, 0, 0)],
      ['fileB', new THREE.Vector3(10, 0, 5)],
    ]);
    const links: ArchitectureLink[] = [{ source: 'fileA', target: 'fileB', kind: 'internal' }];

    const renderer = await ReactThreeTestRenderer.create(
      <ArchitectureMesh links={links} positions={positions} isFrozen={() => false} enabled={true} intensity={0.5} />,
    );

    expect(renderer.scene.children).toHaveLength(1);
    const lineSeg = renderer.scene.children[0];
    expect(lineSeg).toBeDefined();

    await renderer.unmount();
  });

  it('filters out links where source or target position is missing', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['fileA', new THREE.Vector3(0, 0, 0)],
      // fileC position is missing
    ]);
    const links: ArchitectureLink[] = [{ source: 'fileA', target: 'fileC', kind: 'external' }];

    const renderer = await ReactThreeTestRenderer.create(
      <ArchitectureMesh links={links} positions={positions} isFrozen={() => true} enabled={true} />,
    );

    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });
});
