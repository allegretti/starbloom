import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef } from 'react';
import Plate, {
  computePerspectiveCompensatedScale,
  DEFAULT_PLATE_CAMERA_OFFSET,
  plateWidth,
  PLATE_BOX_RENDER_ORDER,
  PLATE_TEXT_RENDER_ORDER,
  PLATE_BADGE_RENDER_ORDER,
} from './Plate';

// troika text needs fonts/workers: a plain mesh is enough for these tests.
vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} {...props} />;
  });
  return { ...actual, Text };
});

const material = new THREE.MeshStandardMaterial();
const badge = <group name='badge-content' />;

const badgeGroup = (renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) =>
  renderer.scene.instance.getObjectByName('badge-content')?.parent as THREE.Object3D;

describe('plateWidth', () => {
  it('uses the minimum width when the label is missing', () => {
    expect(plateWidth(undefined)).toBe(0.5);
  });
});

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

describe('computePerspectiveCompensatedScale', () => {
  it('calculates the exact perspective scale reduction so that apparent visual size remains constant', () => {
    const distance = 25;
    const offset = 1.5;
    const scale = computePerspectiveCompensatedScale(distance, offset);

    // Exact scale: (25 - 1.5) / 25 = 23.5 / 25 = 0.94
    expect(scale).toBeCloseTo(0.94, 5);

    // Verify apparent visual size invariance: Scale_new / (Distance - offset) === 1 / Distance
    const apparentSizeNew = scale / (distance - offset);
    const apparentSizeOriginal = 1 / distance;
    expect(apparentSizeNew).toBeCloseTo(apparentSizeOriginal, 6);
  });

  it('calculates expected scale for different camera distances', () => {
    // Zoomed in (distance = 20): (20 - 1.0) / 20 = 0.95
    expect(computePerspectiveCompensatedScale(20, 1.0)).toBeCloseTo(0.95, 5);

    // Overview (distance = 50): (50 - 1.0) / 50 = 0.98
    expect(computePerspectiveCompensatedScale(50, 1.0)).toBeCloseTo(0.98, 5);
  });

  it('safely falls back to 1 for edge cases (zero offset, non-finite, or distance <= offset)', () => {
    expect(computePerspectiveCompensatedScale(25, 0)).toBe(1);
    expect(computePerspectiveCompensatedScale(0.5, 0.75)).toBe(1);
    expect(computePerspectiveCompensatedScale(-10, 0.75)).toBe(1);
    expect(computePerspectiveCompensatedScale(NaN, 0.75)).toBe(1);
    expect(computePerspectiveCompensatedScale(Infinity, 0.75)).toBe(1);
  });
});

