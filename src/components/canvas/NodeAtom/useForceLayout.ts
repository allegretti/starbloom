import { useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';

export interface ForceNodeData {
  id: string;
  label: string;
  fixed?: boolean;
  kind?: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  yTarget?: number;
  /** Parent id, used only to seed new nodes near their parent instead of the ring. */
  parentId?: string;
}

export interface ForceLink {
  source: string;
  target: string;
  restLength?: number;
  stiffness?: number;
}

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
   *
   * Timeline replay walks history commit by commit; re-heating an O(N²)
   * repulsion pass on every step costs seconds on a 10k-node grove, which is
   * far more than the scan it was meant to visualise.
   */
  stableLayout?: boolean;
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

const DT = 0.5;
const MAX_SPEED = 0.4;
const MIN_DIST = 3;

const sharedDir = new THREE.Vector3();
const sharedForce = new THREE.Vector3();

/** FNV-1a: a node always sprouts at the same offset, across commits and sessions. */
function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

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
  } = config;

  const positionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const velocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const forcesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const isFrozenRef = useRef<boolean>(false);
  const nodesKeyRef = useRef<string>('');
  const activeIdsRef = useRef<Set<string> | null>(activeIdsProp);
  activeIdsRef.current = activeIdsProp;
  const prevActiveIdsRef = useRef<Set<string>>(new Set());

  const nodesKey = useMemo(() => Array.from(nodes.keys()).sort().join(','), [nodes]);
  const nodesArray = useMemo(() => Array.from(nodes.values()), [nodes]);

  // Compute node degrees (connectivity count) to calculate virtual mass for parent/hub nodes
  const nodeDegrees = useMemo(() => {
    const degrees = new Map<string, number>();
    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      degrees.set(link.source, (degrees.get(link.source) ?? 0) + 1);
      degrees.set(link.target, (degrees.get(link.target) ?? 0) + 1);
    }
    return degrees;
  }, [links]);

  // Map parent nodes to direct child node IDs for subtree settling inspection
  const parentToChildren = useMemo(() => {
    const map = new Map<string, string[]>();
    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      const list = map.get(link.source);
      if (list) {
        list.push(link.target);
      } else {
        map.set(link.source, [link.target]);
      }
    }
    return map;
  }, [links]);

  const settledFramesRef = useRef<Map<string, number>>(new Map());
  const prevVelocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());

  // Dynamic layout scaling: expand physical space and forces as the node count grows
  const nodeCount = Math.max(1, nodesArray.length);
  const scaleFactor = Math.max(1, Math.sqrt(nodeCount / 18));
  const currentBoxXZ = boxSize;
  const currentBoxY = boxSize * 0.75;
  const effectiveMinDist = Math.max(MIN_DIST, 3.2 * Math.pow(scaleFactor, 0.2));
  const effectiveRepulsion = repulsionStrength * Math.max(1, Math.pow(scaleFactor, 0.35));
  const effectiveCenterForce = centerForce / Math.max(1, Math.pow(scaleFactor, 0.3));
  const effectiveYCenterForce = yCenterForce / Math.max(1, Math.pow(scaleFactor, 0.3));

  if (nodesKeyRef.current !== nodesKey) {
    nodesKeyRef.current = nodesKey;

    // The first population must settle like any other grove; after that a
    // stable layout keeps every surviving node exactly where it was.
    const keepLayout = stableLayout && positionsRef.current.size > 0;

    // Drop nodes that no longer exist. Everything else keeps its settled
    // position: a branch switch or a diff must not reshuffle the whole tree.
    for (const id of Array.from(positionsRef.current.keys())) {
      if (!nodes.has(id)) {
        positionsRef.current.delete(id);
        velocitiesRef.current.delete(id);
        forcesRef.current.delete(id);
        settledFramesRef.current.delete(id);
        prevVelocitiesRef.current.delete(id);
      }
    }

    // Seed only the new nodes, sprouting right at their parent when it exists.
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      if (positionsRef.current.has(node.id)) continue;

      const parentPos = node.parentId ? positionsRef.current.get(node.parentId) : undefined;
      let seed: THREE.Vector3;
      if (parentPos && stableLayout) {
        // Deterministic ring around the parent near natural rest distance so
        // new commit nodes glide into place without blasting neighbors (no pulse).
        const hash = stableHash(node.id);
        const angle = ((hash % 4096) / 4096) * Math.PI * 2;
        const ring = 2.4 + (((hash >>> 13) % 32) / 32) * 1.4;
        const lift = (((hash >>> 6) % 16) / 16 - 0.5) * 0.8;
        seed = new THREE.Vector3(
          parentPos.x + Math.cos(angle) * ring,
          parentPos.y + lift,
          parentPos.z + Math.sin(angle) * ring,
        );
      } else if (parentPos) {
        // Child nodes spawn right at their parent's position, with a small jitter
        // so repulsion force directs them outward in all 3D directions.
        const angle = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
        const elevation = Math.sin(angle * 3);
        const jitter = 0.05;
        seed = new THREE.Vector3(
          parentPos.x + Math.cos(angle) * jitter,
          parentPos.y + elevation * jitter,
          parentPos.z + Math.sin(angle) * jitter,
        );
      } else {
        const theta = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
        const y = (node.yTarget ?? (node.kind === 'devDep' ? -5 : 5)) * Math.pow(scaleFactor, 0.6);
        const radius = (node.yTarget !== undefined ? 3 : 6) * scaleFactor;
        seed = new THREE.Vector3(radius * Math.cos(theta), y, radius * Math.sin(theta));
      }

      positionsRef.current.set(node.id, seed);
      velocitiesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
      forcesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
      settledFramesRef.current.set(node.id, 0);
    }

    if (!keepLayout) {
      // New node set ⇒ new forces ⇒ wake the simulation; Tree's auto-freeze
      // logic settles it again.
      isFrozenRef.current = false;
      settledFramesRef.current.clear();
      prevVelocitiesRef.current.clear();
    } else {
      // Keep physics fluid when commits arrive; Tree's auto-freeze settles it cleanly once quiet.
      isFrozenRef.current = false;
      prevVelocitiesRef.current.clear();
    }

    // Pre-warm layout off-screen when fastPhysics or stableLayout is enabled so nodes start near equilibrium
    if ((fastPhysics || stableLayout) && nodesArray.length > 2 && !keepLayout) {
      const prewarmPosList: THREE.Vector3[] = [];
      const prewarmForceList: THREE.Vector3[] = [];
      for (let i = 0; i < nodesArray.length; i++) {
        const id = nodesArray[i]!.id;
        prewarmPosList.push(positionsRef.current.get(id)!);
        prewarmForceList.push(forcesRef.current.get(id)!);
      }
      const prewarmCutoff = 38 * Math.pow(scaleFactor, 0.25);
      const prewarmCutoffSq = prewarmCutoff * prewarmCutoff;
      const restScale = springRestLength / 5;
      const stiffScale = springStrength / 0.5;

      for (let step = 0; step < 22; step++) {
        for (let i = 0; i < prewarmForceList.length; i++) {
          prewarmForceList[i]!.set(0, 0, 0);
        }
        for (let i = 0; i < prewarmPosList.length; i++) {
          const pI = prewarmPosList[i]!;
          const fI = prewarmForceList[i]!;
          const ix = pI.x;
          const iy = pI.y;
          const iz = pI.z;
          let fix = fI.x;
          let fiy = fI.y;
          let fiz = fI.z;
          for (let j = i + 1; j < prewarmPosList.length; j++) {
            const pJ = prewarmPosList[j]!;
            const dx = ix - pJ.x;
            if (dx > prewarmCutoff || dx < -prewarmCutoff) continue;
            const dz = iz - pJ.z;
            if (dz > prewarmCutoff || dz < -prewarmCutoff) continue;
            const dy = iy - pJ.y;
            const lenSq = dx * dx + dy * dy + dz * dz;
            if (lenSq > 0 && lenSq < prewarmCutoffSq) {
              const len = Math.sqrt(lenSq);
              const dist = len > effectiveMinDist ? len : effectiveMinDist;
              const scalar = effectiveRepulsion / (dist * dist * len);
              const fx = dx * scalar;
              const fy = dy * scalar;
              const fz = dz * scalar;
              fix += fx;
              fiy += fy;
              fiz += fz;
              const fJ = prewarmForceList[j]!;
              fJ.x -= fx;
              fJ.y -= fy;
              fJ.z -= fz;
            }
          }
          fI.x = fix;
          fI.y = fiy;
          fI.z = fiz;
        }
        for (let idx = 0; idx < links.length; idx++) {
          const link = links[idx]!;
          const posS = positionsRef.current.get(link.source);
          const posT = positionsRef.current.get(link.target);
          const fS = forcesRef.current.get(link.source);
          const fT = forcesRef.current.get(link.target);
          if (!posS || !posT || !fS || !fT) continue;
          sharedDir.subVectors(posT, posS);
          const dist = Math.max(sharedDir.length(), 0.1);
          sharedDir.normalize();
          const restLen = link.restLength !== undefined ? link.restLength * restScale : springRestLength;
          const stiff = link.stiffness !== undefined ? link.stiffness * stiffScale : springStrength;
          sharedForce.copy(sharedDir).multiplyScalar(stiff * (dist - restLen));
          fS.add(sharedForce);
          fT.sub(sharedForce);
        }
        for (let idx = 0; idx < nodesArray.length; idx++) {
          const node = nodesArray[idx]!;
          if (node.fixed) continue;
          const pos = prewarmPosList[idx]!;
          const f = prewarmForceList[idx]!;
          const vel = velocitiesRef.current.get(node.id)!;
          f.x -= effectiveCenterForce * pos.x;
          f.z -= effectiveCenterForce * pos.z;
          const yTarget = (node.yTarget ?? (node.kind === 'devDep' ? -8 : 8)) * Math.pow(scaleFactor, 0.5);
          f.y -= effectiveYCenterForce * (pos.y - yTarget);
          const degree = nodeDegrees.get(node.id) ?? 1;
          const mass = 1.0 + 0.35 * Math.max(0, degree - 1);
          vel.addScaledVector(f, DT / mass);
          vel.multiplyScalar(damping * 0.85);
          const speed = vel.length();
          if (speed > MAX_SPEED * 2.2) vel.multiplyScalar((MAX_SPEED * 2.2) / speed);
          pos.addScaledVector(vel, DT);
        }
      }
      for (let idx = 0; idx < nodesArray.length; idx++) {
        const node = nodesArray[idx]!;
        velocitiesRef.current.get(node.id)?.set(0, 0, 0);
        forcesRef.current.get(node.id)?.set(0, 0, 0);
      }
    }
  }

  const activePosListRef = useRef<THREE.Vector3[]>([]);
  const activeForceListRef = useRef<THREE.Vector3[]>([]);
  const activeSleepListRef = useRef<boolean[]>([]);

  const update = (_delta: number) => {
    if (isFrozenRef.current) return;

    const activeIds = activeIdsRef.current;

    // Pin unrevealed child nodes at their parent's current position so they
    // don't drift away before being revealed.
    if (activeIds && !stableLayout) {
      // Remove any IDs from prevActiveIdsRef that are no longer in activeIds
      if (prevActiveIdsRef.current.size > activeIds.size) {
        prevActiveIdsRef.current.clear();
      }
      for (let idx = 0; idx < nodesArray.length; idx++) {
        const node = nodesArray[idx]!;
        if (!activeIds.has(node.id)) {
          if (node.parentId) {
            const pPos = positionsRef.current.get(node.parentId);
            const myPos = positionsRef.current.get(node.id);
            if (pPos && myPos) {
              const angle = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
              const elevation = Math.sin(angle * 3);
              const jitter = 0.05;
              myPos.set(
                pPos.x + Math.cos(angle) * jitter,
                pPos.y + elevation * jitter,
                pPos.z + Math.sin(angle) * jitter,
              );
            }
          }
          velocitiesRef.current.get(node.id)?.set(0, 0, 0);
        } else if (!prevActiveIdsRef.current.has(node.id)) {
          prevActiveIdsRef.current.add(node.id);
          // Newly activated / sprouted node: give it an initial outward push away from its parent
          if (node.parentId) {
            const pPos = positionsRef.current.get(node.parentId);
            const myPos = positionsRef.current.get(node.id);
            const vel = velocitiesRef.current.get(node.id);
            if (pPos && myPos && vel) {
              sharedDir.subVectors(myPos, pPos);
              if (sharedDir.lengthSq() < 0.0001) {
                const angle = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
                sharedDir.set(Math.cos(angle), Math.sin(angle * 3), Math.sin(angle));
              }
              sharedDir.normalize().multiplyScalar(sproutStrength);
              vel.copy(sharedDir);
            }
          }
        }
      }
    }

    const activePosList = activePosListRef.current;
    const activeForceList = activeForceListRef.current;
    const activeSleepList = activeSleepListRef.current;
    const settleThreshold = fastPhysics || stableLayout ? 8 : 20;
    let activeCount = 0;

    for (let idx = 0; idx < nodesArray.length; idx++) {
      const id = nodesArray[idx]!.id;
      // Zero the existing force vector in place (no per-frame allocation)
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

    // Long-range broadphase spatial cutoff: skip Math.sqrt for distant node pairs where 1/d² repulsion is negligible
    const maxDist = (fastPhysics ? 38 : 65) * Math.pow(scaleFactor, 0.25);
    const maxDistSq = maxDist * maxDist;

    // 1. Repulsion — push apart (flat array indexing + scalar math, zero Map/Set lookups in O(N²) loop)
    for (let i = 0; i < activeCount; i++) {
      const posI = activePosList[i]!;
      const fI = activeForceList[i]!;
      const sleepI = activeSleepList[i];
      const ix = posI.x;
      const iy = posI.y;
      const iz = posI.z;
      let fix = fI.x;
      let fiy = fI.y;
      let fiz = fI.z;

      for (let j = i + 1; j < activeCount; j++) {
        // When fastPhysics is active, two sleeping cluster nodes skip pairwise repulsion
        if (sleepI && activeSleepList[j]) continue;

        const posJ = activePosList[j]!;
        const dx = ix - posJ.x;
        if (dx > maxDist || dx < -maxDist) continue;
        const dz = iz - posJ.z;
        if (dz > maxDist || dz < -maxDist) continue;
        const dy = iy - posJ.y;
        const lenSq = dx * dx + dy * dy + dz * dz;
        if (lenSq > 0 && lenSq < maxDistSq) {
          const len = Math.sqrt(lenSq);
          const dist = len > effectiveMinDist ? len : effectiveMinDist;
          const scalar = effectiveRepulsion / (dist * dist * len);
          const fx = dx * scalar;
          const fy = dy * scalar;
          const fz = dz * scalar;
          fix += fx;
          fiy += fy;
          fiz += fz;
          const fJ = activeForceList[j]!;
          fJ.x -= fx;
          fJ.y -= fy;
          fJ.z -= fz;
        }
      }

      fI.x = fix;
      fI.y = fiy;
      fI.z = fiz;
    }

    // 2. Springs — pull together
    const restScale = springRestLength / 5;
    const stiffScale = springStrength / 0.5;
    for (let idx = 0; idx < links.length; idx++) {
      const link = links[idx]!;
      if (activeIds && (!activeIds.has(link.source) || !activeIds.has(link.target))) continue;
      const posS = positionsRef.current.get(link.source);
      const posT = positionsRef.current.get(link.target);
      const fS = forcesRef.current.get(link.source);
      const fT = forcesRef.current.get(link.target);
      if (!posS || !posT || !fS || !fT) continue;

      sharedDir.subVectors(posT, posS);
      const dist = Math.max(sharedDir.length(), 0.1);
      sharedDir.normalize();

      const restLen = link.restLength !== undefined ? link.restLength * restScale : springRestLength;
      const stiff = link.stiffness !== undefined ? link.stiffness * stiffScale : springStrength;
      sharedForce.copy(sharedDir).multiplyScalar(stiff * (dist - restLen));

      // Dashpot damping along the link axis to dissipate reciprocal spring oscillation
      const velS = velocitiesRef.current.get(link.source);
      const velT = velocitiesRef.current.get(link.target);
      if (velS && velT) {
        const relSpeed =
          (velT.x - velS.x) * sharedDir.x + (velT.y - velS.y) * sharedDir.y + (velT.z - velS.z) * sharedDir.z;
        const dampForce = 0.25 * stiff * relSpeed;
        sharedForce.x += sharedDir.x * dampForce;
        sharedForce.y += sharedDir.y * dampForce;
        sharedForce.z += sharedDir.z * dampForce;
      }

      fS.add(sharedForce);
      fT.sub(sharedForce);
    }

    // 3. Center + Y target + Box containment force
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      if (activeIds && !activeIds.has(node.id)) continue;
      const pos = positionsRef.current.get(node.id);
      const f = forcesRef.current.get(node.id);
      if (!pos || !f) continue;

      f.x -= effectiveCenterForce * pos.x;
      f.z -= effectiveCenterForce * pos.z;

      // Y target: per-node yTarget or kind-based fallback, scaled with scaleFactor
      const yTarget = (node.yTarget ?? (node.kind === 'devDep' ? -8 : 8)) * Math.pow(scaleFactor, 0.5);
      f.y -= effectiveYCenterForce * (pos.y - yTarget);

      // Soft elastic cushion when box containment is active to prevent wall tremors
      if (boxContained) {
        const marginXZ = currentBoxXZ * 0.15;
        const innerXZ = currentBoxXZ - marginXZ;
        const marginY = currentBoxY * 0.15;
        const innerY = currentBoxY - marginY;

        if (Math.abs(pos.x) > innerXZ) {
          f.x -= Math.sign(pos.x) * (Math.abs(pos.x) - innerXZ) * 0.5;
        }
        if (Math.abs(pos.z) > innerXZ) {
          f.z -= Math.sign(pos.z) * (Math.abs(pos.z) - innerXZ) * 0.5;
        }
        if (Math.abs(pos.y) > innerY) {
          f.y -= Math.sign(pos.y) * (Math.abs(pos.y) - innerY) * 0.5;
        }
      }
    }

    // 4. Integrate + subtree settling + optional box clamp
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      if (activeIds && !activeIds.has(node.id)) continue;
      const vel = velocitiesRef.current.get(node.id);
      const f = forcesRef.current.get(node.id);
      const pos = positionsRef.current.get(node.id);
      if (!vel || !f || !pos) continue;

      if (node.fixed) {
        vel.set(0, 0, 0);
        f.set(0, 0, 0);
        continue;
      }

      // Check if all direct children of this node have reached their settled place
      const children = parentToChildren.get(node.id);
      const hasChildren = Boolean(children && children.length > 0);
      const allChildrenSettled =
        hasChildren &&
        children!.every((childId) => {
          if (activeIds && !activeIds.has(childId)) return true;
          return (settledFramesRef.current.get(childId) ?? 0) >= settleThreshold;
        });

      const currentSettleFrames = settledFramesRef.current.get(node.id) ?? 0;
      const isSelfSettled = currentSettleFrames >= settleThreshold;
      const equilibriumForceSq = fastPhysics ? 0.85 : 0.25;

      // When a node and all its children have settled, freeze velocity if forces are near equilibrium.
      // Skipped in stableLayout so repulsion never toggles discontinuously and causes micro-tremors;
      // Tree's auto-freeze settles the whole graph smoothly once quiet.
      if (!stableLayout && isSelfSettled && (!hasChildren || allChildrenSettled)) {
        if (f.lengthSq() < equilibriumForceSq) {
          vel.set(0, 0, 0);
          f.set(0, 0, 0);
          continue;
        } else {
          // Strong external force: wake up node and cascade to direct children
          settledFramesRef.current.set(node.id, 0);
          if (hasChildren) {
            children!.forEach((cId) => settledFramesRef.current.set(cId, 0));
          }
        }
      }

      // Hub/parent nodes have virtual inertia proportional to connected links to prevent child spring twitching
      const degree = nodeDegrees.get(node.id) ?? 1;
      const mass = 1.0 + 0.35 * Math.max(0, degree - 1);

      const effectiveDamping = stableLayout ? Math.min(damping, 0.62) : damping;
      vel.addScaledVector(f, DT / mass);
      vel.multiplyScalar(effectiveDamping);

      // Anti-wobble: quench velocity when direction reverses across an equilibrium point
      const prevVel = prevVelocitiesRef.current.get(node.id);
      if (prevVel) {
        const dot = vel.x * prevVel.x + vel.y * prevVel.y + vel.z * prevVel.z;
        if (dot < 0) {
          vel.multiplyScalar(0.7);
        }
        prevVel.copy(vel);
      } else {
        prevVelocitiesRef.current.set(node.id, vel.clone());
      }

      const effectiveMaxSpeed = Math.max(MAX_SPEED, sproutStrength);
      const speed = vel.length();
      if (speed > effectiveMaxSpeed) vel.multiplyScalar(effectiveMaxSpeed / speed);

      // Progressive settle tracking
      if (speed < 0.008) {
        settledFramesRef.current.set(node.id, currentSettleFrames + 1);
        if (allChildrenSettled || (!hasChildren && currentSettleFrames > 10)) {
          vel.multiplyScalar(0.65);
        }
      } else {
        settledFramesRef.current.set(node.id, 0);
      }

      pos.addScaledVector(vel, DT);

      if (boxContained) {
        pos.x = THREE.MathUtils.clamp(pos.x, -currentBoxXZ, currentBoxXZ);
        pos.z = THREE.MathUtils.clamp(pos.z, -currentBoxXZ, currentBoxXZ);
        pos.y = THREE.MathUtils.clamp(pos.y, -currentBoxY, currentBoxY);

        if (Math.abs(pos.x) >= currentBoxXZ) vel.x = 0;
        if (Math.abs(pos.z) >= currentBoxXZ) vel.z = 0;
        if (Math.abs(pos.y) >= currentBoxY) vel.y = 0;
      }

      // Safeguard against non-finite values
      if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
        pos.set(0, 0, 0);
        vel.set(0, 0, 0);
      }
    }
  };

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

  const nodesArrayRef = useRef(nodesArray);
  nodesArrayRef.current = nodesArray;
  const sproutStrengthRef = useRef(sproutStrength);
  sproutStrengthRef.current = sproutStrength;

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
    const scratch = new THREE.Vector3();

    for (let idx = 0; idx < list.length; idx++) {
      const node = list[idx]!;
      if (node.fixed || node.id === 'root' || !node.parentId) continue;
      const pPos = positionsRef.current.get(node.parentId);
      const myPos = positionsRef.current.get(node.id);
      const vel = velocitiesRef.current.get(node.id);
      if (!pPos || !myPos || !vel) continue;

      scratch.subVectors(myPos, pPos);
      if (scratch.lengthSq() < 0.0001) {
        const angle = (idx / count) * Math.PI * 2;
        scratch.set(Math.cos(angle), Math.sin(angle * 3), Math.sin(angle));
      }
      myPos.lerp(pPos, 0.72);
      scratch.normalize().multiplyScalar(strength);
      vel.copy(scratch);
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
