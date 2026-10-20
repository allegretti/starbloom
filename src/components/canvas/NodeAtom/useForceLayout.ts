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
}

export interface ForceLayoutResult {
  positions: Map<string, THREE.Vector3>;
  velocities: Map<string, THREE.Vector3>;
  update: (delta: number) => void;
  reset: () => void;
  freeze: () => void;
  unfreeze: () => void;
  isFrozen: () => boolean;
}

const DT = 0.5;
const MAX_SPEED = 0.4;
const MAX_XZ = 22;
const MAX_Y = 18;
const MIN_DIST = 3;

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
  } = config;

  const positionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const velocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const forcesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const isFrozenRef = useRef<boolean>(false);
  const nodesKeyRef = useRef<string>('');

  const nodesKey = useMemo(() => Array.from(nodes.keys()).sort().join(','), [nodes]);
  const nodesArray = useMemo(() => Array.from(nodes.values()), [nodes]);
  if (nodesKeyRef.current !== nodesKey) {
    nodesKeyRef.current = nodesKey;

    // Drop nodes that no longer exist. Everything else keeps its settled
    // position: a branch switch or a diff must not reshuffle the whole tree.
    for (const id of Array.from(positionsRef.current.keys())) {
      if (!nodes.has(id)) {
        positionsRef.current.delete(id);
        velocitiesRef.current.delete(id);
        forcesRef.current.delete(id);
      }
    }

    // Seed only the new nodes, next to their parent when it already exists.
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      if (positionsRef.current.has(node.id)) continue;

      const parentPos = node.parentId ? positionsRef.current.get(node.parentId) : undefined;
      let seed: THREE.Vector3;
      if (parentPos) {
        const angle = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
        seed = new THREE.Vector3(
          parentPos.x + Math.cos(angle) * 2.5,
          parentPos.y + Math.sin(angle) * 1.5,
          parentPos.z + Math.sin(angle) * 2.5,
        );
      } else {
        const theta = (idx / Math.max(nodesArray.length, 1)) * Math.PI * 2;
        const y = node.yTarget ?? (node.kind === 'devDep' ? -5 : 5);
        const radius = node.yTarget !== undefined ? 3 : 6;
        seed = new THREE.Vector3(radius * Math.cos(theta), y, radius * Math.sin(theta));
      }

      positionsRef.current.set(node.id, seed);
      velocitiesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
      forcesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
    }

    // New node set ⇒ new forces ⇒ wake the simulation; Tree's auto-freeze
    // logic settles it again.
    isFrozenRef.current = false;
  }

  const dir = new THREE.Vector3();
  const force = new THREE.Vector3();

  const update = (_delta: number) => {
    if (isFrozenRef.current) return;

    for (let idx = 0; idx < nodesArray.length; idx++) {
      // Zero the existing force vector in place (no per-frame allocation)
      forcesRef.current.get(nodesArray[idx]!.id)?.set(0, 0, 0);
    }

    // 1. Repulsion — push apart
    for (let i = 0; i < nodesArray.length; i++) {
      const posI = positionsRef.current.get(nodesArray[i]!.id);
      const fI = forcesRef.current.get(nodesArray[i]!.id);
      if (!posI || !fI) continue;

      for (let j = i + 1; j < nodesArray.length; j++) {
        const posJ = positionsRef.current.get(nodesArray[j]!.id);
        const fJ = forcesRef.current.get(nodesArray[j]!.id);
        if (!posJ || !fJ) continue;

        dir.subVectors(posI, posJ);
        const dist = Math.max(dir.length(), MIN_DIST);
        dir.normalize().multiplyScalar(repulsionStrength / (dist * dist));

        fI.add(dir);
        fJ.sub(dir);
      }
    }

    // 2. Springs — pull together
    for (let idx = 0; idx < links.length; idx++) {
      const link = links[idx]!;
      const posS = positionsRef.current.get(link.source);
      const posT = positionsRef.current.get(link.target);
      const fS = forcesRef.current.get(link.source);
      const fT = forcesRef.current.get(link.target);
      if (!posS || !posT || !fS || !fT) continue;

      dir.subVectors(posT, posS);
      const dist = Math.max(dir.length(), 0.1);
      dir.normalize();

      const restLen = link.restLength ?? springRestLength;
      const stiff = link.stiffness ?? springStrength;
      force.copy(dir).multiplyScalar(stiff * (dist - restLen));

      fS.add(force);
      fT.sub(force);
    }

    // 3. Center + Y target
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      const pos = positionsRef.current.get(node.id);
      const f = forcesRef.current.get(node.id);
      if (!pos || !f) continue;

      f.x -= centerForce * pos.x;
      f.z -= centerForce * pos.z;

      // Y target: per-node yTarget or kind-based fallback
      const yTarget = node.yTarget ?? (node.kind === 'devDep' ? -8 : 8);
      f.y -= yCenterForce * (pos.y - yTarget);
    }

    // 4. Integrate + clamp
    for (let idx = 0; idx < nodesArray.length; idx++) {
      const node = nodesArray[idx]!;
      const vel = velocitiesRef.current.get(node.id);
      const f = forcesRef.current.get(node.id);
      const pos = positionsRef.current.get(node.id);
      if (!vel || !f || !pos) continue;

      vel.addScaledVector(f, DT);
      vel.multiplyScalar(damping);

      const speed = vel.length();
      if (speed > MAX_SPEED) vel.multiplyScalar(MAX_SPEED / speed);

      pos.addScaledVector(vel, DT);

      pos.x = THREE.MathUtils.clamp(pos.x, -MAX_XZ, MAX_XZ);
      pos.z = THREE.MathUtils.clamp(pos.z, -MAX_XZ, MAX_XZ);
      pos.y = THREE.MathUtils.clamp(pos.y, -MAX_Y, MAX_Y);

      if (Math.abs(pos.x) >= MAX_XZ) vel.x = 0;
      if (Math.abs(pos.z) >= MAX_XZ) vel.z = 0;
      if (Math.abs(pos.y) >= MAX_Y) vel.y = 0;

      if (node.fixed) vel.set(0, 0, 0);
    }
  };

  const reset = () => {
    for (let idx = 0; idx < nodesArray.length; idx++) {
      velocitiesRef.current.get(nodesArray[idx]!.id)?.set(0, 0, 0);
    }
  };

  const freeze = useCallback(() => {
    isFrozenRef.current = true;
  }, []);

  const unfreeze = useCallback(() => {
    isFrozenRef.current = false;
  }, []);

  return {
    positions: positionsRef.current,
    velocities: velocitiesRef.current,
    update,
    reset,
    freeze,
    unfreeze,
    isFrozen: () => isFrozenRef.current,
  };
}
