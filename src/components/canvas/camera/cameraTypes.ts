import * as THREE from 'three';
import type { TechConfig } from '@/config/techIcons';
import type { MinimapNodeData } from '@/components/dom/Minimap';
import { emit } from '@/lib/starbloomEvents';
import type { ForceNodeData } from '../NodeAtom';
import { setProgrammaticCamera } from '../physicsControl';

export interface CameraControlsLike {
  target?: THREE.Vector3;
  update?: () => void;
}

export type FocusPhase = 'idle' | 'flying-to-node' | 'tracking-node' | 'flying-to-overview' | 'flying-to-diff';

export interface CameraFlightState {
  phase: FocusPhase;
  progress: number;
  startTarget: THREE.Vector3;
  startCamPos: THREE.Vector3;
  desiredCamDir: THREE.Vector3;
  endTarget: THREE.Vector3;
  endCamPos: THREE.Vector3;
  flyTargetNodeId: string | null;
  flyTargetNodeIds: string[];
  startAngle: number;
  startElev: number;
  endElev: number;
  startDist: number;
  settledOnNewNode: boolean;
}

export interface TimelineSpringState {
  followPaused: boolean;
  playing: boolean;
  graphCenter: THREE.Vector3;
  targetVel: THREE.Vector3;
  angleVel: number;
  elevVel: number;
  distVel: number;
  graphPosSize: number;
  targetIds: string[];
  hasClustered: boolean;
}

export interface FramingBoundsCache {
  activeNodes: ForceNodeData[];
  s: number;
  py: number;
  fov: number;
  visWidth: number;
  height: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerWorldX: number;
  centerWorldY: number;
  centerWorldZ: number;
  maxDistNeeded: number;
}

export function createCameraFlightState(): CameraFlightState {
  return {
    phase: 'idle',
    progress: 0,
    startTarget: new THREE.Vector3(),
    startCamPos: new THREE.Vector3(),
    desiredCamDir: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    endCamPos: new THREE.Vector3(),
    flyTargetNodeId: null,
    flyTargetNodeIds: [],
    startAngle: 0,
    startElev: 0.25,
    endElev: 0.28,
    startDist: 25,
    settledOnNewNode: false,
  };
}

export function createTimelineSpringState(): TimelineSpringState {
  return {
    followPaused: false,
    playing: true,
    graphCenter: new THREE.Vector3(),
    targetVel: new THREE.Vector3(),
    angleVel: 0,
    elevVel: 0,
    distVel: 0,
    graphPosSize: -1,
    targetIds: [],
    hasClustered: false,
  };
}

export function resetTimelineVelocities(spring: TimelineSpringState): void {
  spring.targetVel.set(0, 0, 0);
  spring.angleVel = 0;
  spring.elevVel = 0;
  spring.distVel = 0;
}

export function clearFlightTarget(flight: CameraFlightState): void {
  flight.flyTargetNodeId = null;
  flight.flyTargetNodeIds = [];
  if (flight.phase === 'flying-to-node') {
    flight.phase = 'idle';
  }
}

export function updateControlsProgrammatically(controls: CameraControlsLike): void {
  if (typeof controls.update !== 'function') return;
  setProgrammaticCamera(true);
  try {
    controls.update();
  } finally {
    setProgrammaticCamera(false);
  }
}

export function broadcastCameraDistance(distance: number): void {
  emit('starbloom:cameradistance', { distance });
}

export function emitCameraUpdate(camera: THREE.Camera, target: THREE.Vector3): void {
  const isPersp = 'isPerspectiveCamera' in camera && Boolean((camera as THREE.PerspectiveCamera).isPerspectiveCamera);
  emit('starbloom:cameraupdate', {
    camX: camera.position.x,
    camY: camera.position.y,
    camZ: camera.position.z,
    targetX: target.x,
    targetY: target.y,
    targetZ: target.z,
    fov: isPersp ? (camera as THREE.PerspectiveCamera).fov : 45,
    aspect: isPersp ? (camera as THREE.PerspectiveCamera).aspect : 1.6,
  });
}

export function emitMinimapNodesSnapshot(
  visibleNodes: ForceNodeData[],
  positions: Map<string, THREE.Vector3>,
  scale: number | undefined,
  positionY: number | undefined,
  effectiveLayoutData: Record<string, TechConfig>,
): void {
  const s = scale ?? 0.5;
  const py = positionY ?? -4;
  const items: MinimapNodeData[] = [];

  for (let i = 0; i < visibleNodes.length; i++) {
    const node = visibleNodes[i];
    if (!node) continue;
    const pos = positions.get(node.id);
    if (!pos) continue;

    items.push({
      id: node.id,
      x: pos.x * s,
      y: py + pos.y * s,
      z: (pos.z ?? 0) * s,
      kind: node.kind ?? 'dep',
      label: node.label ?? node.id,
      scale: effectiveLayoutData[node.id]?.scale ?? 1,
    });
  }

  emit('starbloom:minimapnodes', { nodes: items });
}
