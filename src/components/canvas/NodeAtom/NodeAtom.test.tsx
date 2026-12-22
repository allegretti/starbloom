import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef, useState } from 'react';
import NodeAtom from './NodeAtom';
import type { IconComponentProps } from './types';

vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} name='text-mesh' userData={props} />;
  });
  const Sparkles = (props: { color?: string; [key: string]: unknown }) => <group name='sparkles' userData={props} />;
  return { ...actual, Text, Sparkles };
});

const Icon = (_props: IconComponentProps) => <group name='main-icon' />;
const BadgeIcon = (_props: IconComponentProps) => <group name='badge-icon' />;

const all = (root: THREE.Object3D, name: string) => {
  const found: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name === name) found.push(o);
  });
  return found;
};

describe('NodeAtom', () => {
  it('renders 1 icon, 2 badges (one per plate) and only the camera-facing one is visible', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='react' onClickHandler={() => undefined} Icon={Icon} BadgeIcon={BadgeIcon} />,
    );
    await renderer.advanceFrames(3, 0.016);

    const root = renderer.scene.instance;
    expect(all(root, 'main-icon')).toHaveLength(1);

    const badges = all(root, 'badge-icon');
    expect(badges).toHaveLength(2);

    // visible only when it and every ancestor are visible
    const shown = badges.filter((b) => {
      for (let o: THREE.Object3D | null = b; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    expect(shown).toHaveLength(1);
    await renderer.unmount();
  });

  it('applies badgeScale to the badge wrapper', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='x' onClickHandler={() => undefined} Icon={Icon} BadgeIcon={BadgeIcon} badgeScale={0.3} />,
    );
    const badge = all(renderer.scene.instance, 'badge-icon')[0] as THREE.Object3D;
    expect((badge.parent as THREE.Object3D).scale.x).toBeCloseTo(0.3);
    await renderer.unmount();
  });

  it('renders no badge without BadgeIcon', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='x' onClickHandler={() => undefined} Icon={Icon} />,
    );
    expect(all(renderer.scene.instance, 'badge-icon')).toHaveLength(0);
    await renderer.unmount();
  });

  it('does not mount its own icon when the tree already drew it instanced', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='x' onClickHandler={() => undefined} Icon={Icon} instancedIcon />,
    );
    await renderer.advanceFrames(1, 0.016);
    expect(all(renderer.scene.instance, 'main-icon')).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders emerald sparkles on diff added burst and clears them via frame delta', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='new-pkg' onClickHandler={() => undefined} Icon={Icon} diffState='added' />,
    );
    await renderer.advanceFrames(1, 0.016);
    const sparkles = all(renderer.scene.instance, 'sparkles');
    expect(sparkles.length).toBeGreaterThanOrEqual(1);
    expect(sparkles[0]?.userData['color']).toBe('#34d399');

    // Still active before BURST_MS (800ms)
    await ReactThreeTestRenderer.act(async () => {
      await renderer.advanceFrames(5, 0.1);
    });
    expect(all(renderer.scene.instance, 'sparkles').length).toBeGreaterThanOrEqual(1);

    // Cleared deterministically once accumulated frame delta exceeds BURST_MS
    await ReactThreeTestRenderer.act(async () => {
      await renderer.advanceFrames(10, 0.1);
    });
    expect(all(renderer.scene.instance, 'sparkles')).toHaveLength(0);
    await renderer.unmount();
  });

  it('applies ghost wireframe styling when diffState is removed', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='old-pkg' onClickHandler={() => undefined} Icon={Icon} diffState='removed' />,
    );
    await renderer.advanceFrames(2, 0.016);
    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material) meshes.push(o as THREE.Mesh);
    });
    const wireframeMesh = meshes.find((m) => (m.material as THREE.MeshStandardMaterial).wireframe);
    expect(wireframeMesh).toBeDefined();
    await renderer.unmount();
  });

  it('renders amber label and modified ~ badge when diffState is modified', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='mod-pkg' onClickHandler={() => undefined} Icon={Icon} diffState='modified' />,
    );
    await renderer.advanceFrames(2, 0.016);
    const textMeshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((o) => {
      if (o.name === 'text-mesh') textMeshes.push(o as THREE.Mesh);
    });
    const labelMesh = textMeshes.find((m) => m.userData['color'] === '#fcd34d');
    expect(labelMesh).toBeDefined();

    const badgeMesh = textMeshes.find((m) => m.userData['children'] === '~');
    expect(badgeMesh).toBeDefined();
    expect(badgeMesh?.userData['color']).toBe('#fbbf24');
    await renderer.unmount();
  });

  it('keeps its requested scale when re-rendered after a finished entrance', async () => {
    let setScaleExternal: (value: number) => void = () => undefined;

    function Harness() {
      const [currentScale, setCurrentScale] = useState(1);
      setScaleExternal = setCurrentScale;
      // `entering` stays true here: the Tree keeps it set while progressive
      // reveal is still running, so unrelated re-renders must not collapse it.
      return <NodeAtom label='scaled-pkg' onClickHandler={() => undefined} Icon={Icon} entering scale={currentScale} />;
    }

    const renderer = await ReactThreeTestRenderer.create(<Harness />);
    await renderer.advanceFrames(30, 0.05);

    const atomGroup = all(renderer.scene.instance, 'hitbox')[0]?.parent as THREE.Object3D;
    expect(atomGroup).toBeDefined();
    expect(atomGroup.scale.x).toBeCloseTo(1, 2);

    await ReactThreeTestRenderer.act(async () => setScaleExternal(2));
    await renderer.advanceFrames(1, 0.016);

    expect(atomGroup.scale.x).toBeCloseTo(2, 2);
    await renderer.unmount();
  });

  it('renders cyan sparkles when selected is true', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='selected-pkg' onClickHandler={() => undefined} Icon={Icon} selected />,
    );
    await renderer.advanceFrames(1, 0.016);
    const sparkles = all(renderer.scene.instance, 'sparkles');
    expect(sparkles.length).toBeGreaterThanOrEqual(1);
    expect(sparkles[0]?.userData['color']).toBe('#38bdf8');
    await renderer.unmount();
  });

  it('passes selected prop to Icon component', async () => {
    let passedSelected = false;
    const TrackingIcon = (props: IconComponentProps) => {
      passedSelected = !!props.selected;
      return <group name='tracking-icon' />;
    };
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='icon-pkg' onClickHandler={() => undefined} Icon={TrackingIcon} selected />,
    );
    expect(passedSelected).toBe(true);
    await renderer.unmount();
  });

  it('renders transparent hitbox for raycasting', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='pkg' onClickHandler={() => undefined} Icon={Icon} selected={false} />,
    );
    await renderer.advanceFrames(1, 0.016);

    const hitboxes = all(renderer.scene.instance, 'hitbox') as THREE.Mesh[];
    expect(hitboxes.length).toBe(1);
    const hitbox = hitboxes[0]!;
    const mat = hitbox.material as THREE.MeshBasicMaterial;

    // Invisible transparent hitbox (opacity 0) for clean visuals while preserving raycasting
    expect(mat.opacity).toBe(0);
    expect(mat.transparent).toBe(true);

    await renderer.unmount();
  });

  it('renders ultra-light MinimalNodeIcon with tetrahedron geometry when iconStyle is tetrahedron', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <NodeAtom label='lightweight-pkg' onClickHandler={() => undefined} iconStyle='tetrahedron' />,
    );
    await renderer.advanceFrames(2, 0.016);

    const meshes: any[] = [];
    renderer.scene.instance.traverse((obj: any) => {
      if (obj.isMesh) meshes.push(obj);
    });
    const tetrahedronMesh = meshes.find((m) => m.geometry?.type === 'TetrahedronGeometry');
    expect(tetrahedronMesh).toBeDefined();

    await renderer.unmount();
  });
});
