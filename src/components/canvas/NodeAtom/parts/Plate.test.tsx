import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Plate from './Plate';

// troika text needs fonts/workers: a plain mesh is enough for these tests.
vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh>(function Text(_props, ref) {
    return <mesh ref={ref} />;
  });
  return { ...actual, Text };
});

const material = new THREE.MeshStandardMaterial();
const badge = <group name='badge-content' />;

const badgeGroup = (renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) =>
  renderer.scene.instance.getObjectByName('badge-content')?.parent as THREE.Object3D;

describe('Plate badge', () => {
  it('is not rendered without a badge', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Plate material={material} label='react' />);
    expect(renderer.scene.instance.getObjectByName('badge-content')).toBeUndefined();
    await renderer.unmount();
  });

  it('is hidden before the first frame and shown while the plate is opaque', async () => {
    const opacityRef = { current: 1 };
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='react' opacityRef={opacityRef} badge={badge} />,
    );
    expect(badgeGroup(renderer).visible).toBe(false);

    await renderer.advanceFrames(1, 0.016);
    expect(badgeGroup(renderer).visible).toBe(true);
    await renderer.unmount();
  });

  it('is hidden while the plate is faded out and follows opacity changes', async () => {
    const opacityRef = { current: 0 };
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='react' opacityRef={opacityRef} badge={badge} />,
    );
    await renderer.advanceFrames(1, 0.016);
    expect(badgeGroup(renderer).visible).toBe(false);

    opacityRef.current = 1;
    await renderer.advanceFrames(1, 0.016);
    expect(badgeGroup(renderer).visible).toBe(true);

    opacityRef.current = 0.2;
    await renderer.advanceFrames(1, 0.016);
    expect(badgeGroup(renderer).visible).toBe(false);
    await renderer.unmount();
  });

  it('sits at the top-right corner of the label', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Plate material={material} label='abcd' badge={badge} />);
    const { x, y } = badgeGroup(renderer).position;
    expect(x).toBeCloseTo((0.5 * 4 + 0.5) / 2);
    expect(y).toBeCloseTo(1.25 / 2);
    await renderer.unmount();
  });

  it('also hides when the diff fade is zero', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='x' opacityRef={{ current: 1 }} fadeRef={{ current: 0 }} badge={badge} />,
    );
    await renderer.advanceFrames(1, 0.016);
    expect(badgeGroup(renderer).visible).toBe(false);
    await renderer.unmount();
  });
});
