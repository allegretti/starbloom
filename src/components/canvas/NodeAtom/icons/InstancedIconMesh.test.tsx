import ReactThreeTestRenderer from '@react-three/test-renderer';
import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InstancedIconMesh } from './InstancedIconMesh';
import { setIconRotation } from './iconRotation';
import { geometryCache } from './SvgIcon';
import type { SvgIconMeta } from './iconMeta';

const meta: SvgIconMeta = { svgPath: '/logos/instancing-test.svg', variant: 'sandwichSquare', shapeGap: 0 };
const cacheKey = `${meta.svgPath}|${meta.shapeGap}`;

function instancedMeshes(root: THREE.Object3D): THREE.InstancedMesh[] {
  const found: THREE.InstancedMesh[] = [];
  root.traverse((object) => {
    if ((object as THREE.InstancedMesh).isInstancedMesh) found.push(object as THREE.InstancedMesh);
  });
  return found;
}

function positionsFor(ids: string[]) {
  const positions = new Map<string, THREE.Vector3>();
  ids.forEach((id, index) => positions.set(id, new THREE.Vector3(index * 4, index * 2, 0)));
  return positions;
}

describe('InstancedIconMesh', () => {
  beforeEach(() => {
    geometryCache.set(cacheKey, [{ geometry: new THREE.BoxGeometry(1, 1, 1), colorHex: null, zOffset: 0 }]);
  });

  it('draws one InstancedMesh per sandwich part and copies node transforms', async () => {
    const ids = ['a', 'b', 'c'];
    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={ids}
        positions={positionsFor(ids)}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate={false}
      />,
    );
    await renderer.advanceFrames(2, 0.016);

    const meshes = instancedMeshes(renderer.scene.instance);
    expect(meshes).toHaveLength(3);
    expect(meshes.every((mesh) => mesh.count === ids.length)).toBe(true);

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    meshes[0]!.getMatrixAt(1, matrix);
    position.setFromMatrixPosition(matrix);
    expect(position.x).toBeCloseTo(4);
    expect(position.y).toBeCloseTo(2);

    await renderer.unmount();
  });

  it('renders a single face at LOD 1 and the two-part impostor at LOD 2', async () => {
    const ids = ['a', 'b'];
    const common = {
      meta,
      ids,
      positions: positionsFor(ids),
      scales: new Map<string, number>(),
      color: '#3178c6',
      iconStyle: 'sandwich' as const,
      highQuality: true,
    };

    const lod1 = await ReactThreeTestRenderer.create(<InstancedIconMesh {...common} lodLevel={1} />);
    await lod1.advanceFrames(1, 0.016);
    expect(instancedMeshes(lod1.scene.instance)).toHaveLength(1);
    await lod1.unmount();

    const lod2 = await ReactThreeTestRenderer.create(<InstancedIconMesh {...common} lodLevel={2} />);
    await lod2.advanceFrames(1, 0.016);
    expect(instancedMeshes(lod2.scene.instance)).toHaveLength(2);
    await lod2.unmount();
  });

  it('applies the hover scale to the hovered instance only', async () => {
    const ids = ['hovered', 'idle'];
    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={ids}
        positions={positionsFor(ids)}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate={false}
        hoveredId='hovered'
      />,
    );
    // Enough frames for the hover lerp to settle.
    await renderer.advanceFrames(60, 0.016);

    const mesh = instancedMeshes(renderer.scene.instance)[0]!;
    const matrix = new THREE.Matrix4();
    const hoveredScale = new THREE.Vector3();
    const idleScale = new THREE.Vector3();

    mesh.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), hoveredScale);
    mesh.getMatrixAt(1, matrix);
    matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), idleScale);

    expect(hoveredScale.x).toBeGreaterThan(idleScale.x);
    expect(hoveredScale.x).toBeCloseTo(1.12, 1);
    expect(idleScale.x).toBeCloseTo(1, 1);

    await renderer.unmount();
  });

  it('resumes the rotation written by the per-node icon instead of snapping to zero', async () => {
    const ids = ['resumed', 'fresh'];
    setIconRotation('resumed', 0.5, 1.25);

    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={ids}
        positions={positionsFor(ids)}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate={false}
      />,
    );
    await renderer.advanceFrames(1, 0.016);

    const mesh = instancedMeshes(renderer.scene.instance)[0]!;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();

    mesh.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), quaternion, new THREE.Vector3());
    euler.setFromQuaternion(quaternion, 'XYZ');
    expect(euler.x).toBeCloseTo(0.5, 3);
    expect(euler.y).toBeCloseTo(1.25, 3);

    mesh.getMatrixAt(1, matrix);
    matrix.decompose(new THREE.Vector3(), quaternion, new THREE.Vector3());
    euler.setFromQuaternion(quaternion, 'XYZ');
    expect(euler.x).toBeCloseTo(0, 3);
    expect(euler.y).toBeCloseTo(0, 3);

    await renderer.unmount();
  });

  it('freezes rotation at LOD 1, mirroring SvgIcon', async () => {
    const ids = ['lod-frozen'];
    setIconRotation('lod-frozen', 0.4, 0.8);

    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={ids}
        positions={positionsFor(ids)}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate
        lodLevel={1}
      />,
    );
    await renderer.advanceFrames(30, 0.016);

    const mesh = instancedMeshes(renderer.scene.instance)[0]!;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    mesh.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), quaternion, new THREE.Vector3());
    euler.setFromQuaternion(quaternion, 'XYZ');

    expect(euler.x).toBeCloseTo(0.4, 3);
    expect(euler.y).toBeCloseTo(0.8, 3);

    await renderer.unmount();
  });

  it('hides instances culled by the tree, keeping the selected node visible', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['near', new THREE.Vector3(0, 0, 0)],
      ['far', new THREE.Vector3(100, 0, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={['near', 'far']}
        positions={positions}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate={false}
        occlusion={{ enabled: true, distance: 10, scale: 1, y: 0 }}
      />,
    );
    // The test renderer uses the default perspective camera at z = 5.
    await renderer.advanceFrames(1, 0.016);

    const mesh = instancedMeshes(renderer.scene.instance)[0]!;
    const matrix = new THREE.Matrix4();
    const nearScale = new THREE.Vector3();
    const farScale = new THREE.Vector3();
    mesh.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), nearScale);
    mesh.getMatrixAt(1, matrix);
    matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), farScale);

    expect(nearScale.x).toBeCloseTo(1, 3);
    expect(farScale.x).toBeCloseTo(0, 3);

    await renderer.unmount();
  });

  it('reproduces the face-parent yaw of PhysicsNode', async () => {
    const positions = new Map<string, THREE.Vector3>([
      ['parent', new THREE.Vector3(0, 0, 0)],
      ['child', new THREE.Vector3(4, 0, 0)],
    ]);
    const parents = new Map<string, string>([['child', 'parent']]);

    const renderer = await ReactThreeTestRenderer.create(
      <InstancedIconMesh
        meta={meta}
        ids={['child']}
        positions={positions}
        scales={new Map()}
        color='#3178c6'
        iconStyle='sandwich'
        highQuality
        rotate={false}
        parents={parents}
      />,
    );
    await renderer.advanceFrames(1, 0.016);

    const mesh = instancedMeshes(renderer.scene.instance)[0]!;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    mesh.getMatrixAt(0, matrix);
    matrix.decompose(new THREE.Vector3(), quaternion, new THREE.Vector3());
    euler.setFromQuaternion(quaternion, 'XYZ');

    // atan2(dx, dz) = atan2(4, 0) = PI / 2
    expect(euler.y).toBeCloseTo(Math.PI / 2, 3);

    await renderer.unmount();
  });
});
