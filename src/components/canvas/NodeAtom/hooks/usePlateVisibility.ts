import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * Hook to calculate which plate (front/back) should be visible based on
 * which side of the node the camera is on, with smooth transitions.
 *
 * The decision is made in the group's LOCAL space (via its world matrix),
 * so it stays correct even when PhysicsNode rotates nodes to face their
 * parents. Re-renders are driven by useCameraLocal, which tracks the same
 * camera-local Z value.
 *
 * @param groupRef - Ref to the group containing the plates
 * @returns { frontOpacity, backOpacity } - Opacity values (0-1) with smooth transitions
 * - Front plate at local z = +1.75, back plate at local z = -1.75
 * - Hysteresis margin prevents flickering when the camera is near the node's plane
 * - ~250ms smooth lerp transitions
 */
export function usePlateVisibility({ groupRef }: { groupRef: React.RefObject<THREE.Group> }) {
  // Refs for current opacity values (smoothed)
  const frontOpacityRef = useRef(1);
  const backOpacityRef = useRef(0);

  // Refs for target opacity values
  const targetFrontOpacityRef = useRef(1);
  const targetBackOpacityRef = useRef(0);

  // Which plate is currently considered visible
  const closerPlateRef = useRef<'front' | 'back'>('front');

  const invMatrix = useMemo(() => new THREE.Matrix4(), []);
  const cameraLocal = useMemo(() => new THREE.Vector3(), []);

  // Switch plate only when the camera clearly crosses the node's local
  // z-plane. Plates sit at |z| = 1.75, so 0.5 avoids flickering near the edge.
  const PLANE_MARGIN = 0.5;

  useFrame(({ camera }) => {
    const group = groupRef.current;
    if (!group) return;

    group.updateWorldMatrix(true, false);
    invMatrix.copy(group.matrixWorld).invert();
    cameraLocal.copy(camera.position).applyMatrix4(invMatrix);

    if (closerPlateRef.current === 'front') {
      if (cameraLocal.z < -PLANE_MARGIN) {
        closerPlateRef.current = 'back';
      }
    } else {
      if (cameraLocal.z > PLANE_MARGIN) {
        closerPlateRef.current = 'front';
      }
    }

    // Set target opacity values
    targetFrontOpacityRef.current = closerPlateRef.current === 'front' ? 1 : 0;
    targetBackOpacityRef.current = closerPlateRef.current === 'back' ? 1 : 0;

    // Smooth lerp transition (~250ms at 60fps)
    frontOpacityRef.current += (targetFrontOpacityRef.current - frontOpacityRef.current) * 0.064;
    backOpacityRef.current += (targetBackOpacityRef.current - backOpacityRef.current) * 0.064;
  });

  // Return current opacity values (smoothed)
  return {
    frontOpacity: frontOpacityRef.current,
    backOpacity: backOpacityRef.current,
  };
}
