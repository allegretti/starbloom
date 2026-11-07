import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { VIRTUAL_ORTHO_CONSTANT } from '@/components/canvas/Scene';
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
  isAdded?: boolean;
  nearDistance?: number;
  farDistance?: number;
  addedFadeIn?: number;
  addedHold?: number;
  addedFadeOut?: number;
}

/**
 * 3D Global Camera Distance Thresholds (in Three.js world units):
 * In tree framing, overview camera distance is typically >= 40-50.
 * - Distance <= 30: Label is 100% visible (full opacity when zoomed in)
 * - Distance >= 50: Label is hidden (0% opacity in overview / distant view)
 * - Between 30 and 50: Smooth linear fade
 */
export const DEFAULT_3D_LOD_NEAR = 30;
export const DEFAULT_3D_LOD_FAR = 50;

/**
 * Computes temporary reveal banner opacity for newly added nodes:
 * 1. Fade-in (e.g. 250ms)
 * 2. Hold at full opacity (e.g. 1000ms)
 * 3. Fade-out back to distance LOD (e.g. 1000ms)
 */
export function computeAddedLabelOpacity(elapsed: number, fadeIn = 0.25, hold = 1.0, fadeOut = 1.0): number {
  if (elapsed < 0) return 0;
  if (fadeIn > 0 && elapsed < fadeIn) {
    return elapsed / fadeIn;
  }
  const holdEnd = fadeIn + hold;
  if (elapsed < holdEnd) {
    return 1;
  }
  const total = holdEnd + fadeOut;
  if (fadeOut > 0 && elapsed < total) {
    return 1 - (elapsed - holdEnd) / fadeOut;
  }
  return 0;
}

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
  isAdded = false,
  nearDistance = DEFAULT_3D_LOD_NEAR,
  farDistance = DEFAULT_3D_LOD_FAR,
  addedFadeIn = 0.25,
  addedHold = 1.0,
  addedFadeOut = 1.0,
}: UsePlateVisibilityOptions): PlateVisibility {
  // Current (smoothed) opacities, applied by <Plate> each frame.
  const frontOpacityRef = useRef(1);
  const backOpacityRef = useRef(0);

  // Target opacities derived from which plate is closer to the camera and LOD.
  const targetFrontOpacityRef = useRef(1);
  const targetBackOpacityRef = useRef(0);

  // Which plate is currently considered visible.
  const closerPlateRef = useRef<'front' | 'back'>('front');

  // Track elapsed time for newly added node temporary label reveal banner
  const addedElapsedRef = useRef<number>(isAdded ? 0 : -1);

  useEffect(() => {
    if (isAdded) {
      addedElapsedRef.current = 0;
    }
  }, [isAdded]);

  const invMatrix = useMemo(() => new THREE.Matrix4(), []);
  const cameraLocal = useMemo(() => new THREE.Vector3(), []);
  const scratchWorldPos = useMemo(() => new THREE.Vector3(), []);
  const scratchCamWorldPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // 1. Force recalculation of world matrices across all ancestor groups and camera.
    // updateParents=true guarantees that any nested translations, rotations, or scale
    // changes from parent groups are fully propagated to matrixWorld.
    group.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);

    // 2. Read global world coordinates directly from the updated matrixWorld.
    scratchWorldPos.setFromMatrixPosition(group.matrixWorld);
    scratchCamWorldPos.setFromMatrixPosition(camera.matrixWorld);

    // 3. True global Euclidean distance (or virtual orthographic distance if ortho camera)
    const isOrtho =
      'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);

    const dist = isOrtho
      ? VIRTUAL_ORTHO_CONSTANT /
        ((camera as THREE.OrthographicCamera).zoom > 0 ? (camera as THREE.OrthographicCamera).zoom : 20)
      : scratchCamWorldPos.distanceTo(scratchWorldPos);

    if (addedElapsedRef.current >= 0) {
      addedElapsedRef.current += delta;
      const totalLifecycle = addedFadeIn + addedHold + addedFadeOut;
      if (addedElapsedRef.current > totalLifecycle + 1) {
        addedElapsedRef.current = totalLifecycle + 1;
      }
    }

    const distanceLod = computeLabelLod({
      distance: dist,
      labelMode,
      selected,
      hovered,
      isDiff,
      nearDistance,
      farDistance,
    });

    const addedFactor =
      labelMode === 'hidden'
        ? 0
        : isAdded && addedElapsedRef.current >= 0
          ? computeAddedLabelOpacity(addedElapsedRef.current, addedFadeIn, addedHold, addedFadeOut)
          : 0;

    const lod = labelMode === 'hidden' ? (selected ? 1 : 0) : Math.max(distanceLod, addedFactor);

    // 4. Map camera global position into node's local coordinate space to select front vs back plate
    invMatrix.copy(group.matrixWorld).invert();
    cameraLocal.copy(scratchCamWorldPos).applyMatrix4(invMatrix);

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
