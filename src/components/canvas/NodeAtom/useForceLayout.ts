import { useRef, useMemo, useCallback, useEffect, useState } from 'react';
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
  isSettling: boolean;
  settledVersion: number;
  settledResetKey: number;
  pulse: (intensity?: number) => void;
  triggerSprout: () => void;
}

const sproutScratch = new THREE.Vector3();
const SYNC_SETTLE_NODE_THRESHOLD = 64;

function runExactPhysicsStep(
  nodesArray: ForceNodeData[],
  links: ForceLink[],
  nodeDegrees: Map<string, number>,
  parentToChildren: Map<string, string[]>,
  maps: {
    positions: Map<string, THREE.Vector3>;
    velocities: Map<string, THREE.Vector3>;
    forces: Map<string, THREE.Vector3>;
    settledFrames: Map<string, number>;
    prevVelocities: Map<string, THREE.Vector3>;
  },
  params: ForcePhysicsParams,
  activeIds: Set<string> | null,
  scratchPos: THREE.Vector3[],
  scratchForce: THREE.Vector3[],
  scratchSleep: boolean[],
  applyRevealSprout: boolean,
  prevActiveIds: Set<string>,
): { maxSpeed: number; avgSpeed: number } {
  if (applyRevealSprout && activeIds && !params.stableLayout) {
    syncActiveNodeReveals(nodesArray, activeIds, prevActiveIds, maps, params.sproutStrength);
  }

  const settleThreshold = params.fastPhysics || params.stableLayout ? 8 : 20;
  let activeCount = 0;

  for (let idx = 0; idx < nodesArray.length; idx++) {
    const id = nodesArray[idx]!.id;
    const f = maps.forces.get(id);
    if (f) f.set(0, 0, 0);
    if (activeIds && !activeIds.has(id)) continue;
    const p = maps.positions.get(id);
    if (p && f) {
      scratchPos[activeCount] = p;
      scratchForce[activeCount] = f;
      scratchSleep[activeCount] =
        params.fastPhysics && !params.stableLayout && (maps.settledFrames.get(id) ?? 0) >= settleThreshold;
      activeCount++;
    }
  }

  const maxDist = (params.fastPhysics ? 38 : 65) * Math.pow(params.scaleFactor, 0.25);
  accumulateRepulsionForces(
    activeCount,
    scratchPos,
    scratchForce,
    maxDist,
    params.effectiveMinDist,
    params.effectiveRepulsion,
    scratchSleep,
  );

  const restScale = params.springRestLength / 5;
  const stiffScale = params.springStrength / 0.5;
  accumulateSpringForces(
    links,
    activeIds,
    maps,
    params.springRestLength,
    params.springStrength,
    restScale,
    stiffScale,
    true,
  );
  accumulateCenterAndBoundsForces(nodesArray, activeIds, maps, params);
  integrateAndCheckSettle(nodesArray, activeIds, nodeDegrees, parentToChildren, maps, params, settleThreshold);

  let maxSpeed = 0;
  let totalSpeed = 0;
  let speedCount = 0;
  for (let idx = 0; idx < nodesArray.length; idx++) {
    const v = maps.velocities.get(nodesArray[idx]!.id);
    if (!v) continue;
    const sp = v.length();
    if (sp > maxSpeed) maxSpeed = sp;
    totalSpeed += sp;
    speedCount++;
  }
  return {
    maxSpeed,
    avgSpeed: speedCount > 0 ? totalSpeed / speedCount : 0,
  };
}

