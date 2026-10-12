import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

interface UsePlateVisibilityProps {
  groupRef: React.RefObject<THREE.Group>;
  scale: number;
}

interface PlateVisibilityResult {
  frontOpacity: number;
  backOpacity: number;
}

/**
 * Hook to calculate which plate (front/back) is closer to the camera
 * and return opacity values with smooth 250ms transitions.
 *
 * @param groupRef - Ref to the group containing the plates
 * @param scale - Scale of the atom group
 * @returns { frontOpacity, backOpacity } - Opacity values (0-1) with 250ms smooth transitions
 * - Front plate wins when distances are equal (5% hysteresis)
 * - 250ms smooth lerp transitions
 * - 5% hysteresis to prevent flickering
 * - Back plate opacity 1 when closer, 0 when farther
 * - Front plate wins when distances are equal (5% hysteresis)
 */
export function usePlateVisibility({
  groupRef,
  scale = 1,
}: {
  groupRef: React.RefObject<THREE.Group>;
  scale?: number;
}) {
  // Refs for current opacity values (smoothed)
  const frontOpacityRef = useRef(1);
  const backOpacityRef = useRef(0);

  // Refs for target opacity values
  const targetFrontOpacityRef = useRef(1);
  const targetBackOpacityRef = useRef(0);

  // Refs for hysteresis
  const lastCloserPlateRef = useRef<'front' | 'back'>('front');
  const lastFrontDistanceRef = useRef(0);
  const lastBackDistanceRef = useRef(0);

  useFrame(({ camera }) => {
    if (!camera || !groupRef.current) return;

    // Calculate world positions of both plates
    const groupPosition = groupRef.current.position;
    const groupScale = groupRef.current.scale.x; // assuming uniform scale

    // Front plate world position (relative to group)
    const frontLocalPos = new THREE.Vector3(2, -2, 1.75).multiplyScalar(scale);
    const frontWorldPos = new THREE.Vector3()
      .copy(groupPosition)
      .add(new THREE.Vector3(2, -2, 1.75).multiplyScalar(scale));

    // Back plate world position (relative to group)
    const backLocalPos = new THREE.Vector3(-1.75, -2, -1.75).multiplyScalar(scale);
    const backWorldPos = new THREE.Vector3()
      .copy(groupPosition)
      .add(new THREE.Vector3(-1.75, -2, -1.75).multiplyScalar(scale));

    // Calculate distances from camera to each plate
    const cameraPos = camera.position;
    const frontDistance = camera.position.distanceTo(frontWorldPos);
    const backDistance = camera.position.distanceTo(backWorldPos);

    // Hysteresis: only switch if distance difference is significant (5% threshold)
    const HYSTERESIS_THRESHOLD = 0.05; // 5% threshold
    let closerPlate: 'front' | 'back';

    // Use last known distances for hysteresis
    const lastFrontDist = lastFrontDistanceRef.current;
    const lastBackDist = lastBackDistanceRef.current;

    // Update last distances
    lastFrontDistanceRef.current = frontDistance;
    lastBackDistanceRef.current = backDistance;

    // Determine which plate is closer with hysteresis
    if (lastCloserPlateRef.current === 'front') {
      // If front was closer, only switch to back if back is significantly closer
      if (backDistance < frontDistance * (1 - 0.05)) {
        closerPlate = 'back';
      } else {
        closerPlate = 'front';
      }
    } else {
      // Back was closer, only switch to front if front is significantly closer
      if (frontDistance < backDistance * (1 - 0.05)) {
        closerPlate = 'front';
      } else {
        closerPlate = 'back';
      }
    }

    lastCloserPlateRef.current = closerPlate;

    // Set target opacity values
    targetFrontOpacityRef.current = closerPlate === 'front' ? 1 : 0;
    targetBackOpacityRef.current = closerPlate === 'back' ? 1 : 0;

    // Smooth lerp transition (250ms)
    // lerp factor: 1 - exp(-delta * 1000 / 250) = 1 - exp(-4 * delta)
    // At 60fps (delta ~ 0.0167), factor = 1 - exp(-4 * 0.0167) ≈ 0.064
    const lerpFactor = 1 - Math.exp(-4 * (1 / 60)); // ~0.064 for 60fps

    // Smooth lerp for front opacity
    frontOpacityRef.current += (targetFrontOpacityRef.current - frontOpacityRef.current) * 0.064;
    backOpacityRef.current += (targetBackOpacityRef.current - backOpacityRef.current) * 0.064;
  });

  // Return current opacity values (smoothed)
  return {
    frontOpacity: frontOpacityRef.current,
    backOpacity: backOpacityRef.current,
  };
}
