import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { MinimalNodeIcon, sharedTetrahedronGeometry, sharedCubeGeometry } from './MinimalNodeIcon';
import { ColorTheme } from '../types';

describe('MinimalNodeIcon (Ultra-lite 3D node shapes)', () => {
  const dummyTheme: ColorTheme = {
    primary: '#38bdf8',
    textBackground: '#0284c7',
  };

  it('provides singleton tetrahedron and cube geometries for zero-allocation rendering', () => {
    expect(sharedTetrahedronGeometry).toBeInstanceOf(THREE.TetrahedronGeometry);
    // A tetrahedron has exactly 4 triangular faces
    expect(sharedTetrahedronGeometry.parameters.detail).toBe(0);
    expect(sharedCubeGeometry).toBeInstanceOf(THREE.BoxGeometry);
  });

  it('renders tetrahedron geometry when iconStyle is tetrahedron', async () => {
    const onClick = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <MinimalNodeIcon theme={dummyTheme} iconStyle='tetrahedron' scale={1.5} onClick={onClick} />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(sharedTetrahedronGeometry);
    expect(mesh.scale.x).toBe(1.5);

    await renderer.unmount();
  });

  it('renders cube geometry when iconStyle is cube', async () => {
    const onClick = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <MinimalNodeIcon theme={dummyTheme} iconStyle='cube' scale={2.0} onClick={onClick} />,
    );

    await renderer.advanceFrames(2, 0.016);

    const mesh = renderer.scene.children[0]?.instance as THREE.Mesh;
    expect(mesh).toBeDefined();
    expect(mesh.geometry).toBe(sharedCubeGeometry);
    expect(mesh.scale.x).toBe(2.0);

    await renderer.unmount();
  });
});
