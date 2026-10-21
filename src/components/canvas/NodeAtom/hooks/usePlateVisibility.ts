import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface PlateVisibility {
  /** Smoothed opacity (0-1) for the front plate. Read per frame by <Plate>. */
  frontOpacityRef: React.MutableRefObject<number>;
  /** Smoothed opacity (0-1) for the back plate. Read per frame by <Plate>. */
  backOpacityRef: React.MutableRefObject<number>;
}

/**
 * Switch plate only when the camera clearly crosses the node's local z-plane.
 * Plates sit at |z| = 1.75, so 0.5 keeps us away from the flicker edge.
 */
export const PLANE_MARGIN = 0.5;

/** Hysteresis: keep the current plate until the camera crosses past `margin`. */
export function selectCloserPlate(
  current: 'front' | 'back',
  cameraLocalZ: number,
  margin: number = PLANE_MARGIN,
): 'front' | 'back' {
  if (current === 'front') return cameraLocalZ < -margin ? 'back' : 'front';
  return cameraLocalZ > margin ? 'front' : 'back';
}

/**
 * Decide which plate (front/back) is on the camera's side of the node and
 * expose the smoothed opacities as REFS.
 *
 * The decision is made in the group's LOCAL space (via its world matrix), so it
 * stays correct even when PhysicsNode rotates nodes to face their parents.
 *
 * Returns refs (not numbers) on purpose: the values change every frame, and the
 * consumer (<Plate>) applies them inside its own useFrame. Surfacing plain
 * numbers here would require a React re-render per frame to propagate them —
 * exactly the anti-pattern this project forbids.
 *
 * - Front plate at local z = +1.75, back plate at local z = -1.75
 * - Hysteresis margin prevents flickering when the camera is near the plane
 * - ~250ms smooth, frame-rate independent lerp
 */
export function usePlateVisibility({ groupRef }: { groupRef: React.RefObject<THREE.Group> }): PlateVisibility {
  // Current (smoothed) opacities, applied by <Plate> each frame.
  const frontOpacityRef = useRef(1);
  const backOpacityRef = useRef(0);

  // Target opacities derived from which plate is closer to the camera.
  const targetFrontOpacityRef = useRef(1);
  const targetBackOpacityRef = useRef(0);

  // Which plate is currently considered visible.
  const closerPlateRef = useRef<'front' | 'back'>('front');

  const invMatrix = useMemo(() => new THREE.Matrix4(), []);
  const cameraLocal = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    group.updateWorldMatrix(true, false);
    invMatrix.copy(group.matrixWorld).invert();
    cameraLocal.copy(camera.position).applyMatrix4(invMatrix);

    closerPlateRef.current = selectCloserPlate(closerPlateRef.current, cameraLocal.z);

    targetFrontOpacityRef.current = closerPlateRef.current === 'front' ? 1 : 0;
    targetBackOpacityRef.current = closerPlateRef.current === 'back' ? 1 : 0;

    // Frame-rate independent lerp (~250ms): 1 - exp(-4 * delta).
    const t = 1 - Math.exp(-4 * delta);
    frontOpacityRef.current += (targetFrontOpacityRef.current - frontOpacityRef.current) * t;
    backOpacityRef.current += (targetBackOpacityRef.current - backOpacityRef.current) * t;
  });

  return { frontOpacityRef, backOpacityRef };
}
