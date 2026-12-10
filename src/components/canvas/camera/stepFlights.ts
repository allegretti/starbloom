import * as THREE from 'three';
import type { TechConfig } from '@/config/techIcons';
import { computeActionCluster, computeGraphCenter } from '@/lib/graphHull';
import type { FlyToNodeDetail } from '@/lib/starbloomEvents';
import { VIRTUAL_ORTHO_CONSTANT } from '../Scene';
import { calculateFocusDistance, easeInOutQuint } from '../cameraMath';
import {
  broadcastCameraDistance,
  updateControlsProgrammatically,
  type CameraControlsLike,
  type CameraFlightState,
} from './cameraTypes';

const scratchDir = new THREE.Vector3();

function computeSafeCamDirection(fromPos: THREE.Vector3, toTarget: THREE.Vector3, out: THREE.Vector3): void {
  out.subVectors(fromPos, toTarget).normalize();
  if (out.lengthSq() < 0.001) out.set(0, 0.35, 1).normalize();
  out.y = Math.max(0.12, Math.min(0.45, out.y));
  out.normalize();
}

export function initSelectedNodeFlight(
  flight: CameraFlightState,
  controls: CameraControlsLike,
  camera: THREE.Camera,
): void {
  if (!controls.target) return;
  flight.startTarget.copy(controls.target);
  flight.startCamPos.copy(camera.position);

  const isOrtho =
    'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);
  if (isOrtho) {
    flight.desiredCamDir.set(0, 0, 1);
  } else {
    computeSafeCamDirection(camera.position, controls.target, flight.desiredCamDir);
  }

  flight.progress = 0;
  flight.phase = 'flying-to-node';
}

export function initTrackingNodeFromView(
  flight: CameraFlightState,
  controls: CameraControlsLike,
  camera: THREE.Camera,
): void {
  if (!controls.target) return;
  flight.phase = 'tracking-node';
  flight.progress = 0;
  flight.startTarget.copy(controls.target);
  flight.startCamPos.copy(camera.position);
  computeSafeCamDirection(camera.position, controls.target, flight.desiredCamDir);
}

export function initOrbitalClusterFlight(
  flight: CameraFlightState,
  controls: CameraControlsLike,
  camera: THREE.Camera,
  detail: FlyToNodeDetail,
  positions: Map<string, THREE.Vector3>,
): boolean {
  if (!controls.target) return false;
  const ids = detail.nodeIds && detail.nodeIds.length > 0 ? detail.nodeIds : [detail.nodeId];
  const cluster = computeActionCluster(ids, positions);
  if (!cluster) return false;

  const curTarget = controls.target;
  flight.startTarget.copy(curTarget);
  flight.startCamPos.copy(camera.position);

  const startDx = camera.position.x - curTarget.x;
  const startDy = camera.position.y - curTarget.y;
  const startDz = camera.position.z - curTarget.z;
  const startHoriz = Math.hypot(startDx, startDz);

  flight.startDist = Math.max(1, Math.hypot(startDx, startDy, startDz));
  flight.startAngle = startHoriz > 0.01 ? Math.atan2(startDx, startDz) : 0;
  flight.startElev = Math.atan2(startDy, Math.max(0.01, startHoriz));
  flight.endElev = Math.max(0.18, Math.min(0.42, flight.startElev));

  flight.flyTargetNodeId = detail.nodeId;
  flight.flyTargetNodeIds = ids;
  flight.settledOnNewNode = false;
  flight.progress = 0;
  flight.phase = 'flying-to-node';
  return true;
}

