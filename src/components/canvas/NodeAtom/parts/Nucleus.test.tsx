import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import Nucleus from './Nucleus';

const material = new THREE.MeshStandardMaterial();

function nucleusMesh(renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) {
  return renderer.scene.instance.children[0] as THREE.Mesh;
}

describe('Nucleus', () => {
  it('renders the sphere geometry with the provided material', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Nucleus material={material} primaryColor='#fff' />);
    const mesh = nucleusMesh(renderer);
    const geometry = mesh.geometry as THREE.SphereGeometry;

    expect(mesh.type).toBe('Mesh');
    expect(geometry.type).toBe('SphereGeometry');
    expect(geometry.parameters.radius).toBe(0.55);
    expect(geometry.parameters.widthSegments).toBe(16);
    expect(geometry.parameters.heightSegments).toBe(16);
    expect(mesh.material).toBe(material);

    await renderer.unmount();
  });

  it('mounts in the hovered state without changing its geometry', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Nucleus material={material} primaryColor='#22d3ee' hovered />,
    );
    const mesh = nucleusMesh(renderer);
    const geometry = mesh.geometry as THREE.SphereGeometry;

    expect(mesh.type).toBe('Mesh');
    expect(geometry.type).toBe('SphereGeometry');
    expect(geometry.parameters.radius).toBe(0.55);
    expect(mesh.material).toBe(material);

    await renderer.unmount();
  });
});
