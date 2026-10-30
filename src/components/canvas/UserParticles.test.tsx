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

  it('emits green, yellow, and red laser beams simultaneously for added, modified, and removed targetActions', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('src/newFile.ts', new THREE.Vector3(4, 1, 0));
    positions.set('src/editedFile.ts', new THREE.Vector3(0, 2, 4));
    positions.set('src/deletedFile.ts', new THREE.Vector3(-4, 1, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'allegretti', email: 'dan.allegretti@gmail.com' }}
        targetActions={[
          { id: 'src/newFile.ts', type: 'added' },
          { id: 'src/editedFile.ts', type: 'modified' },
          { id: 'src/deletedFile.ts', type: 'removed' },
        ]}
        positions={positions}
      />,
    );

    await renderer.advanceFrames(4, 0.016);

    const addedBeam = renderer.scene.findByProps({ name: 'laser-added' });
    const modifiedBeam = renderer.scene.findByProps({ name: 'laser-modified' });
    const removedBeam = renderer.scene.findByProps({ name: 'laser-removed' });

    expect(addedBeam).toBeDefined();
    expect(modifiedBeam).toBeDefined();
    expect(removedBeam).toBeDefined();

    const addedMat = (addedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const modifiedMat = (modifiedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const removedMat = (removedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;

    expect('#' + addedMat.color.getHexString()).toBe('#10b981');
    expect('#' + modifiedMat.color.getHexString()).toBe('#f59e0b');
    expect('#' + removedMat.color.getHexString()).toBe('#ef4444');

    await renderer.unmount();
  });

  it('accepts playback speed multiplier for dynamic beam timing', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('test.ts', new THREE.Vector3(2, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Speed Tester' }}
        targetNodeIds={['test.ts']}
        positions={positions}
        speed={10}
      />,
    );

    await renderer.advanceFrames(2, 0.005);
    const beam = renderer.scene.findByProps({ name: 'laser-modified' });
    expect(beam).toBeDefined();

    await renderer.unmount();
  });
});
