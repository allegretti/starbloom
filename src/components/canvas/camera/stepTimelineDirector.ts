import * as THREE from 'three';
import { computeActionCluster, computeGraphCenter } from '@/lib/graphHull';
import { prefersReducedMotion } from '@/lib/motion';
import { VIRTUAL_ORTHO_CONSTANT } from '../Scene';
import type { TargetAction } from '../UserParticles';
import {
  broadcastCameraDistance,
  resetTimelineVelocities,
  updateControlsProgrammatically,
  type CameraControlsLike,
  type TimelineSpringState,
} from './cameraTypes';

const scratchCluster = new THREE.Vector3();
const scratchSeenIds = new Set<string>();

export interface StepTimelineDirectorParams {
  spring: TimelineSpringState;
  positions: Map<string, THREE.Vector3>;
  computedTargetActions: TargetAction[];
  targetNodeIds: string[] | undefined;
  activeLaserNodeIdsRef?: { current: Set<string> };
  camera: THREE.Camera;
  controls: CameraControlsLike;
  orthoCam: THREE.OrthographicCamera | null;
  s: number;
  py: number;
  delta: number;
}

/**
 * Runs one frame of the Timeline camera director (critically damped springs + deadband).
 * Returns `true` when timeline framing claimed the frame and caller should return.
 */
