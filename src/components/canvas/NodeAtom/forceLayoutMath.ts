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

export interface ForcePhysicsParams {
  repulsionStrength: number;
  springStrength: number;
  springRestLength: number;
  damping: number;
  centerForce: number;
  yCenterForce: number;
  sproutStrength: number;
  boxContained: boolean;
  boxSize: number;
  fastPhysics: boolean;
  stableLayout: boolean;
  scaleFactor: number;
  effectiveMinDist: number;
  effectiveRepulsion: number;
  effectiveCenterForce: number;
  effectiveYCenterForce: number;
  currentBoxXZ: number;
  currentBoxY: number;
}

export interface ForceLayoutMaps {
  positions: Map<string, THREE.Vector3>;
  velocities: Map<string, THREE.Vector3>;
  forces: Map<string, THREE.Vector3>;
  settledFrames: Map<string, number>;
  prevVelocities: Map<string, THREE.Vector3>;
}

export const FORCE_DT = 0.5;
export const FORCE_MAX_SPEED = 0.4;
export const FORCE_MIN_DIST = 3;

const sharedDir = new THREE.Vector3();
const sharedForce = new THREE.Vector3();

/** FNV-1a: a node always sprouts at the same offset, across commits and sessions. */
export function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createInitialSeed(
  node: ForceNodeData,
  idx: number,
  totalCount: number,
  parentPos: THREE.Vector3 | undefined,
  stableLayout: boolean,
  scaleFactor: number,
): THREE.Vector3 {
  if (parentPos && stableLayout) {
    const hash = stableHash(node.id);
    const angle = ((hash % 4096) / 4096) * Math.PI * 2;
    const ring = 2.4 + (((hash >>> 13) % 32) / 32) * 1.4;
    const lift = (((hash >>> 6) % 16) / 16 - 0.5) * 0.8;
    return new THREE.Vector3(
      parentPos.x + Math.cos(angle) * ring,
      parentPos.y + lift,
      parentPos.z + Math.sin(angle) * ring,
    );
  }
  if (parentPos) {
    const angle = (idx / Math.max(totalCount, 1)) * Math.PI * 2;
    const elevation = Math.sin(angle * 3);
    const jitter = 0.05;
    return new THREE.Vector3(
      parentPos.x + Math.cos(angle) * jitter,
      parentPos.y + elevation * jitter,
      parentPos.z + Math.sin(angle) * jitter,
    );
  }
  const theta = (idx / Math.max(totalCount, 1)) * Math.PI * 2;
  const y = (node.yTarget ?? (node.kind === 'devDep' ? -5 : 5)) * Math.pow(scaleFactor, 0.6);
  const radius = (node.yTarget !== undefined ? 3 : 6) * scaleFactor;
  return new THREE.Vector3(radius * Math.cos(theta), y, radius * Math.sin(theta));
}

/**
 * Removes deleted nodes and incrementally seeds newly added nodes around
 * their parent without moving surviving settled nodes.
 */
export function seedNodePositions(
  nodes: Map<string, ForceNodeData>,
  nodesArray: ForceNodeData[],
  maps: ForceLayoutMaps,
  stableLayout: boolean,
  scaleFactor: number,
): { keepLayout: boolean } {
  const keepLayout = stableLayout && maps.positions.size > 0;

  for (const id of Array.from(maps.positions.keys())) {
    if (!nodes.has(id)) {
      maps.positions.delete(id);
      maps.velocities.delete(id);
      maps.forces.delete(id);
      maps.settledFrames.delete(id);
      maps.prevVelocities.delete(id);
    }
  }

  for (let idx = 0; idx < nodesArray.length; idx++) {
    const node = nodesArray[idx]!;
    if (maps.positions.has(node.id)) continue;

    const parentPos = node.parentId ? maps.positions.get(node.parentId) : undefined;
    const seed = createInitialSeed(node, idx, nodesArray.length, parentPos, stableLayout, scaleFactor);
    maps.positions.set(node.id, seed);
    maps.velocities.set(node.id, new THREE.Vector3(0, 0, 0));
    maps.forces.set(node.id, new THREE.Vector3(0, 0, 0));
    maps.settledFrames.set(node.id, 0);
  }

  return { keepLayout };
}