function zeroAllMotion(
  nodesArray: ForceNodeData[],
  maps: {
    velocities: Map<string, THREE.Vector3>;
    forces: Map<string, THREE.Vector3>;
    prevVelocities: Map<string, THREE.Vector3>;
  },
): void {
  for (let idx = 0; idx < nodesArray.length; idx++) {
    const id = nodesArray[idx]!.id;
    maps.velocities.get(id)?.set(0, 0, 0);
    maps.forces.get(id)?.set(0, 0, 0);
  }
  maps.prevVelocities.clear();
}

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
  const [isSettling, setIsSettling] = useState(false);
  const [settledVersion, setSettledVersion] = useState(0);
  const currentResetKey = layoutResetKey ?? 0;
  const [settledResetKeyState, setSettledResetKeyState] = useState(currentResetKey);
  const pendingSettleTokenRef = useRef<string | null>(null);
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

  const activePosListRef = useRef<THREE.Vector3[]>([]);
  const activeForceListRef = useRef<THREE.Vector3[]>([]);
  const activeSleepListRef = useRef<boolean[]>([]);

  if (nodesKeyRef.current !== nodesKey) {
    nodesKeyRef.current = nodesKey;
    const { keepLayout } = seedNodePositions(nodes, nodesArray, mapsRef.current, stableLayout, scaleFactor);

    if (!keepLayout) {
      settledFramesRef.current.clear();
    }
    prevVelocitiesRef.current.clear();

    if (freezeInitialLayout && stableLayout && !keepLayout && nodesArray.length > 2) {
      isFrozenRef.current = true;
      if (nodesArray.length <= SYNC_SETTLE_NODE_THRESHOLD) {
        let quietStreak = 0;
        for (let step = 0; step < 180; step++) {
          const { maxSpeed } = runExactPhysicsStep(
            nodesArray,
            links,
            nodeDegrees,
            parentToChildren,
            mapsRef.current,
            physicsParams,
            null,
            activePosListRef.current,
            activeForceListRef.current,
            activeSleepListRef.current,
            false,
            prevActiveIdsRef.current,
          );
          quietStreak = maxSpeed < 0.015 ? quietStreak + 1 : 0;
          if (step >= 25 && quietStreak >= 3) break;
        }
        zeroAllMotion(nodesArray, mapsRef.current);
        pendingSettleTokenRef.current = null;
      } else {
        pendingSettleTokenRef.current = `${currentResetKey}:${nodesKey}`;
      }
    } else {
      if ((fastPhysics || stableLayout) && nodesArray.length > 2 && !keepLayout) {
        prewarmForceLayout(nodesArray, links, nodeDegrees, mapsRef.current, physicsParams, 22);
      }
      isFrozenRef.current = Boolean(freezeInitialLayout && stableLayout && !keepLayout);
      pendingSettleTokenRef.current = null;
    }
  }

  const update = (_delta: number) => {
    if (isFrozenRef.current) return;
    runExactPhysicsStep(
      nodesArray,
      links,
      nodeDegrees,
      parentToChildren,
      mapsRef.current,
      physicsParams,
      activeIdsRef.current,
      activePosListRef.current,
      activeForceListRef.current,
      activeSleepListRef.current,
      true,
      prevActiveIdsRef.current,
    );
  };

  const nodesArrayRef = useRef(nodesArray);
  nodesArrayRef.current = nodesArray;
  const linksRef = useRef(links);
  linksRef.current = links;
  const nodeDegreesRef = useRef(nodeDegrees);
  nodeDegreesRef.current = nodeDegrees;
  const parentToChildrenRef = useRef(parentToChildren);
  parentToChildrenRef.current = parentToChildren;
  const physicsParamsRef = useRef(physicsParams);
  physicsParamsRef.current = physicsParams;
  const sproutStrengthRef = useRef(sproutStrength);
  sproutStrengthRef.current = sproutStrength;

  // Non-blocking off-screen exact-physics settling for large filtered baseline ranges (> 64 nodes)
  useEffect(() => {
    const token = `${currentResetKey}:${nodesKey}`;
    if (pendingSettleTokenRef.current !== token) {
      setIsSettling(false);
      return;
    }

    const maps = mapsRef.current;
    const list = nodesArrayRef.current;
    const curLinks = linksRef.current;
    const degrees = nodeDegreesRef.current;
    const pToC = parentToChildrenRef.current;
    const params = physicsParamsRef.current;

    setIsSettling(true);
    let cancelled = false;
    let step = 0;
    let quietStreak = 0;
    const MAX_STEPS = 540;
    const MIN_STEPS = 60;
    const FRAME_BUDGET_MS = 12;
    let rafId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = (cb: () => void) => {
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(cb);
      } else {
        timerId = setTimeout(cb, 0);
      }
    };

    const isConverged = (curStep: number, streak: number) => curStep >= MIN_STEPS && streak >= 4;

    const runChunk = () => {
      if (cancelled || pendingSettleTokenRef.current !== token) return;
      const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (step < MAX_STEPS) {
        const { maxSpeed, avgSpeed } = runExactPhysicsStep(
          list,
          curLinks,
          degrees,
          pToC,
          maps,
          params,
          null,
          activePosListRef.current,
          activeForceListRef.current,
          activeSleepListRef.current,
          false,
          prevActiveIdsRef.current,
        );
        step++;
        const isQuiet = maxSpeed < 0.04 || (avgSpeed < 0.015 && maxSpeed < 0.12);
        quietStreak = isQuiet ? quietStreak + 1 : 0;
        if (isConverged(step, quietStreak)) break;
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (nowMs - startMs >= FRAME_BUDGET_MS) break;
      }

      if (cancelled || pendingSettleTokenRef.current !== token) return;

      if (step < MAX_STEPS && !isConverged(step, quietStreak)) {
        scheduleNext(runChunk);
        return;
      }

      zeroAllMotion(list, maps);
      isFrozenRef.current = true;
      pendingSettleTokenRef.current = null;
      setSettledResetKeyState(currentResetKey);
      setSettledVersion((v) => v + 1);
      setIsSettling(false);
    };

    scheduleNext(runChunk);

    return () => {
      cancelled = true;
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [nodesKey, currentResetKey]);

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

  const hasPendingSettle = pendingSettleTokenRef.current !== null;
  const effectiveIsSettling = isSettling || hasPendingSettle;

  return {
    positions: positionsRef.current,
    velocities: velocitiesRef.current,
    update,
    reset,
    freeze,
    unfreeze,
    isFrozen,
    isSettling: effectiveIsSettling,
    settledVersion,
    settledResetKey: effectiveIsSettling ? settledResetKeyState : Math.max(settledResetKeyState, currentResetKey),
    pulse,
    triggerSprout,
  };
}
