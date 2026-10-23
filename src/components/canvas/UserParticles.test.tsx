import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import { UserParticles } from './UserParticles';

vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} name='text-mesh' userData={props} />;
  });
  const Billboard = ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <group name='billboard' userData={props}>
      {children}
    </group>
  );
  return { ...actual, Text, Billboard };
});

describe('UserParticles', () => {
  it('renders nothing when no author is supplied', async () => {
    const renderer = await ReactThreeTestRenderer.create(<UserParticles author={null} />);
    await renderer.advanceFrames(2, 0.016);

    const group = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    expect(group).toBeDefined();
    expect(group?.children.length).toBe(0);

    await renderer.unmount();
  });

  it('renders author entity with core, ring, and initials when author is passed', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Daniel Allegretti', email: 'daniel@example.com' }} />,
    );
    await renderer.advanceFrames(3, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    expect(meshes.length).toBeGreaterThanOrEqual(2); // Sphere + ring + text mesh

    await renderer.unmount();
  });

  it('renders laser beam towards target node positions during commit activity', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('package.json', new THREE.Vector3(5, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Linus Torvalds' }} targetNodeIds={['package.json']} positions={positions} />,
    );

    // Advance 5 frames to simulate swooping and beam emission
    await renderer.advanceFrames(5, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    // Beam geometry is a cylinder
    const cylinderMesh = meshes.find((m) => m.geometry && m.geometry.type === 'CylinderGeometry');
    expect(cylinderMesh).toBeDefined();

    await renderer.unmount();
  });

  it('preserves multiple authors across consecutive commits', async () => {
    const renderer = await ReactThreeTestRenderer.create(<UserParticles author={{ name: 'Author One' }} />);
    await renderer.advanceFrames(2, 0.016);

    await renderer.update(<UserParticles author={{ name: 'Author Two' }} />);
    await renderer.advanceFrames(2, 0.016);

    const group = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    expect(group).toBeDefined();
    // Both authors should be maintained in orbit
    expect(group?.children.length).toBe(2);

    await renderer.unmount();
  });
});