/** Pairwise O(N²) repulsion using flat arrays and broadphase cutoff (zero allocations). */
export function accumulateRepulsionForces(
  activeCount: number,
  activePosList: THREE.Vector3[],
  activeForceList: THREE.Vector3[],
  maxDist: number,
  effectiveMinDist: number,
  effectiveRepulsion: number,
  activeSleepList: boolean[] | null = null,
): void {
  const maxDistSq = maxDist * maxDist;

  for (let i = 0; i < activeCount; i++) {
    const posI = activePosList[i]!;
    const fI = activeForceList[i]!;
    const sleepI = activeSleepList ? activeSleepList[i] : false;
    const ix = posI.x;
    const iy = posI.y;
    const iz = posI.z;
    let fix = fI.x;
    let fiy = fI.y;
    let fiz = fI.z;

    for (let j = i + 1; j < activeCount; j++) {
      if (sleepI && activeSleepList && activeSleepList[j]) continue;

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
}

/** Runs 22 off-screen pre-warm iterations so large trees start near equilibrium. */
export function prewarmForceLayout(
  nodesArray: ForceNodeData[],
  links: ForceLink[],
  nodeDegrees: Map<string, number>,
  maps: ForceLayoutMaps,
  params: ForcePhysicsParams,
  steps = 22,
): void {
  const prewarmPosList: THREE.Vector3[] = [];
  const prewarmForceList: THREE.Vector3[] = [];
  for (let i = 0; i < nodesArray.length; i++) {
    const id = nodesArray[i]!.id;
    prewarmPosList.push(maps.positions.get(id)!);
    prewarmForceList.push(maps.forces.get(id)!);
  }

  const prewarmCutoff = 38 * Math.pow(params.scaleFactor, 0.25);
  const restScale = params.springRestLength / 5;
  const stiffScale = params.springStrength / 0.5;

  for (let step = 0; step < steps; step++) {
    for (let i = 0; i < prewarmForceList.length; i++) {
      prewarmForceList[i]!.set(0, 0, 0);
    }

    accumulateRepulsionForces(
      prewarmPosList.length,
      prewarmPosList,
      prewarmForceList,
      prewarmCutoff,
      params.effectiveMinDist,
      params.effectiveRepulsion,
    );

    accumulateSpringForces(
      links,
      null,
      maps,
      params.springRestLength,
      params.springStrength,
      restScale,
      stiffScale,
      false,
    );

    let maxStepMove = 0;
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      if (node.fixed) continue;
      const pos = prewarmPosList[idx]!;
      const f = prewarmForceList[idx]!;
      const vel = maps.velocities.get(node.id)!;
      f.x -= params.effectiveCenterForce * pos.x;
      f.z -= params.effectiveCenterForce * pos.z;
      const yTarget = (node.yTarget ?? (node.kind === 'devDep' ? -8 : 8)) * Math.pow(params.scaleFactor, 0.5);
      f.y -= params.effectiveYCenterForce * (pos.y - yTarget);
      const degree = nodeDegrees.get(node.id) ?? 1;
      const mass = 1.0 + 0.35 * Math.max(0, degree - 1);
      vel.addScaledVector(f, FORCE_DT / mass);
      vel.multiplyScalar(params.damping * 0.85);
      const speed = vel.length();
      if (speed > FORCE_MAX_SPEED * 2.5) vel.multiplyScalar((FORCE_MAX_SPEED * 2.5) / speed);
      pos.addScaledVector(vel, FORCE_DT);
      const stepMove = vel.length() * FORCE_DT;
      if (stepMove > maxStepMove) maxStepMove = stepMove;
    }
    if (step >= 20 && maxStepMove < 0.03) break;
  }

  for (let idx = 0; idx < nodesArray.length; idx++) {
    const node = nodesArray[idx]!;
    maps.velocities.get(node.id)?.set(0, 0, 0);
    maps.forces.get(node.id)?.set(0, 0, 0);
  }
}

/** Synchronizes pinned unrevealed children and gives newly sprouted children an outward impulse. */
export function syncActiveNodeReveals(
  nodesArray: ForceNodeData[],
  activeIds: Set<string>,
  prevActiveIds: Set<string>,
  maps: ForceLayoutMaps,
  sproutStrength: number,
): void {
  if (prevActiveIds.size > activeIds.size) {
    prevActiveIds.clear();
  }
  for (let idx = 0; idx < nodesArray.length; idx++) {
    const node = nodesArray[idx]!;
    if (!activeIds.has(node.id)) {
      if (node.parentId) {
        const pPos = maps.positions.get(node.parentId);
        const myPos = maps.positions.get(node.id);
        if (pPos && myPos) {
          const angle = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
          const elevation = Math.sin(angle * 3);
          const jitter = 0.05;
          myPos.set(pPos.x + Math.cos(angle) * jitter, pPos.y + elevation * jitter, pPos.z + Math.sin(angle) * jitter);
        }
      }
      maps.velocities.get(node.id)?.set(0, 0, 0);
    } else if (!prevActiveIds.has(node.id)) {
      prevActiveIds.add(node.id);
      if (node.parentId) {
        const pPos = maps.positions.get(node.parentId);
        const myPos = maps.positions.get(node.id);
        const vel = maps.velocities.get(node.id);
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

/** Pulls linked nodes toward rest length with optional axial dashpot damping. */
export function accumulateSpringForces(
  links: ForceLink[],
  activeIds: Set<string> | null,
  maps: ForceLayoutMaps,
  springRestLength: number,
  springStrength: number,
  restScale: number,
  stiffScale: number,
  applyDashpot = true,
): void {
  for (let idx = 0; idx < links.length; idx++) {
    const link = links[idx]!;
    if (activeIds && (!activeIds.has(link.source) || !activeIds.has(link.target))) continue;
    const posS = maps.positions.get(link.source);
    const posT = maps.positions.get(link.target);
    const fS = maps.forces.get(link.source);
    const fT = maps.forces.get(link.target);
    if (!posS || !posT || !fS || !fT) continue;

    sharedDir.subVectors(posT, posS);
    const dist = Math.max(sharedDir.length(), 0.1);
    sharedDir.normalize();

    const restLen = link.restLength !== undefined ? link.restLength * restScale : springRestLength;
    const stiff = link.stiffness !== undefined ? link.stiffness * stiffScale : springStrength;
    sharedForce.copy(sharedDir).multiplyScalar(stiff * (dist - restLen));

    if (applyDashpot) {
      const velS = maps.velocities.get(link.source);
      const velT = maps.velocities.get(link.target);
      if (velS && velT) {
        const relSpeed =
          (velT.x - velS.x) * sharedDir.x + (velT.y - velS.y) * sharedDir.y + (velT.z - velS.z) * sharedDir.z;
        const dampForce = 0.25 * stiff * relSpeed;
        sharedForce.x += sharedDir.x * dampForce;
        sharedForce.y += sharedDir.y * dampForce;
        sharedForce.z += sharedDir.z * dampForce;
      }
    }

    fS.add(sharedForce);
    fT.sub(sharedForce);
  }
}

/** Applies horizontal centering, Y-layer target pull, and optional elastic box cushion. */
export function accumulateCenterAndBoundsForces(
  nodesArray: ForceNodeData[],
  activeIds: Set<string> | null,
  maps: ForceLayoutMaps,
  params: ForcePhysicsParams,
): void {
  for (let idx = 0; idx < nodesArray.length; idx++) {
    const node = nodesArray[idx]!;
    if (activeIds && !activeIds.has(node.id)) continue;
    const pos = maps.positions.get(node.id);
    const f = maps.forces.get(node.id);
    if (!pos || !f) continue;

    f.x -= params.effectiveCenterForce * pos.x;
    f.z -= params.effectiveCenterForce * pos.z;

    const yTarget = (node.yTarget ?? (node.kind === 'devDep' ? -8 : 8)) * Math.pow(params.scaleFactor, 0.5);
    f.y -= params.effectiveYCenterForce * (pos.y - yTarget);

    if (params.boxContained) {
      const marginXZ = params.currentBoxXZ * 0.15;
      const innerXZ = params.currentBoxXZ - marginXZ;
      const marginY = params.currentBoxY * 0.15;
      const innerY = params.currentBoxY - marginY;

      if (Math.abs(pos.x) > innerXZ) f.x -= Math.sign(pos.x) * (Math.abs(pos.x) - innerXZ) * 0.5;
      if (Math.abs(pos.z) > innerXZ) f.z -= Math.sign(pos.z) * (Math.abs(pos.z) - innerXZ) * 0.5;
      if (Math.abs(pos.y) > innerY) f.y -= Math.sign(pos.y) * (Math.abs(pos.y) - innerY) * 0.5;
    }
  }
}

/** Integrates forces into velocities/positions, tracks subtree settling, and clamps bounds. */
export function integrateAndCheckSettle(
  nodesArray: ForceNodeData[],
  activeIds: Set<string> | null,
  nodeDegrees: Map<string, number>,
  parentToChildren: Map<string, string[]>,
  maps: ForceLayoutMaps,
  params: ForcePhysicsParams,
  settleThreshold: number,
): void {
  const equilibriumForceSq = params.fastPhysics ? 0.85 : 0.25;
  const effectiveDamping = params.stableLayout ? Math.min(params.damping, 0.62) : params.damping;
  const effectiveMaxSpeed = Math.max(FORCE_MAX_SPEED, params.sproutStrength);

  for (let idx = 0; idx < nodesArray.length; idx++) {
    const node = nodesArray[idx]!;
    if (activeIds && !activeIds.has(node.id)) continue;
    const vel = maps.velocities.get(node.id);
    const f = maps.forces.get(node.id);
    const pos = maps.positions.get(node.id);
    if (!vel || !f || !pos) continue;

    if (node.fixed) {
      vel.set(0, 0, 0);
      f.set(0, 0, 0);
      continue;
    }

    const children = parentToChildren.get(node.id);
    const hasChildren = Boolean(children && children.length > 0);
    const allChildrenSettled =
      hasChildren &&
      children!.every((childId) => {
        if (activeIds && !activeIds.has(childId)) return true;
        return (maps.settledFrames.get(childId) ?? 0) >= settleThreshold;
      });

    const currentSettleFrames = maps.settledFrames.get(node.id) ?? 0;
    const isSelfSettled = currentSettleFrames >= settleThreshold;

    if (!params.stableLayout && isSelfSettled && (!hasChildren || allChildrenSettled)) {
      if (f.lengthSq() < equilibriumForceSq) {
        vel.set(0, 0, 0);
        f.set(0, 0, 0);
        continue;
      }
      maps.settledFrames.set(node.id, 0);
      if (hasChildren) {
        children!.forEach((cId) => maps.settledFrames.set(cId, 0));
      }
    }

    const degree = nodeDegrees.get(node.id) ?? 1;
    const mass = 1.0 + 0.35 * Math.max(0, degree - 1);

    vel.addScaledVector(f, FORCE_DT / mass);
    vel.multiplyScalar(effectiveDamping);

    const prevVel = maps.prevVelocities.get(node.id);
    if (prevVel) {
      const dot = vel.x * prevVel.x + vel.y * prevVel.y + vel.z * prevVel.z;
      if (dot < 0) vel.multiplyScalar(0.7);
      prevVel.copy(vel);
    } else {
      maps.prevVelocities.set(node.id, vel.clone());
    }

    const speed = vel.length();
    if (speed > effectiveMaxSpeed) vel.multiplyScalar(effectiveMaxSpeed / speed);

    if (speed < 0.008) {
      maps.settledFrames.set(node.id, currentSettleFrames + 1);
      if (allChildrenSettled || (!hasChildren && currentSettleFrames > 10)) {
        vel.multiplyScalar(0.65);
      }
    } else {
      maps.settledFrames.set(node.id, 0);
    }

    pos.addScaledVector(vel, FORCE_DT);

    if (params.boxContained) {
      pos.x = THREE.MathUtils.clamp(pos.x, -params.currentBoxXZ, params.currentBoxXZ);
      pos.z = THREE.MathUtils.clamp(pos.z, -params.currentBoxXZ, params.currentBoxXZ);
      pos.y = THREE.MathUtils.clamp(pos.y, -params.currentBoxY, params.currentBoxY);

      if (Math.abs(pos.x) >= params.currentBoxXZ) vel.x = 0;
      if (Math.abs(pos.z) >= params.currentBoxXZ) vel.z = 0;
      if (Math.abs(pos.y) >= params.currentBoxY) vel.y = 0;
    }

    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
      pos.set(0, 0, 0);
      vel.set(0, 0, 0);
    }
  }
}
