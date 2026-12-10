import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Tree, { calculateFocusDistance } from './Tree';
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

vi.mock('@/context/SettingsContext', async () => {
  const actual = await vi.importActual<typeof import('@/context/SettingsContext')>('@/context/SettingsContext');
  return {
    ...actual,
    useSettings: () => ({
      settings: { ...actual.DEFAULT_SETTINGS, assemblyDelay: 0, fastPhysics: false },
      updateSetting: () => {},
      updateMultiple: () => {},
      applyPreset: () => {},
      resetDefaults: () => {},
      exportJson: () => '{}',
      importJson: () => true,
    }),
  };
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
  it('calculates expected focal distance based on proportional node scale and file weights', () => {
    expect(calculateFocusDistance(1.0)).toBe(9.5);
    expect(calculateFocusDistance(0.5)).toBe(6.5);
    expect(calculateFocusDistance(2.0)).toBe(19.0);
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

  it('does not select child or parent nodes with halos and only targets selected node', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} selectedNodeId='react' />);
    await renderer.advanceFrames(3, 0.016);

    const instancedMeshes: THREE.InstancedMesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        instancedMeshes.push(obj as THREE.InstancedMesh);
      }
    });

    const cyanHalos = instancedMeshes.filter(
      (mesh) => mesh.material instanceof THREE.MeshBasicMaterial && mesh.material.color.getHexString() === '38bdf8',
    );

    expect(cyanHalos.length).toBeGreaterThan(0);
    for (const halo of cyanHalos) {
      expect(halo.count).toBe(1);
    }

    await renderer.unmount();
  });

  it('dispatches starbloom:nodeselect when receiving starbloom:selectnode event', async () => {
    const events: Array<string | null> = [];
    const listener = (e: Event) => {
      const custom = e as CustomEvent<{ nodeId: string | null }>;
      events.push(custom.detail.nodeId);
    };
    window.addEventListener('starbloom:nodeselect', listener);

    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} />);
    await renderer.advanceFrames(2, 0.016);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(
        new CustomEvent('starbloom:selectnode', {
          detail: { nodeId: 'react' },
        }),
      );
    });

    expect(events).toContain('react');

    window.removeEventListener('starbloom:nodeselect', listener);
    await renderer.unmount();
  });

  it('dispatches starbloom:nodeselect event with null on Escape key press', async () => {
    const events: Array<string | null> = [];
    const listener = (e: Event) => {
      const custom = e as CustomEvent<{ nodeId: string | null }>;
      events.push(custom.detail.nodeId);
    };

    window.addEventListener('starbloom:nodeselect', listener);

    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} selectedNodeId='react' />);
    await renderer.advanceFrames(2, 0.016);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(events).toContain(null);

    window.removeEventListener('starbloom:nodeselect', listener);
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
    expect(mockControls.target.x).toBeDefined();
    expect(mockControls.target.y).toBeDefined();

    // Advance more frames during active simulation
    await renderer.advanceFrames(10, 0.05);

    // Camera controls.update() should continue to be called to keep node centered
    expect(mockControls.update).toHaveBeenCalled();

    await renderer.unmount();
  });

  it('does not deselect a 3D node when the pointer is dragged or camera rotates', async () => {
    const events: Array<string | null> = [];
    const listener = (e: Event) => {
      const custom = e as CustomEvent<{ nodeId: string | null }>;
      events.push(custom.detail.nodeId);
    };
    window.addEventListener('starbloom:nodeselect', listener);

    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} selectedNodeId='react' />);
    await renderer.advanceFrames(5, 0.016);

    // Find the React node mesh
    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    // Simulate pointerdown at (100, 100)
    window.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100, clientY: 100 }));

    // Simulate click with delta = 50 (drag / orbit gesture)
    // ThreeEvent passes delta > 5 or coordinates (150, 150)
    const mockClickEvent = {
      delta: 50,
      clientX: 150,
      clientY: 150,
      nativeEvent: new MouseEvent('click', { clientX: 150, clientY: 150 }),
    };

    // Find clickable hitbox or element and invoke onClick with drag delta
    const atomMesh = meshes.find((m) => m.name === 'hitbox' || !m.visible);
    if (atomMesh && (atomMesh as any).__r3f?.handlers?.onClick) {
      (atomMesh as any).__r3f.handlers.onClick(mockClickEvent);
    }

    // Should NOT have dispatched starbloom:nodeselect with null
    expect(events).not.toContain(null);

    window.removeEventListener('starbloom:nodeselect', listener);
    await renderer.unmount();
  });

  it('selects on first click and deselects on second click without re-triggering onNodeClick', async () => {
    const onNodeClick = vi.fn();
    const onNodeSelect = vi.fn();
    const nodeselectEvents: Array<string | null> = [];
    const listener = (e: Event) => {
      const custom = e as CustomEvent<{ nodeId: string | null }>;
      nodeselectEvents.push(custom.detail.nodeId);
    };
    window.addEventListener('starbloom:nodeselect', listener);

    const renderer = await ReactThreeTestRenderer.create(
      <Tree data={mockData} onNodeClick={onNodeClick} onNodeSelect={onNodeSelect} />,
    );
    await renderer.advanceFrames(3, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    const hitboxes = meshes.filter((m) => (m.name === 'hitbox' || !m.visible) && (m as any).__r3f?.handlers?.onClick);
    expect(hitboxes.length).toBeGreaterThan(0);

    const mockClickEvent = {
      delta: 0,
      clientX: 100,
      clientY: 100,
      nativeEvent: new MouseEvent('click', { clientX: 100, clientY: 100 }),
    };

    // First click -> selects node
    await ReactThreeTestRenderer.act(async () => {
      (hitboxes[0] as any).__r3f.handlers.onClick(mockClickEvent);
    });
    expect(onNodeClick).toHaveBeenCalledTimes(1);
    expect(onNodeSelect).toHaveBeenLastCalledWith(expect.any(String));

    // Second click on the same node -> deselects node
    await ReactThreeTestRenderer.act(async () => {
      (hitboxes[0] as any).__r3f.handlers.onClick(mockClickEvent);
    });
    // onNodeClick should NOT be called again on deselection
    expect(onNodeClick).toHaveBeenCalledTimes(1);
    expect(onNodeSelect).toHaveBeenLastCalledWith(null);
    expect(nodeselectEvents).toContain(null);

    window.removeEventListener('starbloom:nodeselect', listener);
    await renderer.unmount();
  });

  it('directly switches selection when clicking another node while one is already selected', async () => {
    const onNodeSelect = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(<Tree data={mockData} onNodeSelect={onNodeSelect} />);
    await renderer.advanceFrames(3, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    const hitboxes = meshes.filter((m) => m.name === 'hitbox' && (m as any).__r3f?.handlers?.onClick);
    expect(hitboxes.length).toBeGreaterThanOrEqual(2);

    const mockClickEvent = {
      delta: 0,
      clientX: 50,
      clientY: 50,
      nativeEvent: new MouseEvent('click', { clientX: 50, clientY: 50 }),
    };

    // Click first node
    await ReactThreeTestRenderer.act(async () => {
      (hitboxes[0] as any).__r3f.handlers.onClick(mockClickEvent);
    });
    const firstSelected = onNodeSelect.mock.calls[0]?.[0];
    expect(firstSelected).toBeTruthy();

    // Click second node directly while first is selected
    await ReactThreeTestRenderer.act(async () => {
      (hitboxes[1] as any).__r3f.handlers.onClick(mockClickEvent);
    });
    const secondSelected = onNodeSelect.mock.calls[1]?.[0];
    expect(secondSelected).toBeTruthy();
    expect(secondSelected).not.toBe(firstSelected);

    await renderer.unmount();
  });

  it('deselects the selected node when clicking on the void backdrop', async () => {
    const onNodeSelect = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <Tree data={mockData} selectedNodeId='react' onNodeSelect={onNodeSelect} />,
    );
    await renderer.advanceFrames(3, 0.016);

    const backdrop = renderer.scene.instance.getObjectByName('scene-void-backdrop') as THREE.Mesh;
    expect(backdrop).toBeDefined();

    const mockClickEvent = {
      delta: 0,
      clientX: 200,
      clientY: 200,
      stopPropagation: vi.fn(),
      nativeEvent: new MouseEvent('click', { clientX: 200, clientY: 200 }),
    };

    await ReactThreeTestRenderer.act(async () => {
      (backdrop as any).__r3f.handlers.onClick(mockClickEvent);
    });

    expect(onNodeSelect).toHaveBeenCalledWith(null);
    await renderer.unmount();
  });

  it('does not fly camera back to overview or move camera when node is deselected', async () => {
    let capturedCamera: THREE.Camera | null = null;
    function CameraCapture() {
      // @ts-ignore
      const cam = useThree((s) => s.camera);
      capturedCamera = cam;
      return null;
    }

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <CameraCapture />
        <Tree data={mockData} selectedNodeId='react' />
      </>,
    );
    await renderer.advanceFrames(25, 0.05);

    expect(capturedCamera).not.toBeNull();
    const posAtSelection = (capturedCamera as unknown as THREE.Camera).position.clone();

    // Deselect node by setting selectedNodeId to null
    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(
        new CustomEvent('starbloom:selectnode', {
          detail: { nodeId: null },
        }),
      );
    });

    // Advance 30 frames (which previously would trigger flying-to-overview lerp)
    await renderer.advanceFrames(30, 0.05);

    const posAfterDeselect = (capturedCamera as unknown as THREE.Camera).position;
    // Camera position should stay stationary, not fly to overview
    expect(posAfterDeselect.distanceTo(posAtSelection)).toBeLessThan(0.01);

    await renderer.unmount();
  });
});
