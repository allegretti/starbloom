import * as THREE from 'three';

export interface ActionCluster {
  center: THREE.Vector3;
  radius: number;
  memberIds: string[];
}

export interface AvatarGoalParams {
  clusterCenter: THREE.Vector3;
  clusterRadius: number;
  graphCenter: THREE.Vector3;
  cameraLocalPos: THREE.Vector3;
  targetPositions: THREE.Vector3[];
  slotIndex?: number;
}

const MIN_VIEW_ANGLE_RAD = (35 * Math.PI) / 180;
const COS_MIN_VIEW_ANGLE = Math.cos(MIN_VIEW_ANGLE_RAD);
const MIN_NODE_CLEARANCE = 3.5;

const scratchUp = new THREE.Vector3(0, 1, 0);
const scratchToCam = new THREE.Vector3();
const scratchOut = new THREE.Vector3();
const scratchLateral = new THREE.Vector3();
const scratchDir = new THREE.Vector3();
const scratchPush = new THREE.Vector3();

/**
 * Computes the centroid of all node positions in the graph (local coordinates).
 */
export function computeGraphCenter(positions: Map<string, THREE.Vector3>): THREE.Vector3 {
  const center = new THREE.Vector3();
  if (positions.size === 0) return center;
  positions.forEach((pos) => {
    center.add(pos);
  });
  center.divideScalar(positions.size);
  return center;
}

/**
 * Selects a robust spatial cluster around the medoid of up to 24 target nodes,
 * ignoring distant outlier files so the centroid stays focused on the active area.
 */
export function computeActionCluster(
  targetIds: string[],
  positions: Map<string, THREE.Vector3>,
  maxClusterSize = 8,
): ActionCluster | null {
  const candidates: Array<{ id: string; pos: THREE.Vector3 }> = [];
  for (let i = 0; i < targetIds.length && candidates.length < 24; i++) {
    const id = targetIds[i];
    if (!id) continue;
    const pos = positions.get(id);
    if (!pos) continue;
    candidates.push({ id, pos });
  }

  if (candidates.length === 0) return null;

  if (candidates.length === 1) {
    return {
      center: candidates[0]!.pos.clone(),
      radius: 1.5,
      memberIds: [candidates[0]!.id],
    };
  }

  // Pick medoid (point minimizing total distance to all candidates)
  let medoidIdx = 0;
  let bestSum = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    let sum = 0;
    const pi = candidates[i]!.pos;
    for (let j = 0; j < candidates.length; j++) {
      if (i !== j) sum += pi.distanceTo(candidates[j]!.pos);
    }
    if (sum < bestSum) {
      bestSum = sum;
      medoidIdx = i;
    }
  }

  const medoidPos = candidates[medoidIdx]!.pos;
  const sorted = candidates
    .map((c) => ({ ...c, dist: c.pos.distanceToSquared(medoidPos) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, Math.max(1, maxClusterSize));

  const center = new THREE.Vector3();
  const memberIds: string[] = [];
  for (const item of sorted) {
    center.add(item.pos);
    memberIds.push(item.id);
  }
  center.divideScalar(sorted.length);

  let maxDist = 0;
  for (const item of sorted) {
    const d = item.pos.distanceTo(center);
    if (d > maxDist) maxDist = d;
  }

  return {
    center,
    radius: Math.max(1.5, Math.min(18, maxDist)),
    memberIds,
  };
}

/**
 * Computes a fair, visible vantage point beside the target cluster so the avatar
 * never occludes the target node from the camera and laser beams are seen at a clear angle.
 */
export function computeAvatarGoalPosition({
  clusterCenter,
  clusterRadius,
  graphCenter,
  cameraLocalPos,
  targetPositions,
  slotIndex = 0,
}: AvatarGoalParams): THREE.Vector3 {
  scratchOut.subVectors(clusterCenter, graphCenter);
  if (scratchOut.lengthSq() < 0.001) {
    scratchOut.set(0, 0.2, 1);
  }
  scratchOut.normalize();

  scratchToCam.subVectors(cameraLocalPos, clusterCenter);
  if (scratchToCam.lengthSq() < 0.001) {
    scratchToCam.set(0, 0.3, 1);
  }
  scratchToCam.normalize();

  // Compute lateral axis perpendicular to the camera viewing line
  scratchLateral.crossVectors(scratchUp, scratchToCam);
  if (scratchLateral.lengthSq() < 0.001) {
    scratchLateral.set(1, 0, 0);
  } else {
    scratchLateral.normalize();
  }

  // Choose the lateral side aligned with outward direction, or alternate for secondary authors
  if (slotIndex > 0) {
    if (slotIndex % 2 === 1) scratchLateral.negate();
  } else if (scratchLateral.dot(scratchOut) < 0) {
    scratchLateral.negate();
  }

  // Blend lateral + outward + forward camera bias + slight elevation so avatars stay clearly in front of nodes
  scratchDir
    .copy(scratchLateral)
    .multiplyScalar(0.85)
    .addScaledVector(scratchOut, 0.35)
    .addScaledVector(scratchToCam, 0.62);
  scratchDir.y += 0.22;
  if (scratchDir.lengthSq() < 0.001) {
    scratchDir.copy(scratchLateral);
  }
  scratchDir.normalize();

  // Guarantee a minimum viewing angle from the camera-to-cluster line of sight so
  // the avatar doesn't sit directly in front of the target node.
  const dotCam = scratchDir.dot(scratchToCam);
  if (dotCam > COS_MIN_VIEW_ANGLE) {
    // Project out the parallel component and recombine at exact MIN_VIEW_ANGLE
    scratchPush.copy(scratchDir).addScaledVector(scratchToCam, -dotCam);
    if (scratchPush.lengthSq() < 0.001) {
      scratchPush.copy(scratchLateral);
    }
    scratchPush.normalize();
    scratchDir
      .copy(scratchToCam)
      .multiplyScalar(COS_MIN_VIEW_ANGLE)
      .addScaledVector(scratchPush, Math.sin(MIN_VIEW_ANGLE_RAD))
      .normalize();
  }

  const standoffDist = Math.max(5.2, Math.min(9.5, clusterRadius + 4.8));
  const goal = clusterCenter.clone().addScaledVector(scratchDir, standoffDist);

  // Enforce minimum clearance from all active target nodes in the cluster
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < targetPositions.length; i++) {
      const nodePos = targetPositions[i];
      if (!nodePos) continue;
      scratchPush.subVectors(goal, nodePos);
      const dist = scratchPush.length();
      if (dist < MIN_NODE_CLEARANCE) {
        if (dist < 0.001) {
          scratchPush.copy(scratchDir);
        } else {
          scratchPush.divideScalar(dist);
        }
        goal.copy(nodePos).addScaledVector(scratchPush, MIN_NODE_CLEARANCE + 0.1);
      }
    }
  }

  return goal;
}
