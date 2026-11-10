import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { VIRTUAL_ORTHO_CONSTANT } from '@/components/canvas/Scene';
import type { LabelMode, LodMode } from '@/context/SettingsContext';

export type GeometricLodLevel = 0 | 1 | 2;

export interface PlateVisibility {
  /** Smoothed opacity (0-1) for the front plate. Read per frame by <Plate>. */
  frontOpacityRef: React.MutableRefObject<number>;
  /** Smoothed opacity (0-1) for the back plate. Read per frame by <Plate>. */
  backOpacityRef: React.MutableRefObject<number>;
  /** Discrete geometric LOD tier: 0 = full 3D, 1 = simplified 3D, 2 = 2D billboard impostor */
  lodLevel: GeometricLodLevel;
  /** Whether <Plate> components should be mounted in the React tree (for virtualizeLabels) */
  platesMounted: boolean;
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
  lodMode?: LodMode;
  virtualizeLabels?: boolean;
  isStructuralAnchor?: boolean;
  cullOffscreenUpdates?: boolean;
}

/**
 * 3D Global Camera Distance Thresholds (in Three.js world units):
 * In tree framing, overview camera distance is typically >= 25-35.
 * - Distance <= 21: Label is 100% visible (full opacity when zoomed in)
 * - Distance >= 35: Label is hidden (0% opacity in overview / distant view)
 * - Between 21 and 35: Smooth linear fade
 */
export const DEFAULT_3D_LOD_NEAR = 21;
export const DEFAULT_3D_LOD_FAR = 35;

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

const LOD_HYSTERESIS = 2.5;

/**
 * Computes discrete geometric LOD tier (0 = full 3D, 1 = simplified 3D, 2 = 2D impostor sprite)
 * with hysteresis to prevent popping when the camera hovers near a distance threshold.
 */
export function computeGeometricLodLevel(
  distance: number,
  lodMode: LodMode = 'off',
  currentLevel: GeometricLodLevel = 0,
  isPriority = false,
): GeometricLodLevel {
  if (lodMode === 'off' || isPriority || !Number.isFinite(distance)) return 0;

  const midThreshold = lodMode === 'aggressive' ? 26 : 45;
  const farThreshold = lodMode === 'aggressive' ? 50 : 85;

  if (currentLevel === 0) {
    if (distance > farThreshold + LOD_HYSTERESIS) return 2;
    if (distance > midThreshold + LOD_HYSTERESIS) return 1;
    return 0;
  }
  if (currentLevel === 1) {
    if (distance < midThreshold - LOD_HYSTERESIS) return 0;
    if (distance > farThreshold + LOD_HYSTERESIS) return 2;
    return 1;
  }
  // currentLevel === 2
  if (distance < midThreshold - LOD_HYSTERESIS) return 0;
  if (distance < farThreshold - LOD_HYSTERESIS) return 1;
  return 2;
}