describe('Plate camera offset and perspective scale compensation', () => {
  it('places content at DEFAULT_PLATE_CAMERA_OFFSET along +Z towards camera', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Plate material={material} label='test-offset' />);
    const box = renderer.scene.instance.getObjectByProperty('type', 'Mesh') as THREE.Mesh;
    expect(box).toBeDefined();

    // Box is child of content group which is child of billboard group
    const contentGroup = box.parent as THREE.Group;
    expect(contentGroup).toBeDefined();
    expect(contentGroup.position.z).toBe(DEFAULT_PLATE_CAMERA_OFFSET);

    await renderer.unmount();
  });

  it('accepts a custom cameraOffset prop', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='custom-offset' cameraOffset={1.2} />,
    );
    const box = renderer.scene.instance.getObjectByProperty('type', 'Mesh') as THREE.Mesh;
    const contentGroup = box.parent as THREE.Group;
    expect(contentGroup.position.z).toBe(1.2);

    await renderer.unmount();
  });

  it('adjusts scale in useFrame to prevent visual enlargement', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='compensated' cameraOffset={0.75} />,
    );
    await renderer.advanceFrames(2, 0.016);

    const box = renderer.scene.instance.getObjectByProperty('type', 'Mesh') as THREE.Mesh;
    const contentGroup = box.parent as THREE.Group;
    expect(contentGroup.scale.x).toBeGreaterThan(0);
    expect(contentGroup.scale.x).toBeLessThanOrEqual(1);

    await renderer.unmount();
  });

  it('assigns renderOrder higher than halos (10 for box, 11 for text, 12 for badge) to prevent halo occlusion', async () => {
    const opacityRef = { current: 1 };
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='ordered' opacityRef={opacityRef} badge={badge} />,
    );
    await renderer.advanceFrames(1, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    const boxMesh = meshes.find((m) => m.renderOrder === PLATE_BOX_RENDER_ORDER);
    const textMesh = meshes.find((m) => m.renderOrder === PLATE_TEXT_RENDER_ORDER);

    expect(boxMesh).toBeDefined();
    expect(textMesh).toBeDefined();
    expect(PLATE_BOX_RENDER_ORDER).toBeGreaterThan(2); // DiffHalos use renderOrder 1 and 2
    expect(PLATE_TEXT_RENDER_ORDER).toBeGreaterThan(PLATE_BOX_RENDER_ORDER);

    const badgeObj = renderer.scene.instance.getObjectByName('badge-content');
    expect(badgeObj?.parent?.renderOrder).toBe(PLATE_BADGE_RENDER_ORDER);
    expect(PLATE_BADGE_RENDER_ORDER).toBeGreaterThan(PLATE_BOX_RENDER_ORDER);

    await renderer.unmount();
  });

  it('disables depthTest and depthWrite so that plates are never occluded by 3D icons or halos', async () => {
    const opacityRef = { current: 1 };
    const renderer = await ReactThreeTestRenderer.create(
      <Plate material={material} label='no-occlusion' opacityRef={opacityRef} />,
    );
    await renderer.advanceFrames(1, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    const boxMesh = meshes.find((m) => m.renderOrder === PLATE_BOX_RENDER_ORDER);
    const textMesh = meshes.find((m) => m.renderOrder === PLATE_TEXT_RENDER_ORDER);

    expect(boxMesh).toBeDefined();
    expect(textMesh).toBeDefined();

    const boxMat = boxMesh?.material as THREE.Material;
    expect(boxMat.depthWrite).toBe(false);
    expect(boxMat.depthTest).toBe(false);

    const textMat = textMesh?.material as THREE.Material;
    if (textMat) {
      expect(textMat.depthWrite).toBe(false);
      expect(textMat.depthTest).toBe(false);
    }

    await renderer.unmount();
  });

  it('triggers onClick when either the plate Box billboard or Text mesh is clicked', async () => {
    const handleClick = vi.fn();
    const handleOver = vi.fn();
    const handleOut = vi.fn();

    const renderer = await ReactThreeTestRenderer.create(
      <Plate
        material={material}
        label='click-me'
        onClick={handleClick}
        onPointerOver={handleOver}
        onPointerOut={handleOut}
      />,
    );
    await renderer.advanceFrames(1, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
    });

    const boxMesh = meshes.find((m) => m.renderOrder === PLATE_BOX_RENDER_ORDER);
    const textMesh = meshes.find((m) => m.renderOrder === PLATE_TEXT_RENDER_ORDER);

    expect(boxMesh).toBeDefined();
    expect(textMesh).toBeDefined();

    const mockEvent = { delta: 0, clientX: 10, clientY: 10 };

    // Click on Box billboard
    await ReactThreeTestRenderer.act(async () => {
      (boxMesh as any).__r3f.handlers.onClick(mockEvent);
    });
    expect(handleClick).toHaveBeenCalledTimes(1);

    // Click on Text mesh
    await ReactThreeTestRenderer.act(async () => {
      (textMesh as any).__r3f.handlers.onClick(mockEvent);
    });
    expect(handleClick).toHaveBeenCalledTimes(2);

    await renderer.unmount();
  });
});
