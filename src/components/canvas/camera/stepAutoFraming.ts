import * as THREE from 'three';
import type { MutableRefObject } from 'react';
import { VIRTUAL_ORTHO_CONSTANT } from '../Scene';
import type { ForceNodeData } from '../NodeAtom';
import { computeFramingBounds } from '../cameraMath';
import {
  broadcastCameraDistance,
  updateControlsProgrammatically,
  type CameraControlsLike,
  type FramingBoundsCache,
} from './cameraTypes';

const scratchDir = new THREE.Vector3();

export function resolveFramingBounds(
  cacheRef: MutableRefObject<FramingBoundsCache | null>,
  frozenNow: boolean,
  activeNodes: ForceNodeData[],
  positions: Map<string, THREE.Vector3>,
  s: number,
  py: number,
  perspCam: THREE.PerspectiveCamera | null,
  visWidth: number,
  height: number,
): FramingBoundsCache | null {
  const fov = perspCam?.fov ?? 0;
  const cached = cacheRef.current;

  if (
    frozenNow &&
    cached &&
    cached.activeNodes === activeNodes &&
    cached.s === s &&
    cached.py === py &&
    cached.fov === fov &&
    cached.visWidth === visWidth &&
    cached.height === height
  ) {
    return cached;
  }

  const computed = computeFramingBounds(
    activeNodes,
    positions,
    s,
    py,
    perspCam ? perspCam.fov : null,
    visWidth,
    height,
  );
  if (!computed) return null;

  const entry: FramingBoundsCache = {
    activeNodes,
    s,
    py,
    fov,
    visWidth,
    height,
    minX: computed.minX,
    maxX: computed.maxX,
    minY: computed.minY,
    maxY: computed.maxY,
    centerWorldX: computed.centerWorldX,
    centerWorldY: computed.centerWorldY,
    centerWorldZ: computed.centerWorldZ,
    maxDistNeeded: computed.maxDistNeeded,
  };

  cacheRef.current = frozenNow ? entry : null;
  return entry;
}

export function snapPanelResizeOffset(
  controls: CameraControlsLike,
  camera: THREE.Camera,
  centerWorldX: number,
  centerWorldY: number,
): void {
  const target = controls.target!;
  const horizontalShift = centerWorldX - target.x;
  const verticalShift = centerWorldY - target.y;
  if (Math.abs(horizontalShift) <= 0.001 && Math.abs(verticalShift) <= 0.001) return;

  target.x = centerWorldX;
  target.y = centerWorldY;
  camera.position.x += horizontalShift;
  camera.position.y += verticalShift;
  updateControlsProgrammatically(controls);
}

export interface StepAutoFramingParams {
  controls: CameraControlsLike;
  camera: THREE.Camera;
  orthoCam: THREE.OrthographicCamera | null;
  delta: number;
  centerWorldX: number;
  centerWorldY: number;
  centerWorldZ: number;
  desiredZoom: number;
  desiredDistance: number;
  isFittingRef: MutableRefObject<boolean>;
  isSlowFittingRef: MutableRefObject<boolean>;
  panelRecenterRef: MutableRefObject<boolean>;
  isPanelResizingRef: MutableRefObject<boolean>;
  userInteractedRef: MutableRefObject<boolean>;
}

export function stepAutoFramingAndPanelRecenter(params: StepAutoFramingParams): void {
  const {
    controls,
    camera,
    orthoCam,
    delta,
    centerWorldX,
    centerWorldY,
    centerWorldZ,
    desiredZoom,
    desiredDistance,
    isFittingRef,
    isSlowFittingRef,
    panelRecenterRef,
    isPanelResizingRef,
    userInteractedRef,
  } = params;
  const target = controls.target!;

  const fitSpeedMul = isFittingRef.current && isSlowFittingRef.current ? 0.5 : 1;
  const lerpSpeed = Math.min(1, delta * 2.5 * fitSpeedMul);
  const preserveDepthForPanel = (panelRecenterRef.current || isPanelResizingRef.current) && !isFittingRef.current;

  const nextTargetX = THREE.MathUtils.lerp(target.x, centerWorldX, lerpSpeed);
  const nextTargetY = THREE.MathUtils.lerp(target.y, centerWorldY, lerpSpeed);
  const nextTargetZ = preserveDepthForPanel ? target.z : THREE.MathUtils.lerp(target.z, centerWorldZ, lerpSpeed);

  const deltaX = nextTargetX - target.x;
  const deltaY = nextTargetY - target.y;
  const deltaZ = nextTargetZ - target.z;

  target.set(nextTargetX, nextTargetY, nextTargetZ);
  camera.position.x += deltaX;
  camera.position.y += deltaY;
  camera.position.z += deltaZ;

  if (
    panelRecenterRef.current &&
    !isPanelResizingRef.current &&
    Math.abs(centerWorldX - nextTargetX) < 0.05 &&
    Math.abs(centerWorldY - nextTargetY) < 0.05
  ) {
    panelRecenterRef.current = false;
    if (!isFittingRef.current) {
      userInteractedRef.current = true;
    }
  }

  if (!preserveDepthForPanel) {
    if (orthoCam) {
      const currentZoom = orthoCam.zoom;
      const newZoom =
        isFittingRef.current || desiredZoom < currentZoom - 0.1
          ? THREE.MathUtils.lerp(currentZoom, desiredZoom, Math.min(1, delta * 3.5 * fitSpeedMul))
          : currentZoom;

      if (Math.abs(newZoom - currentZoom) > 0.02) {
        orthoCam.zoom = newZoom;
        orthoCam.updateProjectionMatrix();
        broadcastCameraDistance(VIRTUAL_ORTHO_CONSTANT / newZoom);
      }

      if (
        isFittingRef.current &&
        Math.abs(desiredZoom - currentZoom) < 0.1 &&
        Math.abs(target.x - centerWorldX) < 0.1 &&
        Math.abs(target.y - centerWorldY) < 0.1
      ) {
        isFittingRef.current = false;
        isSlowFittingRef.current = false;
      }
    } else {
      const currentDistance = camera.position.distanceTo(target);
      const newDistance =
        isFittingRef.current || desiredDistance > currentDistance + 0.05
          ? THREE.MathUtils.lerp(currentDistance, desiredDistance, Math.min(1, delta * 3.0 * fitSpeedMul))
          : currentDistance;

      if (isFittingRef.current && Math.abs(desiredDistance - currentDistance) < 0.2) {
        isFittingRef.current = false;
        isSlowFittingRef.current = false;
      }

      if (Math.abs(newDistance - currentDistance) > 0.05) {
        broadcastCameraDistance(newDistance);
      }

      scratchDir.subVectors(camera.position, target).normalize();
      if (scratchDir.lengthSq() === 0) scratchDir.set(0, 0, 1);
      camera.position.copy(target).addScaledVector(scratchDir, newDistance);
    }
  }

  updateControlsProgrammatically(controls);
}
