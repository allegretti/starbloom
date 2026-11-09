import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  DynamicConnectionLine,
  defaultCylinderGeometry,
  highlightedCylinderGeometry,
  defaultLinkMaterial,
  addedLinkMaterial,
  modifiedLinkMaterial,
  spotlightLinkMaterial,
  dimmedLinkMaterial,
} from './Tree';

describe('DynamicConnectionLine', () => {
  it('renders default link with shared default geometry and material', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['a', new THREE.Vector3(0, 0, 0)],
      ['b', new THREE.Vector3(0, 5, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='a'
        targetId='b'
        positions={positions}
        isFrozen={() => false}
        diffState='default'
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(defaultCylinderGeometry);
    expect(mesh.material).toBe(defaultLinkMaterial);

    await renderer.unmount();
  });

  it('renders added link with emerald material and highlighted geometry', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['parent', new THREE.Vector3(1, 0, 0)],
      ['new-node', new THREE.Vector3(4, 0, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='parent'
        targetId='new-node'
        positions={positions}
        isFrozen={() => false}
        diffState='added'
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(highlightedCylinderGeometry);
    expect(mesh.material).toBe(addedLinkMaterial);

    await renderer.unmount();
  });

  it('renders modified link with amber material and highlighted geometry', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['parent', new THREE.Vector3(0, 0, 0)],
      ['mod-node', new THREE.Vector3(0, 2, 2)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='parent'
        targetId='mod-node'
        positions={positions}
        isFrozen={() => false}
        diffState='modified'
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(highlightedCylinderGeometry);
    expect(mesh.material).toBe(modifiedLinkMaterial);

    await renderer.unmount();
  });

  it('renders spotlight link with cyan material and highlighted geometry', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['focused', new THREE.Vector3(0, 0, 0)],
      ['neighbor', new THREE.Vector3(3, 1, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='focused'
        targetId='neighbor'
        positions={positions}
        isFrozen={() => false}
        diffState='spotlight'
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(highlightedCylinderGeometry);
    expect(mesh.material).toBe(spotlightLinkMaterial);

    await renderer.unmount();
  });

  it('renders dimmed link with subtle dimmed material and default geometry', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['other1', new THREE.Vector3(5, 5, 0)],
      ['other2', new THREE.Vector3(5, 8, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='other1'
        targetId='other2'
        positions={positions}
        isFrozen={() => false}
        diffState='dimmed'
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(defaultCylinderGeometry);
    expect(mesh.material).toBe(dimmedLinkMaterial);

    await renderer.unmount();
  });

  it('doubles width scale for parent link while keeping default material', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['parent', new THREE.Vector3(0, 0, 0)],
      ['child', new THREE.Vector3(0, 5, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <DynamicConnectionLine
        sourceId='parent'
        targetId='child'
        positions={positions}
        isFrozen={() => false}
        diffState='default'
        widthMultiplier={2}
        lineWidth={0.025}
      />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.material).toBe(defaultLinkMaterial);
    expect(mesh.scale.x).toBe(2);
    expect(mesh.scale.z).toBe(2);

    await renderer.unmount();
  });
});
