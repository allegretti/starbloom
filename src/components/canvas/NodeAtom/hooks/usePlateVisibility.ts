import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { LabelMode } from '@/context/SettingsContext';

export interface PlateVisibility {
  /** Smoothed opacity (0-1) for the front plate. Read per frame by <Plate>. */
  frontOpacityRef: React.MutableRefObject<number>;
  /** Smoothed opacity (0-1) for the back plate. Read per frame by <Plate>. */
  backOpacityRef: React.MutableRefObject<number>;
}

export interface UsePlateVisibilityOptions {
  groupRef: React.RefObject<THREE.Group>;
  labelMode?: LabelMode;
  selected?: boolean;
  hovered?: boolean;
  isDiff?: boolean;
  nearDistance?: number;
  farDistance?: number;
}

/**
 * 3D Camera Distance Thresholds (in Three.js world units):
 * - Distance <= 42: Label is 100% visible (full opacity)
 * - Distance >= 58: Label is hidden (0% opacity)
 * - Between 42 and 58: Smooth linear fade
 */
export const DEFAULT_3D_LOD_NEAR = 42;
export const DEFAULT_3D_LOD_FAR = 58;

export interface ComputeLabelLodParams {
  distance: number;
  labelMode?: LabelMode;
  selected?: boolean;
  hovered?: boolean;
  isDiff?: boolean;
  nearDistance?: number;
  farDistance?: number;
}

/**
 * Computes the target LOD opacity (0 to 1) for a node label based on user settings,
 * selection, hover state, diff lifecycle, and camera distance.
 */
export function computeLabelLod({
  distance,
  labelMode = 'proximity',
  selected = false,
  hovered = false,
  isDiff = false,
  nearDistance = DEFAULT_3D_LOD_NEAR,
  farDistance = DEFAULT_3D_LOD_FAR,
}: ComputeLabelLodParams): number {
  // Rule 1: A selected node ALWAYS displays its label (100% opacity)
  if (selected) return 1;

  // Rule 2: If mode is 'hidden', hide everything (selected handled above)
  if (labelMode === 'hidden') return 0;

  // Rule 3: If created, modified, or deleted in diff, show label
  if (isDiff) return 1;

  // Rule 4: If mode is 'always', show all labels
  if (labelMode === 'always') return 1;

  // Rule 5: Mode is 'proximity' (default):
  // Always show on hover
  if (hovered) return 1;

  // Distance check:
  if (distance <= nearDistance) return 1;
  if (distance >= farDistance) return 0;

  // Smooth linear ramp between near and far thresholds
  return 1 - (distance - nearDistance) / (farDistance - nearDistance);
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
 * In 'proximity' mode (default), applies a smooth distance-based LOD factor
 * so labels fade in when the camera zooms closer and fade out when far away.
 */
export function usePlateVisibility({
  groupRef,
  labelMode = 'proximity',
  selected = false,
  hovered = false,
  isDiff = false,
  nearDistance = DEFAULT_3D_LOD_NEAR,
  farDistance = DEFAULT_3D_LOD_FAR,
}: UsePlateVisibilityOptions): PlateVisibility {
  // Current (smoothed) opacities, applied by <Plate> each frame.
  const frontOpacityRef = useRef(1);
  const backOpacityRef = useRef(0);

  // Target opacities derived from which plate is closer to the camera and LOD.
  const targetFrontOpacityRef = useRef(1);
  const targetBackOpacityRef = useRef(0);

  // Which plate is currently considered visible.
  const closerPlateRef = useRef<'front' | 'back'>('front');

  const invMatrix = useMemo(() => new THREE.Matrix4(), []);
  const cameraLocal = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    group.getWorldPosition(scratchWorldPos);
    const dist = camera.position.distanceTo(scratchWorldPos);

    const lod = computeLabelLod({
      distance: dist,
      labelMode,
      selected,
      hovered,
      isDiff,
      nearDistance,
      farDistance,
    });

    group.updateWorldMatrix(true, false);
    invMatrix.copy(group.matrixWorld).invert();
    cameraLocal.copy(camera.position).applyMatrix4(invMatrix);

    closerPlateRef.current = selectCloserPlate(closerPlateRef.current, cameraLocal.z);

    targetFrontOpacityRef.current = (closerPlateRef.current === 'front' ? 1 : 0) * lod;
    targetBackOpacityRef.current = (closerPlateRef.current === 'back' ? 1 : 0) * lod;

    // Frame-rate independent lerp (~200ms): 1 - exp(-5 * delta).
    const t = 1 - Math.exp(-5 * delta);
    frontOpacityRef.current += (targetFrontOpacityRef.current - frontOpacityRef.current) * t;
    backOpacityRef.current += (targetBackOpacityRef.current - backOpacityRef.current) * t;
  });

  return { frontOpacityRef, backOpacityRef };
}