export function initDiffSubgraphFlight(
  flight: CameraFlightState,
  controls: CameraControlsLike,
  camera: THREE.Camera,
  layerIds: string[],
  positions: Map<string, THREE.Vector3>,
  scale: number | undefined,
  positionY: number | undefined,
): { centerX: number; centerY: number; centerZ: number; desiredDist: number } | null {
  if (!controls.target || layerIds.length === 0) return null;

  const s = scale ?? 0.5;
  const py = positionY ?? -4;
  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;
  let minZ = Infinity,
    maxZ = -Infinity;
  let count = 0;

  for (let i = 0; i < layerIds.length; i++) {
    const id = layerIds[i];
    if (!id) continue;
    const pos = positions.get(id);
    if (!pos) continue;
    const wx = pos.x * s;
    const wy = py + pos.y * s;
    const wz = (pos.z ?? 0) * s;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
    count++;
  }

  if (count === 0 || minX === Infinity) return null;

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 8);
  const desiredDist = Math.max(14, Math.min(180, maxSpan * 1.5 + 8));

  flight.startTarget.copy(controls.target);
  flight.startCamPos.copy(camera.position);
  flight.endTarget.set(centerX, centerY, centerZ);

  scratchDir.subVectors(camera.position, flight.endTarget).normalize();
  if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.3, 1).normalize();
  scratchDir.y = Math.max(0.12, Math.min(0.45, scratchDir.y));
  scratchDir.normalize();

  flight.endCamPos.copy(flight.endTarget).addScaledVector(scratchDir, desiredDist);
  flight.progress = 0;
  flight.phase = 'flying-to-diff';

  return { centerX, centerY, centerZ, desiredDist };
}

function getCurrentCameraDistance(
  camera: THREE.Camera,
  target: THREE.Vector3,
  orthoCam: THREE.OrthographicCamera | null,
): number {
  return orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
}

function applyOrthoEndOffset(
  endTarget: THREE.Vector3,
  startCamPos: THREE.Vector3,
  startTarget: THREE.Vector3,
  endCamPos: THREE.Vector3,
): void {
  scratchDir.subVectors(startCamPos, startTarget);
  if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 80);
  endCamPos.copy(endTarget).add(scratchDir);
}

function stepSelectedNodeFlight(
  flight: CameraFlightState,
  camera: THREE.Camera,
  controls: CameraControlsLike,
  orthoCam: THREE.OrthographicCamera | null,
  selectedId: string,
  positions: Map<string, THREE.Vector3>,
  nodeScales: Map<string, number>,
  rawLayoutData: Record<string, TechConfig>,
  s: number,
  py: number,
  ease: number,
  t: number,
): void {
  const target = controls.target!;
  const pos = positions.get(selectedId);
  if (!pos) return;

  flight.endTarget.set(pos.x * s, py + pos.y * s, (pos.z ?? 0) * s);
  if (orthoCam) {
    applyOrthoEndOffset(flight.endTarget, flight.startCamPos, flight.startTarget, flight.endCamPos);
  } else {
    const nodeScale = nodeScales.get(selectedId) ?? rawLayoutData[selectedId]?.scale ?? 1;
    const focalDist = calculateFocusDistance(nodeScale);
    flight.endCamPos.copy(flight.endTarget).addScaledVector(flight.desiredCamDir, focalDist);
  }

  target.lerpVectors(flight.startTarget, flight.endTarget, ease);
  camera.position.lerpVectors(flight.startCamPos, flight.endCamPos, ease);
  updateControlsProgrammatically(controls);
  broadcastCameraDistance(getCurrentCameraDistance(camera, target, orthoCam));

  if (t >= 1) {
    flight.phase = 'tracking-node';
  }
}

