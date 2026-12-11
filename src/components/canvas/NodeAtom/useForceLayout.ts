import { useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import {
  FORCE_MIN_DIST,
  accumulateCenterAndBoundsForces,
  accumulateRepulsionForces,
  accumulateSpringForces,
  integrateAndCheckSettle,
  prewarmForceLayout,
  seedNodePositions,
  syncActiveNodeReveals,
  type ForceLink,
  type ForceNodeData,
  type ForcePhysicsParams,
} from './forceLayoutMath';

export type { ForceNodeData, ForceLink };

interface ForceLayoutConfig {
  repulsionStrength?: number;
  springStrength?: number;
  springRestLength?: number;
  damping?: number;
  centerForce?: number;
  yCenterForce?: number;
  sproutStrength?: number;
  activeIds?: Set<string> | null;
  boxContained?: boolean;
  boxSize?: number;
  fastPhysics?: boolean;
  /**
   * Keeps the simulation asleep when the node set changes (after the first
   * population) and seeds new nodes deterministically around their parent.
   */
  stableLayout?: boolean;
  /**
   * Pre-settles and immediately freezes the initial layout (e.g. when starting
   * timeline playback mid-history on a filtered date range with no initial bloom).
   */
  freezeInitialLayout?: boolean;
  /**
   * Incremented when switching to a brand new pre-built window baseline so old
   * layout positions are cleared and re-settled off-screen rather than keeping
   * an unrelated initial layout.
   */
  layoutResetKey?: number;
}

export interface ForceLayoutResult {
  positions: Map<string, THREE.Vector3>;
  velocities: Map<string, THREE.Vector3>;
  update: (delta: number) => void;
  reset: () => void;
  freeze: () => void;
  unfreeze: () => void;
  isFrozen: () => boolean;
  pulse: (intensity?: number) => void;
  triggerSprout: () => void;
}

const sproutScratch = new THREE.Vector3();

/** Runs the 3D force-directed physics layout with auto-freeze settling. */
export function useForceLayout(
  nodes: Map<string, ForceNodeData>,
  links: Array<ForceLink>,
  config: ForceLayoutConfig = {},
): ForceLayoutResult {
  const {
    repulsionStrength = 40,
    springStrength = 0.5,
    springRestLength = 5,
    damping = 0.92,
    centerForce = 0.02,
    yCenterForce = 0.15,
    sproutStrength = 1.6,
    activeIds: activeIdsProp = null,
    boxContained = false,
    boxSize = 150,
    fastPhysics = false,
    stableLayout = false,
    freezeInitialLayout = false,
    layoutResetKey,
  } = config;

  const positionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const velocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const forcesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const isFrozenRef = useRef<boolean>(false);
  const nodesKeyRef = useRef<string>('');
  const prevLayoutResetKeyRef = useRef<number | undefined>(layoutResetKey);
  const activeIdsRef = useRef<Set<string> | null>(activeIdsProp);
  activeIdsRef.current = activeIdsProp;
  const prevActiveIdsRef = useRef<Set<string>>(new Set());
  const settledFramesRef = useRef<Map<string, number>>(new Map());
  const prevVelocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());

  const mapsRef = useRef({
    positions: positionsRef.current,
    velocities: velocitiesRef.current,
    forces: forcesRef.current,
    settledFrames: settledFramesRef.current,
    prevVelocities: prevVelocitiesRef.current,
  });

  const nodesKey = useMemo(() => Array.from(nodes.keys()).sort().join(','), [nodes]);
  const nodesArray = useMemo(() => Array.from(nodes.values()), [nodes]);

  const nodeDegrees = useMemo(() => {
    const degrees = new Map<string, number>();
    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      degrees.set(link.source, (degrees.get(link.source) ?? 0) + 1);
      degrees.set(link.target, (degrees.get(link.target) ?? 0) + 1);
    }
    return degrees;
  }, [links]);

  const parentToChildren = useMemo(() => {
    const map = new Map<string, string[]>();
    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      const list = map.get(link.source);
      if (list) list.push(link.target);
      else map.set(link.source, [link.target]);
    }
    return map;
  }, [links]);

  const nodeCount = Math.max(1, nodesArray.length);
  const scaleFactor = Math.max(1, Math.sqrt(nodeCount / 18));
  const physicsParams: ForcePhysicsParams = {
    repulsionStrength,
    springStrength,
    springRestLength,
    damping,
    centerForce,
    yCenterForce,
    sproutStrength,
    boxContained,
    boxSize,
    fastPhysics,
    stableLayout,
    scaleFactor,
    effectiveMinDist: Math.max(FORCE_MIN_DIST, 3.2 * Math.pow(scaleFactor, 0.2)),
    effectiveRepulsion: repulsionStrength * Math.max(1, Math.pow(scaleFactor, 0.35)),
    effectiveCenterForce: centerForce / Math.max(1, Math.pow(scaleFactor, 0.3)),
    effectiveYCenterForce: yCenterForce / Math.max(1, Math.pow(scaleFactor, 0.3)),
    currentBoxXZ: boxSize,
    currentBoxY: boxSize * 0.75,
  };

  if (layoutResetKey !== prevLayoutResetKeyRef.current) {
    prevLayoutResetKeyRef.current = layoutResetKey;
    if (freezeInitialLayout) {
      mapsRef.current.positions.clear();
      mapsRef.current.velocities.clear();
      mapsRef.current.forces.clear();
      mapsRef.current.settledFrames.clear();
      mapsRef.current.prevVelocities.clear();
      nodesKeyRef.current = '';
    }
  }

  if (nodesKeyRef.current !== nodesKey) {
    nodesKeyRef.current = nodesKey;
    const { keepLayout } = seedNodePositions(nodes, nodesArray, mapsRef.current, stableLayout, scaleFactor);

    if (!keepLayout) {
      settledFramesRef.current.clear();
    }
    prevVelocitiesRef.current.clear();

    if ((fastPhysics || stableLayout) && nodesArray.length > 2 && !keepLayout) {
      prewarmForceLayout(nodesArray, links, nodeDegrees, mapsRef.current, physicsParams, freezeInitialLayout ? 90 : 22);
    }

    isFrozenRef.current = Boolean(freezeInitialLayout && stableLayout);
  }

  const activePosListRef = useRef<THREE.Vector3[]>([]);
  const activeForceListRef = useRef<THREE.Vector3[]>([]);
  const activeSleepListRef = useRef<boolean[]>([]);

  const update = (_delta: number) => {
    if (isFrozenRef.current) return;

    const activeIds = activeIdsRef.current;
    const maps = mapsRef.current;

    if (activeIds && !stableLayout) {
      syncActiveNodeReveals(nodesArray, activeIds, prevActiveIdsRef.current, maps, sproutStrength);
    }

    const activePosList = activePosListRef.current;
    const activeForceList = activeForceListRef.current;
    const activeSleepList = activeSleepListRef.current;
    const settleThreshold = fastPhysics || stableLayout ? 8 : 20;
    let activeCount = 0;

    for (let idx = 0; idx < nodesArray.length; idx++) {
      const id = nodesArray[idx]!.id;
      const f = forcesRef.current.get(id);
      if (f) f.set(0, 0, 0);
      if (activeIds && !activeIds.has(id)) continue;
      const p = positionsRef.current.get(id);
      if (p && f) {
        activePosList[activeCount] = p;
        activeForceList[activeCount] = f;
        activeSleepList[activeCount] =
          fastPhysics && !stableLayout && (settledFramesRef.current.get(id) ?? 0) >= settleThreshold;
        activeCount++;
      }
    }

    const maxDist = (fastPhysics ? 38 : 65) * Math.pow(scaleFactor, 0.25);
    accumulateRepulsionForces(
      activeCount,
      activePosList,
      activeForceList,
      maxDist,
      physicsParams.effectiveMinDist,
      physicsParams.effectiveRepulsion,
      activeSleepList,
    );

    const restScale = springRestLength / 5;
    const stiffScale = springStrength / 0.5;
    accumulateSpringForces(links, activeIds, maps, springRestLength, springStrength, restScale, stiffScale, true);
    accumulateCenterAndBoundsForces(nodesArray, activeIds, maps, physicsParams);
    integrateAndCheckSettle(nodesArray, activeIds, nodeDegrees, parentToChildren, maps, physicsParams, settleThreshold);
  };

  const nodesArrayRef = useRef(nodesArray);
  nodesArrayRef.current = nodesArray;
  const sproutStrengthRef = useRef(sproutStrength);
  sproutStrengthRef.current = sproutStrength;

  const reset = useCallback(() => {
    settledFramesRef.current.clear();
    prevVelocitiesRef.current.clear();
    const list = nodesArrayRef.current;
    for (let idx = 0; idx < list.length; idx++) {
      velocitiesRef.current.get(list[idx]!.id)?.set(0, 0, 0);
    }
  }, []);

  const freeze = useCallback(() => {
    isFrozenRef.current = true;
  }, []);

  const unfreeze = useCallback(() => {
    isFrozenRef.current = false;
    settledFramesRef.current.clear();
    prevVelocitiesRef.current.clear();
  }, []);

  const isFrozen = useCallback(() => isFrozenRef.current, []);

  const pulse = useCallback((intensity = 0.85) => {
    isFrozenRef.current = false;
    settledFramesRef.current.clear();
    prevVelocitiesRef.current.clear();
    const list = nodesArrayRef.current;
    const count = Math.max(list.length, 1);
    for (let idx = 0; idx < list.length; idx++) {
      const node = list[idx]!;
      if (node.fixed || node.id === 'root') continue;
      const pos = positionsRef.current.get(node.id);
      const vel = velocitiesRef.current.get(node.id);
      if (!pos || !vel) continue;

      const angle = (idx / count) * Math.PI * 2;
      const rx = pos.x * 0.08 + Math.cos(angle * 2.3) * 0.45;
      const ry = Math.sin(angle * 3.1) * 0.35;
      const rz = pos.z * 0.08 + Math.sin(angle * 2.3) * 0.45;
      vel.x += rx * intensity;
      vel.y += ry * intensity;
      vel.z += rz * intensity;
    }
  }, []);

  const triggerSprout = useCallback(() => {
    isFrozenRef.current = false;
    settledFramesRef.current.clear();
    prevVelocitiesRef.current.clear();
    const list = nodesArrayRef.current;
    const count = Math.max(list.length, 1);
    const strength = sproutStrengthRef.current;

    for (let idx = 0; idx < list.length; idx++) {
      const node = list[idx]!;
      if (node.fixed || node.id === 'root' || !node.parentId) continue;
      const pPos = positionsRef.current.get(node.parentId);
      const myPos = positionsRef.current.get(node.id);
      const vel = velocitiesRef.current.get(node.id);
      if (!pPos || !myPos || !vel) continue;

      sproutScratch.subVectors(myPos, pPos);
      if (sproutScratch.lengthSq() < 0.0001) {
        const angle = (idx / count) * Math.PI * 2;
        sproutScratch.set(Math.cos(angle), Math.sin(angle * 3), Math.sin(angle));
      }
      myPos.lerp(pPos, 0.72);
      sproutScratch.normalize().multiplyScalar(strength);
      vel.copy(sproutScratch);
    }
  }, []);

  return {
    positions: positionsRef.current,
    velocities: velocitiesRef.current,
    update,
    reset,
    freeze,
    unfreeze,
    isFrozen,
    pulse,
    triggerSprout,
  };
}
