import * as THREE from 'three';
import type { MutableRefObject } from 'react';
import { VIRTUAL_ORTHO_CONSTANT } from '../Scene';
import { DEFAULT_CAMERA_ELEVATION_RAD } from '../Camera';
import type { ForceNodeData } from '../NodeAtom';
import { prefersReducedMotion } from '@/lib/motion';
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

export interface FrontierSmoothedXZ {
  x: number;
  z: number;
  initialized: boolean;
  angularVelocity: number;
}

/**
 * Computes a unit camera-offset direction from `target` that smoothly orbits
 * horizontal azimuth toward the centroid of `frontierIds` using velocity
 * damping and a capped angular rate, keeping newly created/revealed nodes on
 * the front side closest to the camera while preserving current elevation.
 * Returns `false` when settled and no orbit step is needed.
 */
export function computeFrontierOrbitDirection(
  cameraPos: THREE.Vector3,
  target: THREE.Vector3,
  centerWorldX: number,
  centerWorldZ: number,
  frontierIds: string[],
  positions: Map<string, THREE.Vector3>,
  scale: number,
  delta: number,
  smoothedXZ: FrontierSmoothedXZ,
  outDir: THREE.Vector3,
): boolean {
  let sumX = 0;
  let sumZ = 0;
  let count = 0;
  for (let i = 0; i < frontierIds.length; i++) {
    const id = frontierIds[i];
    if (!id) continue;
    const pos = positions.get(id);
    if (!pos) continue;
    sumX += pos.x * scale;
    sumZ += (pos.z ?? 0) * scale;
    count++;
  }
  if (count === 0) return false;

  const avgX = sumX / count;
  const avgZ = sumZ / count;
  if (!smoothedXZ.initialized) {
    smoothedXZ.x = avgX;
    smoothedXZ.z = avgZ;
    smoothedXZ.initialized = true;
  } else {
    const alpha = Math.min(1, delta * 0.18);
    smoothedXZ.x = THREE.MathUtils.lerp(smoothedXZ.x, avgX, alpha);
    smoothedXZ.z = THREE.MathUtils.lerp(smoothedXZ.z, avgZ, alpha);
  }

  const outX = smoothedXZ.x - centerWorldX;
  const outZ = smoothedXZ.z - centerWorldZ;

  const dx = cameraPos.x - target.x;
  const dy = cameraPos.y - target.y;
  const dz = cameraPos.z - target.z;
  const curHoriz = Math.hypot(dx, dz);
  const curAngle = curHoriz > 0.01 ? Math.atan2(dx, dz) : 0;
  const curElev = Math.atan2(dy, Math.max(0.01, curHoriz));

  let angleDelta = 0;
  if (Math.hypot(outX, outZ) >= 0.75) {
    const desiredAngle = Math.atan2(outX, outZ);
    angleDelta = desiredAngle - curAngle;
    while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
    while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
  }

  const desiredVel = Math.abs(angleDelta) <= 0.02 ? 0 : THREE.MathUtils.clamp(angleDelta * 0.12, -0.08, 0.08);
  const isDecelerating =
    Math.abs(desiredVel) < Math.abs(smoothedXZ.angularVelocity) || desiredVel * smoothedXZ.angularVelocity < 0;
  const velRate = isDecelerating ? 0.45 : 0.4;
  smoothedXZ.angularVelocity = THREE.MathUtils.lerp(
    smoothedXZ.angularVelocity,
    desiredVel,
    Math.min(1, delta * velRate),
  );

  const targetElev = Math.max(curElev, DEFAULT_CAMERA_ELEVATION_RAD);
  const needsElevLift = targetElev - curElev > 0.002;
  const nextElev = needsElevLift ? THREE.MathUtils.lerp(curElev, targetElev, Math.min(1, delta * 0.6)) : curElev;

  if (desiredVel === 0 && Math.abs(smoothedXZ.angularVelocity) <= 0.0008 && !needsElevLift) {
    smoothedXZ.angularVelocity = 0;
    return false;
  }

  const nextAngle = curAngle + smoothedXZ.angularVelocity * delta;
  const cosElev = Math.cos(nextElev);
  outDir.set(Math.sin(nextAngle) * cosElev, Math.sin(nextElev), Math.cos(nextAngle) * cosElev).normalize();
  return true;
}

