import ReactThreeTestRenderer from '@react-three/test-renderer';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ReferenceGrid } from './ReferenceGrid';

describe('ReferenceGrid', () => {
  it('renders nothing when mode is off', async () => {
    const renderer = await ReactThreeTestRenderer.create(<ReferenceGrid mode='off' surfaceMode='dark' />);
    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders only the floor grid plane in floor mode', async () => {
    const renderer = await ReactThreeTestRenderer.create(<ReferenceGrid mode='floor' surfaceMode='dark' />);
    const meshes = renderer.scene.findAllByType('Mesh');
    expect(meshes).toHaveLength(1);
    expect((meshes[0]!.instance as THREE.Mesh).name).toBe('reference-grid-floor');
    await renderer.unmount();
  });

  it('renders floor plus four surrounding walls in room mode and adapts uniforms for light/dark surfaces', async () => {
    const renderer = await ReactThreeTestRenderer.create(<ReferenceGrid mode='room' surfaceMode='dark' />);
    const meshes = renderer.scene.findAllByType('Mesh');
    expect(meshes).toHaveLength(5);

    const floorMesh = meshes[0]!.instance as THREE.Mesh;
    const mat = floorMesh.material as THREE.ShaderMaterial;
    expect(mat.uniforms['uOpacity']?.value).toBeCloseTo(0.58);
    expect((mat.uniforms['uCellColor']?.value as THREE.Color).getHexString()).toBe('94a3b8');
    expect((mat.uniforms['uSectionColor']?.value as THREE.Color).getHexString()).toBe('cbd5e1');

    await renderer.update(<ReferenceGrid mode='room' surfaceMode='light' />);
    expect(mat.uniforms['uOpacity']?.value).toBeCloseTo(0.58);
    expect((mat.uniforms['uCellColor']?.value as THREE.Color).getHexString()).toBe('94a3b8');
    expect((mat.uniforms['uSectionColor']?.value as THREE.Color).getHexString()).toBe('475569');

    await renderer.update(<ReferenceGrid mode='room' surfaceMode='dark' color='#38bdf8' />);
    expect(mat.uniforms['uOpacity']?.value).toBeCloseTo(0.65);
    expect((mat.uniforms['uCellColor']?.value as THREE.Color).getHexString()).toBe('38bdf8');
    expect((mat.uniforms['uSectionColor']?.value as THREE.Color).getHexString()).toBe('38bdf8');

    await renderer.unmount();
  });
});