function stepOrbitalClusterFlight(
  flight: CameraFlightState,
  camera: THREE.Camera,
  controls: CameraControlsLike,
  orthoCam: THREE.OrthographicCamera | null,
  activeFlightNodeId: string,
  positions: Map<string, THREE.Vector3>,
  nodeScales: Map<string, number>,
  rawLayoutData: Record<string, TechConfig>,
  s: number,
  py: number,
  ease: number,
  t: number,
): void {
  const target = controls.target!;
  const targetIds = flight.flyTargetNodeIds.length > 0 ? flight.flyTargetNodeIds : [activeFlightNodeId];
  const cluster = computeActionCluster(targetIds, positions);
  if (!cluster) {
    flight.flyTargetNodeId = null;
    flight.flyTargetNodeIds = [];
    flight.phase = 'idle';
    return;
  }

  const graphCenter = computeGraphCenter(positions);
  const clusterWorldX = cluster.center.x * s;
  const clusterWorldY = py + cluster.center.y * s;
  const clusterWorldZ = (cluster.center.z ?? 0) * s;

  flight.endTarget.set(clusterWorldX, clusterWorldY, clusterWorldZ);

  let outX = clusterWorldX - graphCenter.x * s;
  let outZ = clusterWorldZ - (graphCenter.z ?? 0) * s;
  if (Math.hypot(outX, outZ) < 0.05) {
    outX = flight.startCamPos.x - flight.startTarget.x;
    outZ = flight.startCamPos.z - flight.startTarget.z;
    if (Math.hypot(outX, outZ) < 0.05) {
      outX = 0;
      outZ = 1;
    }
  }

  const desiredAngle = Math.atan2(outX, outZ);
  let angleDelta = desiredAngle - flight.startAngle;
  while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
  while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
  const endAngle = flight.startAngle + angleDelta;

  const singleNodeScale = nodeScales.get(activeFlightNodeId) ?? rawLayoutData[activeFlightNodeId]?.scale ?? 1;
  const endDist =
    targetIds.length <= 1
      ? calculateFocusDistance(singleNodeScale)
      : Math.max(14, Math.min(44, cluster.radius * s * 2.1 + 16));

  target.lerpVectors(flight.startTarget, flight.endTarget, ease);

  if (orthoCam) {
    scratchDir.subVectors(flight.startCamPos, flight.startTarget);
    if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 80);
    camera.position.copy(target).add(scratchDir);
  } else {
    const curAngle = THREE.MathUtils.lerp(flight.startAngle, endAngle, ease);
    const curElev = THREE.MathUtils.lerp(flight.startElev, flight.endElev, ease);
    const curDist = THREE.MathUtils.lerp(flight.startDist, endDist, ease);
    const hDist = curDist * Math.cos(curElev);
    camera.position.set(
      target.x + Math.sin(curAngle) * hDist,
      target.y + curDist * Math.sin(curElev),
      target.z + Math.cos(curAngle) * hDist,
    );
    camera.lookAt(target);
  }

  updateControlsProgrammatically(controls);
  broadcastCameraDistance(getCurrentCameraDistance(camera, target, orthoCam));

  if (t >= 1) {
    flight.flyTargetNodeId = null;
    flight.flyTargetNodeIds = [];
    flight.phase = 'idle';
    flight.settledOnNewNode = true;
  }
}

export interface StepFlightParams {
  flight: CameraFlightState;
  camera: THREE.Camera;
  controls: CameraControlsLike;
  orthoCam: THREE.OrthographicCamera | null;
  delta: number;
  focusFlightDuration: number;
  userInteracted: boolean;
  selectedId: string | null;
  positions: Map<string, THREE.Vector3>;
  nodeScales: Map<string, number>;
  rawLayoutData: Record<string, TechConfig>;
  s: number;
  py: number;
  centerWorldX: number;
  centerWorldY: number;
  centerWorldZ: number;
  desiredDistance: number;
}

/**
 * Steps active camera flight or selected-node lockstep tracking.
 * Returns `true` if a flight or tracking mode owned the frame and caller should return.
 */
