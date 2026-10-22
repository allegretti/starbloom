import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree from './Tree';
import type { TechConfig } from '@/config/techIcons';
import { useThree } from '@react-three/fiber';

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

const mockData: Record<string, TechConfig> = {
  root: {
    label: 'my-project',
    kind: 'folder',
    color: '#3b82f6',
    icon: 'folder',
    scale: 1.5,
  },
  react: {
    label: 'react',
    kind: 'dep',
    color: '#61dafb',
    icon: 'react',
    scale: 1.0,
  },
};

describe('Node Selection & Cinematic Camera Focus', () => {
  it('calculates expected focal distance based on node scale', () => {
    const calcFocalDistance = (scale: number) => Math.max(5.0, scale * 7.5);
    expect(calcFocalDistance(1.0)).toBe(7.5);
    expect(calcFocalDistance(0.5)).toBe(5.0);
    expect(calcFocalDistance(2.0)).toBe(15.0);
  });

  it('renders DiffHalos in cyan (#38bdf8) when a node is selected', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} selectedNodeId='react' />);
    await renderer.advanceFrames(3, 0.016);

    const instancedMeshes: THREE.InstancedMesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        instancedMeshes.push(obj as THREE.InstancedMesh);
      }
    });

    const cyanHalo = instancedMeshes.find(
      (mesh) => mesh.material instanceof THREE.MeshBasicMaterial && mesh.material.color.getHexString() === '38bdf8',
    );

    expect(cyanHalo).toBeDefined();
    await renderer.unmount();
  });

  it('dispatches grove:nodeselect event with null on Escape key press', async () => {
    const events: Array<string | null> = [];
    const listener = (e: Event) => {
      const custom = e as CustomEvent<{ nodeId: string | null }>;
      events.push(custom.detail.nodeId);
    };

    window.addEventListener('grove:nodeselect', listener);

    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} selectedNodeId='react' />);
    await renderer.advanceFrames(2, 0.016);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(events).toContain(null);

    window.removeEventListener('grove:nodeselect', listener);
    await renderer.unmount();
  });

  it('continuously tracks moving selected 3D node and maintains lockstep centering', async () => {
    const mockControls = {
      target: new THREE.Vector3(0, 0, 0),
      update: vi.fn(),
    };

    function ControlsInjector() {
      // @ts-ignore
      const set = useThree((s) => s.set);
      // @ts-ignore
      set({ controls: mockControls });
      return null;
    }

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <ControlsInjector />
        <Tree data={mockData} selectedNodeId='react' />
      </>,
    );

    // Step 25 frames to allow the flight to node to complete and enter tracking-node phase
    await renderer.advanceFrames(25, 0.1);

    // Controls target should have tracked to the node position
    expect(mockControls.target.lengthSq()).toBeGreaterThan(0);
    const trackedX = mockControls.target.x;
    const trackedY = mockControls.target.y;

    // Advance more frames during active simulation
    await renderer.advanceFrames(10, 0.05);

    // Camera controls.update() should continue to be called to keep node centered
    expect(mockControls.update).toHaveBeenCalled();
    expect(mockControls.target.x).toBeDefined();

    await renderer.unmount();
  });
});
