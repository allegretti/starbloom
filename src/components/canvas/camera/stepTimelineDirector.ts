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

export interface StepTimelineDirectorParams {
  spring: TimelineSpringState;
  positions: Map<string, THREE.Vector3>;
  computedTargetActions: TargetAction[];
  targetNodeIds: string[] | undefined;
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
  const { spring, positions, computedTargetActions, targetNodeIds, camera, controls, orthoCam, s, py, delta } = params;
  const target = controls.target!;

  if (positions.size > 0 && positions.size !== spring.graphPosSize) {
    spring.graphPosSize = positions.size;
    spring.graphCenter.copy(computeGraphCenter(positions));
  }

  const targetIds = spring.targetIds;
  targetIds.length = 0;
  for (let i = 0; i < computedTargetActions.length; i++) {
    targetIds.push(computedTargetActions[i]!.id);
  }
  if (targetIds.length === 0 && targetNodeIds) {
    for (let i = 0; i < targetNodeIds.length; i++) {
      targetIds.push(targetNodeIds[i]!);
    }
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
  const desiredClusterDist = Math.max(24, Math.min(46, clusterWorldRadius * 2.1 + 22));
  const ELEVATION_SLOPE = 0.36;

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

  // Gently ignore tiny zoom jitter (< 2.5 units) so small nearby commits don't pump zoom
  const effectiveDistDiff = Math.abs(distDiff) > 2.5 ? distDiff : 0;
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