/**
 * Decays any residual orbital angular velocity smoothly after assembly finishes,
 * letting the camera coast gently to a halt instead of stopping abruptly.
 */
export function stepFrontierOrbitCoast(
  cameraPos: THREE.Vector3,
  target: THREE.Vector3,
  delta: number,
  smoothedXZ: FrontierSmoothedXZ,
  outDir: THREE.Vector3,
): boolean {
  if (Math.abs(smoothedXZ.angularVelocity) <= 0.0008) {
    smoothedXZ.angularVelocity = 0;
    return false;
  }

  smoothedXZ.angularVelocity *= Math.exp(-delta * 0.7);
  if (Math.abs(smoothedXZ.angularVelocity) <= 0.0008) {
    smoothedXZ.angularVelocity = 0;
    return false;
  }

  const dx = cameraPos.x - target.x;
  const dy = cameraPos.y - target.y;
  const dz = cameraPos.z - target.z;
  const curHoriz = Math.hypot(dx, dz);
  const curAngle = curHoriz > 0.01 ? Math.atan2(dx, dz) : 0;
  const curElev = Math.atan2(dy, Math.max(0.01, curHoriz));

  const nextAngle = curAngle + smoothedXZ.angularVelocity * delta;
  const cosElev = Math.cos(curElev);
  outDir.set(Math.sin(nextAngle) * cosElev, Math.sin(curElev), Math.cos(nextAngle) * cosElev).normalize();
  return true;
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
  orbitFrontierIds?: string[] | null;
  coastFrontierOrbit?: boolean;
  positions?: Map<string, THREE.Vector3>;
  scale?: number;
  smoothedFrontierXZ?: FrontierSmoothedXZ;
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
    orbitFrontierIds,
    coastFrontierOrbit = false,
    positions,
    scale,
    smoothedFrontierXZ,
  } = params;
  const target = controls.target!;

  const fitSpeedMul = isFittingRef.current && isSlowFittingRef.current ? 0.5 : 1;
  const lerpSpeed = Math.min(1, delta * (isFittingRef.current || panelRecenterRef.current ? 2.5 * fitSpeedMul : 0.65));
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
  }

  if (!preserveDepthForPanel) {
    if (orthoCam) {
      const currentZoom = orthoCam.zoom;
      const newZoom =
        isFittingRef.current || desiredZoom < currentZoom - 0.1
          ? THREE.MathUtils.lerp(
              currentZoom,
              desiredZoom,
              Math.min(1, delta * (isFittingRef.current ? 3.5 * fitSpeedMul : 0.9)),
            )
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
          ? THREE.MathUtils.lerp(
              currentDistance,
              desiredDistance,
              Math.min(1, delta * (isFittingRef.current ? 3.0 * fitSpeedMul : 0.8)),
            )
          : currentDistance;

      if (isFittingRef.current && Math.abs(desiredDistance - currentDistance) < 0.2) {
        isFittingRef.current = false;
        isSlowFittingRef.current = false;
      }

      if (Math.abs(newDistance - currentDistance) > 0.05) {
        broadcastCameraDistance(newDistance);
      }

      const reducedMotion = prefersReducedMotion();
      let rotated = false;
      if (!reducedMotion && smoothedFrontierXZ) {
        if (orbitFrontierIds && orbitFrontierIds.length > 0 && positions) {
          rotated = computeFrontierOrbitDirection(
            camera.position,
            target,
            centerWorldX,
            centerWorldZ,
            orbitFrontierIds,
            positions,
            scale ?? 0.5,
            delta,
            smoothedFrontierXZ,
            scratchDir,
          );
        } else if (coastFrontierOrbit) {
          rotated = stepFrontierOrbitCoast(camera.position, target, delta, smoothedFrontierXZ, scratchDir);
        }
      }
      if (!rotated) {
        scratchDir.subVectors(camera.position, target).normalize();
        if (scratchDir.lengthSq() === 0) scratchDir.set(0, 0, 1);
      }
      camera.position.copy(target).addScaledVector(scratchDir, newDistance);
    }
  }

  updateControlsProgrammatically(controls);
}
