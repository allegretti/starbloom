import ReactThreeTestRenderer from '@react-three/test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import Orbitals from './Orbitals';

const { settingsState } = vi.hoisted(() => ({ settingsState: { rotateOrbitals: true } }));

vi.mock('@/context/SettingsContext', () => ({
  useSettings: () => ({ settings: settingsState }),
}));

const material = new THREE.MeshStandardMaterial();

function ringMeshes(renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) {
  return renderer.scene.instance.children.map((group) => group.children[0] as THREE.Mesh);
}

describe('Orbitals', () => {
  beforeEach(() => {
    settingsState.rotateOrbitals = true;
  });

  it('renders three torus rings with the provided material and fixed tilts', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Orbitals material={material} primaryColor='#fff' />);
    const groups = renderer.scene.instance.children;

    expect(groups).toHaveLength(3);
    for (const mesh of ringMeshes(renderer)) {
      const geometry = mesh.geometry as THREE.TorusGeometry;
      expect(geometry.type).toBe('TorusGeometry');
      expect(geometry.parameters.radius).toBe(3);
      expect(geometry.parameters.tube).toBe(0.15);
      expect(mesh.material).toBe(material);
      expect(mesh.scale.x).toBe(1);
      expect(mesh.scale.y).toBe(0.4);
    }

    expect(groups[0]?.rotation.z).toBeCloseTo(Math.PI / 2);
    expect(groups[1]?.rotation.x).toBeCloseTo(Math.PI / 4);
    expect(groups[1]?.rotation.y).toBeCloseTo(Math.PI / 8);
    expect(groups[2]?.rotation.y).toBeCloseTo(Math.PI / 4);
    expect(groups[2]?.rotation.z).toBeCloseTo(-Math.PI / 8);

    await renderer.unmount();
  });

  it('spins the rings at the idle speed', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Orbitals material={material} primaryColor='#fff' />);
    await renderer.advanceFrames(1, 0.1);

    for (const mesh of ringMeshes(renderer)) {
      expect(mesh.rotation.z).toBeCloseTo(0.03);
    }

    await renderer.unmount();
  });

  it('speeds up on hover and for modified nodes', async () => {
    const hovered = await ReactThreeTestRenderer.create(<Orbitals material={material} primaryColor='#fff' hovered />);
    await hovered.advanceFrames(1, 0.1);
    expect(ringMeshes(hovered)[0]?.rotation.z).toBeCloseTo(0.1);

    const modified = await ReactThreeTestRenderer.create(
      <Orbitals material={material} primaryColor='#fff' diffState='modified' />,
    );
    await modified.advanceFrames(1, 0.1);
    expect(ringMeshes(modified)[0]?.rotation.z).toBeCloseTo(0.1);

    await hovered.unmount();
    await modified.unmount();
  });

  it('keeps the rings still when rotation is disabled', async () => {
    settingsState.rotateOrbitals = false;
    const renderer = await ReactThreeTestRenderer.create(<Orbitals material={material} primaryColor='#fff' />);
    await renderer.advanceFrames(1, 0.1);

    for (const mesh of ringMeshes(renderer)) {
      expect(mesh.rotation.z).toBe(0);
    }

    await renderer.unmount();
  });
});