export function stepTimelineDirector(params: StepTimelineDirectorParams): boolean {
  const {
    spring,
    positions,
    computedTargetActions,
    targetNodeIds,
    activeLaserNodeIdsRef,
    camera,
    controls,
    orthoCam,
    s,
    py,
    delta,
  } = params;
  const target = controls.target!;

  if (positions.size > 0 && positions.size !== spring.graphPosSize) {
    spring.graphPosSize = positions.size;
    spring.graphCenter.copy(computeGraphCenter(positions));
  }

  const targetIds = spring.targetIds;
  targetIds.length = 0;
  scratchSeenIds.clear();
  for (let i = 0; i < computedTargetActions.length; i++) {
    const id = computedTargetActions[i]!.id;
    if (!scratchSeenIds.has(id)) {
      scratchSeenIds.add(id);
      targetIds.push(id);
    }
  }
  if (targetIds.length === 0 && targetNodeIds) {
    for (let i = 0; i < targetNodeIds.length; i++) {
      const id = targetNodeIds[i]!;
      if (!scratchSeenIds.has(id)) {
        scratchSeenIds.add(id);
        targetIds.push(id);
      }
    }
  }
  if (activeLaserNodeIdsRef) {
    activeLaserNodeIdsRef.current.forEach((id) => {
      if (!scratchSeenIds.has(id)) {
        scratchSeenIds.add(id);
        targetIds.push(id);
      }
    });
  }

  const cluster = computeActionCluster(targetIds, positions);
  if (!cluster) {
    return spring.hasClustered;
  }

  spring.hasClustered = true;

  const clusterWorldX = cluster.center.x * s;
  const clusterWorldY = py + cluster.center.y * s;
  const clusterWorldZ = (cluster.center.z ?? 0) * s;
  const graphWorldX = spring.graphCenter.x * s;
  const graphWorldZ = (spring.graphCenter.z ?? 0) * s;
  const clusterWorldRadius = cluster.radius * s;

  let outX = clusterWorldX - graphWorldX;
  let outZ = clusterWorldZ - graphWorldZ;
  if (Math.hypot(outX, outZ) < 0.05) {
    outX = camera.position.x - target.x;
    outZ = camera.position.z - target.z;
    if (Math.hypot(outX, outZ) < 0.05) {
      outX = 0;
      outZ = 1;
    }
  }

  const desiredAngle = Math.atan2(outX, outZ);
  const ELEVATION_SLOPE = 0.36;
  const sinA = Math.sin(desiredAngle);
  const cosA = Math.cos(desiredAngle);
  const sinE = ELEVATION_SLOPE;
  const cosE = Math.sqrt(1 - sinE * sinE);

  const perspCam = camera as THREE.PerspectiveCamera;
  const isPersp = !orthoCam && typeof perspCam.fov === 'number' && perspCam.fov > 0;
  const fovRad = isPersp ? THREE.MathUtils.degToRad(perspCam.fov) : THREE.MathUtils.degToRad(50);
  const aspect = typeof perspCam.aspect === 'number' && perspCam.aspect > 0 ? perspCam.aspect : 1.6;
  const tanHalfV = Math.tan(fovRad * 0.5);
  const tanHalfH = tanHalfV * aspect;

  let requiredDist = 0;
  let maxProjRight = 0;
  let maxProjUp = 0;
  for (let i = 0; i < targetIds.length; i++) {
    const p = positions.get(targetIds[i]!);
    if (!p) continue;
    const dx = p.x * s - clusterWorldX;
    const dy = py + p.y * s - clusterWorldY;
    const dz = (p.z ?? 0) * s - clusterWorldZ;

    // Project node offset onto desired camera right/up/toward-camera axes
    const projRight = Math.abs(dx * cosA - dz * sinA);
    const projUp = Math.abs(-dx * sinA * sinE + dy * cosE - dz * cosA * sinE);
    const projTowardCam = Math.max(0, dx * sinA * cosE + dy * sinE + dz * cosA * cosE);

    if (projRight > maxProjRight) maxProjRight = projRight;
    if (projUp > maxProjUp) maxProjUp = projUp;

    if (isPersp) {
      const dH = (projRight * 1.12) / Math.max(0.15, tanHalfH) + projTowardCam;
      const dV = (projUp * 1.18) / Math.max(0.15, tanHalfV) + projTowardCam;
      if (dH > requiredDist) requiredDist = dH;
      if (dV > requiredDist) requiredDist = dV;
    }
  }

  if (!isPersp) {
    requiredDist = Math.max(maxProjUp * 2.1 + 16, (maxProjRight / Math.max(0.5, aspect)) * 2.1 + 16);
  }

  const desiredClusterDist = Math.max(22, Math.min(90, Math.max(requiredDist + 8, clusterWorldRadius * 0.9 + 20)));

  scratchCluster.set(clusterWorldX, clusterWorldY, clusterWorldZ);

  if (prefersReducedMotion()) {
    target.copy(scratchCluster);
    const posDist = orthoCam ? Math.max(1, camera.position.distanceTo(target)) : desiredClusterDist;
    const horizFactor = Math.sqrt(1 - ELEVATION_SLOPE * ELEVATION_SLOPE);
    const hDist = posDist * horizFactor;
    camera.position.set(
      target.x + Math.sin(desiredAngle) * hDist,
      target.y + posDist * ELEVATION_SLOPE,
      target.z + Math.cos(desiredAngle) * hDist,
    );
    camera.lookAt(target);

    if (orthoCam) {
      orthoCam.zoom = Math.max(2, VIRTUAL_ORTHO_CONSTANT / desiredClusterDist);
      orthoCam.updateProjectionMatrix();
    }

    updateControlsProgrammatically(controls);
    broadcastCameraDistance(desiredClusterDist);
    return true;
  }

  const dt = Math.min(delta, 0.05);
  const zeta = 1.0;

  const dx = camera.position.x - target.x;
  const dy = camera.position.y - target.y;
  const dz = camera.position.z - target.z;
  const curHoriz = Math.hypot(dx, dz);
  const curAngle = curHoriz > 0.01 ? Math.atan2(dx, dz) : desiredAngle;

  let angleDiff = desiredAngle - curAngle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  const desiredElevAngle = Math.asin(ELEVATION_SLOPE);
  const curElevAngle = Math.atan2(dy, Math.max(0.01, curHoriz));
  const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
  const distDiff = desiredClusterDist - curDist;

  const targetErrSq =
    (scratchCluster.x - target.x) * (scratchCluster.x - target.x) +
    (scratchCluster.y - target.y) * (scratchCluster.y - target.y) +
    (scratchCluster.z - target.z) * (scratchCluster.z - target.z);

  // Deadband: once converged, stop mutating camera/OrbitControls so damping never
  // introduces perpetual micro-oscillations after the last commit finishes.
  if (
    targetErrSq < 0.002 &&
    Math.abs(angleDiff) < 0.004 &&
    Math.abs(desiredElevAngle - curElevAngle) < 0.004 &&
    Math.abs(distDiff) < 0.15
  ) {
    resetTimelineVelocities(spring);
    return true;
  }

  const omegaT = 2.4;
  const targetVel = spring.targetVel;
  const dampT = 2 * zeta * omegaT;
  const stiffT = omegaT * omegaT;
  targetVel.x += ((scratchCluster.x - target.x) * stiffT - targetVel.x * dampT) * dt;
  targetVel.y += ((scratchCluster.y - target.y) * stiffT - targetVel.y * dampT) * dt;
  targetVel.z += ((scratchCluster.z - target.z) * stiffT - targetVel.z * dampT) * dt;
  target.x += targetVel.x * dt;
  target.y += targetVel.y * dt;
  target.z += targetVel.z * dt;

  const omegaA = 1.8;
  const accelA = angleDiff * (omegaA * omegaA) - spring.angleVel * (2 * zeta * omegaA);
  spring.angleVel = THREE.MathUtils.clamp(spring.angleVel + accelA * dt, -2.0, 2.0);
  const nextAngle = curAngle + spring.angleVel * dt;

  const omegaE = 2.0;
  const accelE = (desiredElevAngle - curElevAngle) * (omegaE * omegaE) - spring.elevVel * (2 * zeta * omegaE);
  spring.elevVel += accelE * dt;
  const nextElevAngle = THREE.MathUtils.clamp(curElevAngle + spring.elevVel * dt, -0.35, 1.25);

  // Zoom out responsively so no active laser node clips outside the screen,
  // while keeping a wider hysteresis band when zooming back in to prevent pumping.
  const effectiveDistDiff = distDiff > 1.0 || distDiff < -2.5 ? distDiff : 0;
  const omegaD = 1.8;
  const accelD = effectiveDistDiff * (omegaD * omegaD) - spring.distVel * (2 * zeta * omegaD);
  spring.distVel += accelD * dt;
  if (effectiveDistDiff === 0 && Math.abs(spring.distVel) < 0.05) {
    spring.distVel = 0;
  }
  const nextDist = Math.max(6, curDist + spring.distVel * dt);

  const posDist = orthoCam ? Math.max(1, camera.position.distanceTo(target)) : nextDist;
  const hDist = posDist * Math.cos(nextElevAngle);
  camera.position.set(
    target.x + Math.sin(nextAngle) * hDist,
    target.y + posDist * Math.sin(nextElevAngle),
    target.z + Math.cos(nextAngle) * hDist,
  );
  camera.lookAt(target);

  if (orthoCam) {
    orthoCam.zoom = Math.max(2, VIRTUAL_ORTHO_CONSTANT / nextDist);
    orthoCam.updateProjectionMatrix();
  }

  updateControlsProgrammatically(controls);
  broadcastCameraDistance(nextDist);
  return true;
}