export function stepFlightOrTracking(params: StepFlightParams): boolean {
  const {
    flight,
    camera,
    controls,
    orthoCam,
    delta,
    focusFlightDuration,
    userInteracted,
    selectedId,
    positions,
    nodeScales,
    rawLayoutData,
    s,
    py,
    centerWorldX,
    centerWorldY,
    centerWorldZ,
    desiredDistance,
  } = params;
  const target = controls.target!;

  const activeFlightNodeId = selectedId ?? flight.flyTargetNodeId;
  if (flight.phase === 'flying-to-node' && activeFlightNodeId) {
    const isSelectedFlight = selectedId !== null;
    if (userInteracted) {
      if (isSelectedFlight) {
        flight.phase = 'tracking-node';
      } else {
        flight.flyTargetNodeId = null;
        flight.flyTargetNodeIds = [];
        flight.phase = 'idle';
        return true;
      }
    }

    flight.progress = Math.min(1, flight.progress + delta / focusFlightDuration);
    const t = flight.progress;
    const ease = easeInOutQuint(t);

    if (isSelectedFlight) {
      stepSelectedNodeFlight(
        flight,
        camera,
        controls,
        orthoCam,
        selectedId,
        positions,
        nodeScales,
        rawLayoutData,
        s,
        py,
        ease,
        t,
      );
    } else {
      stepOrbitalClusterFlight(
        flight,
        camera,
        controls,
        orthoCam,
        activeFlightNodeId,
        positions,
        nodeScales,
        rawLayoutData,
        s,
        py,
        ease,
        t,
      );
    }
    return true;
  }

  if (flight.phase === 'flying-to-overview') {
    if (userInteracted) {
      flight.phase = 'idle';
      return true;
    }

    flight.progress = Math.min(1, flight.progress + delta / 1.8);
    const t = flight.progress;
    const ease = easeInOutQuint(t);

    flight.endTarget.set(centerWorldX, centerWorldY, centerWorldZ);
    if (orthoCam) {
      applyOrthoEndOffset(flight.endTarget, flight.startCamPos, flight.startTarget, flight.endCamPos);
    } else {
      scratchDir.subVectors(camera.position, flight.endTarget).normalize();
      if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.2, 1).normalize();
      flight.endCamPos.copy(flight.endTarget).addScaledVector(scratchDir, desiredDistance);
    }

    target.lerpVectors(flight.startTarget, flight.endTarget, ease);
    camera.position.lerpVectors(flight.startCamPos, flight.endCamPos, ease);
    updateControlsProgrammatically(controls);
    broadcastCameraDistance(getCurrentCameraDistance(camera, target, orthoCam));

    if (t >= 1) flight.phase = 'idle';
    return true;
  }

  if (flight.phase === 'flying-to-diff') {
    if (userInteracted) {
      flight.phase = 'idle';
      return true;
    }

    flight.progress = Math.min(1, flight.progress + delta / 1.3);
    const t = flight.progress;
    const ease = easeInOutQuint(t);

    target.lerpVectors(flight.startTarget, flight.endTarget, ease);
    camera.position.lerpVectors(flight.startCamPos, flight.endCamPos, ease);
    updateControlsProgrammatically(controls);
    broadcastCameraDistance(getCurrentCameraDistance(camera, target, orthoCam));

    if (t >= 1) flight.phase = 'idle';
    return true;
  }

  if (selectedId && (flight.phase === 'tracking-node' || flight.phase === 'idle')) {
    const pos = positions.get(selectedId);
    if (pos) {
      const wx = pos.x * s;
      const wy = py + pos.y * s;
      const wz = (pos.z ?? 0) * s;

      const shiftX = wx - target.x;
      const shiftY = wy - target.y;
      const shiftZ = wz - target.z;

      if (Math.abs(shiftX) > 1e-4 || Math.abs(shiftY) > 1e-4 || Math.abs(shiftZ) > 1e-4) {
        target.set(wx, wy, wz);
        camera.position.x += shiftX;
        camera.position.y += shiftY;
        camera.position.z += shiftZ;
        updateControlsProgrammatically(controls);
        broadcastCameraDistance(getCurrentCameraDistance(camera, target, orthoCam));
      }
    }
    return true;
  }

  return false;
}