// Shared module-level scratch objects to avoid per-node allocations
const sharedInvMatrix = new THREE.Matrix4();
const sharedCameraLocal = new THREE.Vector3();
const sharedWorldPos = new THREE.Vector3();
const sharedCamWorldPos = new THREE.Vector3();
const sharedProjScreenMatrix = new THREE.Matrix4();
const sharedFrustum = new THREE.Frustum();
let lastCamMatrixTime = -1;
let lastUpdatedCamera: THREE.Camera | null = null;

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
  lodMode = 'off',
  virtualizeLabels = false,
  isStructuralAnchor = false,
  cullOffscreenUpdates = true,
}: UsePlateVisibilityOptions): PlateVisibility {
  const isPriority = Boolean(selected || hovered || isDiff || isStructuralAnchor);
  const initialMountPlates = !virtualizeLabels || isPriority;

  // Current (smoothed) opacities, applied by <Plate> each frame.
  const frontOpacityRef = useRef(initialMountPlates ? 1 : 0);
  const backOpacityRef = useRef(0);

  // Target opacities derived from which plate is closer to the camera and LOD.
  const targetFrontOpacityRef = useRef(initialMountPlates ? 1 : 0);
  const targetBackOpacityRef = useRef(0);

  // Which plate is currently considered visible.
  const closerPlateRef = useRef<'front' | 'back'>('front');

  const [lodLevel, setLodLevel] = useState<GeometricLodLevel>(0);
  const lodLevelRef = useRef<GeometricLodLevel>(0);

  const [platesMounted, setPlatesMounted] = useState<boolean>(initialMountPlates);
  const platesMountedRef = useRef<boolean>(initialMountPlates);

  const isOffscreenRef = useRef(false);
  const frameThrottleRef = useRef(0);

  // Ensure priority nodes immediately mount plates and restore LOD 0
  useEffect(() => {
    if ((selected || hovered || isDiff || isStructuralAnchor || !virtualizeLabels) && !platesMountedRef.current) {
      platesMountedRef.current = true;
      setPlatesMounted(true);
    }
    if ((lodMode === 'off' || selected || hovered || isDiff) && lodLevelRef.current !== 0) {
      lodLevelRef.current = 0;
      setLodLevel(0);
    }
  }, [selected, hovered, isDiff, isStructuralAnchor, virtualizeLabels, lodMode]);

  // Track elapsed time for newly added node temporary label reveal banner
  const addedElapsedRef = useRef<number>(isAdded ? 0 : -1);

  useEffect(() => {
    if (isAdded) {
      addedElapsedRef.current = 0;
    }
  }, [isAdded]);

  useFrame(({ camera, clock }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const totalLifecycle = addedFadeIn + addedHold + addedFadeOut;
    if (addedElapsedRef.current >= 0 && addedElapsedRef.current <= totalLifecycle) {
      addedElapsedRef.current += delta;
    }

    // Fast path for hidden mode when not selected and LOD is off: LOD is strictly 0 without any matrix math
    if (labelMode === 'hidden' && !selected && lodMode === 'off') {
      targetFrontOpacityRef.current = 0;
      targetBackOpacityRef.current = 0;
      if (frontOpacityRef.current <= 0.0005 && backOpacityRef.current <= 0.0005) {
        frontOpacityRef.current = 0;
        backOpacityRef.current = 0;
        return;
      }
      const t = 1 - Math.exp(-5 * delta);
      frontOpacityRef.current += (0 - frontOpacityRef.current) * t;
      backOpacityRef.current += (0 - backOpacityRef.current) * t;
      return;
    }

    // If offscreen culling is enabled and this node was off-screen last check, throttle updates to 1 in 4 frames
    if (cullOffscreenUpdates && !selected && !hovered && !isDiff && isOffscreenRef.current) {
      frameThrottleRef.current = (frameThrottleRef.current + 1) & 3;
      if (frameThrottleRef.current !== 0) {
        return;
      }
    }

    // 1. Update camera world matrix & frustum at most once per frame across all nodes
    const elapsedTime = clock.elapsedTime;
    if (lastCamMatrixTime !== elapsedTime || lastUpdatedCamera !== camera) {
      camera.updateWorldMatrix(true, false);
      sharedCamWorldPos.setFromMatrixPosition(camera.matrixWorld);
      sharedProjScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      sharedFrustum.setFromProjectionMatrix(sharedProjScreenMatrix);
      lastCamMatrixTime = elapsedTime;
      lastUpdatedCamera = camera;
    }

    // 2. Read node world position
    group.updateWorldMatrix(true, false);
    sharedWorldPos.setFromMatrixPosition(group.matrixWorld);

    // 3. True global Euclidean distance (or virtual orthographic distance if ortho camera)
    const isOrtho =
      'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);

    const dist = isOrtho
      ? VIRTUAL_ORTHO_CONSTANT /
        ((camera as THREE.OrthographicCamera).zoom > 0 ? (camera as THREE.OrthographicCamera).zoom : 20)
      : sharedCamWorldPos.distanceTo(sharedWorldPos);

    // Update geometric LOD level if lodMode is active
    const nextLodLevel = computeGeometricLodLevel(dist, lodMode, lodLevelRef.current, selected || hovered || isDiff);
    if (nextLodLevel !== lodLevelRef.current) {
      lodLevelRef.current = nextLodLevel;
      setLodLevel(nextLodLevel);
    }

    // Frustum check when cullOffscreenUpdates is active
    if (cullOffscreenUpdates && !selected && !hovered && !isDiff) {
      const inFrustum = dist < 14 || sharedFrustum.containsPoint(sharedWorldPos);
      isOffscreenRef.current = !inFrustum;
      if (!inFrustum) {
        targetFrontOpacityRef.current = 0;
        targetBackOpacityRef.current = 0;
        frontOpacityRef.current = 0;
        backOpacityRef.current = 0;
        return;
      }
    } else {
      isOffscreenRef.current = false;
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

    // When virtualizeLabels is enabled, skip the temporary added-node reveal banner for non-priority nodes
    // so hundreds of leaf plates don't mount during initial tree assembly.
    const allowAddedBanner = !virtualizeLabels || isPriority;
    const addedFactor =
      allowAddedBanner && isAdded && addedElapsedRef.current >= 0 && addedElapsedRef.current <= totalLifecycle
        ? computeAddedLabelOpacity(addedElapsedRef.current, addedFadeIn, addedHold, addedFadeOut)
        : 0;

    const lod = labelMode === 'hidden' ? (selected ? 1 : 0) : Math.max(distanceLod, addedFactor);

    if (virtualizeLabels) {
      if ((lod > 0.01 || isPriority) && !platesMountedRef.current) {
        platesMountedRef.current = true;
        setPlatesMounted(true);
      } else if (
        lod <= 0.001 &&
        !isPriority &&
        platesMountedRef.current &&
        frontOpacityRef.current <= 0.001 &&
        backOpacityRef.current <= 0.001
      ) {
        platesMountedRef.current = false;
        setPlatesMounted(false);
        return;
      }
    }

    // 4. Only invert the 4x4 world matrix when the label actually has non-zero target visibility
    if (lod > 0.0005) {
      sharedInvMatrix.copy(group.matrixWorld).invert();
      sharedCameraLocal.copy(sharedCamWorldPos).applyMatrix4(sharedInvMatrix);
      closerPlateRef.current = selectCloserPlate(closerPlateRef.current, sharedCameraLocal.z);
      targetFrontOpacityRef.current = (closerPlateRef.current === 'front' ? 1 : 0) * lod;
      targetBackOpacityRef.current = (closerPlateRef.current === 'back' ? 1 : 0) * lod;
    } else {
      targetFrontOpacityRef.current = 0;
      targetBackOpacityRef.current = 0;
    }

    const frontDiff = targetFrontOpacityRef.current - frontOpacityRef.current;
    const backDiff = targetBackOpacityRef.current - backOpacityRef.current;
    if (Math.abs(frontDiff) <= 0.0005 && Math.abs(backDiff) <= 0.0005) {
      frontOpacityRef.current = targetFrontOpacityRef.current;
      backOpacityRef.current = targetBackOpacityRef.current;
      return;
    }

    // Frame-rate independent lerp (~200ms): 1 - exp(-5 * delta).
    const t = 1 - Math.exp(-5 * delta);
    frontOpacityRef.current += frontDiff * t;
    backOpacityRef.current += backDiff * t;
  });

  return { frontOpacityRef, backOpacityRef, lodLevel, platesMounted };
}
