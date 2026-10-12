import { useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';

interface ForceNodeData {
  id: string;
  label: string;
  fixed?: boolean;
  position?: THREE.Vector3;
  velocity?: THREE.Vector3;
}

interface ForceLink {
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
  stabilizationTime?: number;
  fps?: number;
}

interface ForceLayoutResult {
  positions: Map<string, THREE.Vector3>;
  velocities: Map<string, THREE.Vector3>;
  update: (delta: number) => void;
  reset: () => void;
  freeze: () => void;
  unfreeze: () => void;
}

export function useForceLayout(
  nodes: Map<string, ForceNodeData>,
  links: Array<ForceLink>,
  config: ForceLayoutConfig = {}
): ForceLayoutResult {
  const {
    repulsionStrength = 500,
    springStrength = 0.1,
    springRestLength = 8,
    damping = 0.9,
    centerForce = 0.01,
    stabilizationTime = 3000,
    fps = 60,
  } = config;

  // Refs para estado da simulação
  const positionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const velocitiesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const forcesRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const lastTimeRef = useRef<number>(0);
  const isFrozenRef = useRef<boolean>(false);

  // Inicializar posições e velocidades ao montar (run once)
  useEffect(() => {
    // Limpar mapas anteriores
    positionsRef.current.clear();
    velocitiesRef.current.clear();
    forcesRef.current.clear();

    const nodesArray = Array.from(nodes.values());

    for (let idx = 0; idx < nodesArray.length; idx++) {
      // Usando ! non-null assertion - sabemos que o mapa tem valores
      const node: ForceNodeData = nodesArray[idx]!;
      // Posicionar: distribuição circular baseada no índice
      const theta = (idx / nodesArray.length) * Math.PI * 2 + Math.random() * 0.5;
      const phi = Math.random() * Math.PI;
      const radius = 12;

      positionsRef.current.set(node.id, new THREE.Vector3(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      ));

      velocitiesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
      forcesRef.current.set(node.id, new THREE.Vector3(0, 0, 0));
    }

    lastTimeRef.current = Date.now();
  }, [nodes]); // Depende do mapa de nós

  // Loop de física a cada frame
  const update = (delta: number) => {
    if (isFrozenRef.current) return;

    const now = Date.now();
    const dt = (delta / 1000) * (fps / 60);
    const nodesArray = Array.from(nodes.values());

    // Reset total de forças
    for (let idx = 0; idx < nodesArray.length; idx++) {
      // Usando ! non-null assertion
      forcesRef.current.set(nodesArray[idx]!.id, new THREE.Vector3(0, 0, 0));
    }

    // 1. Repulsão Coulomb entre todos os pares (O(n²))
    for (let i = 0; i < nodesArray.length; i++) {
      const nodeI: ForceNodeData = nodesArray[i]!;
      const posI = positionsRef.current.get(nodeI.id)!;
      const velI = velocitiesRef.current.get(nodeI.id)!;

      for (let j = i + 1; j < nodesArray.length; j++) {
        const nodeJ: ForceNodeData = nodesArray[j]!;
        const posJ = positionsRef.current.get(nodeJ.id)!;
        const velJ = velocitiesRef.current.get(nodeJ.id)!;

        const dx = posI.x - posJ.x;
        const dy = posI.y - posJ.y;
        const dz = posI.z - posJ.z;
        const distance = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 1);

        // F = k / r²
        const repulsionForce = repulsionStrength / (distance * distance);

        const fx = (dx / distance) * repulsionForce;
        const fy = (dy / distance) * repulsionForce;
        const fz = (dz / distance) * repulsionForce;

        // Aplicar força oposta nos dois nós
        forcesRef.current.get(nodeI.id)!.x += fx;
        forcesRef.current.get(nodeI.id)!.y += fy;
        forcesRef.current.get(nodeI.id)!.z += fz;

        forcesRef.current.get(nodeI.id)!.x -= fx;
        forcesRef.current.get(nodeI.id)!.y -= fy;
        forcesRef.current.get(nodeI.id)!.z -= fz;
      }
    }

    // 2. Atração via molas (nós conectados)
    for (const link of links) {
      const sourcePos = positionsRef.current.get(link.source);
      const targetPos = positionsRef.current.get(link.target);

      if (sourcePos && targetPos) {
        const dx = targetPos.x - sourcePos.x;
        const dy = targetPos.y - sourcePos.y;
        const dz = targetPos.z - sourcePos.z;
        const distance = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 1);

        const delta = distance - (link.restLength || springRestLength);
        const springForce = -springStrength * delta;

        const fx = (dx / distance) * springForce;
        const fy = (dy / distance) * springForce;
        const fz = (dz / distance) * springForce;

        const sourceForce = forcesRef.current.get(link.source)!;
        const targetForce = forcesRef.current.get(link.target)!;

        sourceForce.x += fx;
        sourceForce.y += fy;
        sourceForce.z += fz;

        targetForce.x -= fx;
        targetForce.y -= fy;
        targetForce.z -= fz;
      }
    }

    // 3. Força central (puxar para o centro)
    if (centerForce > 0) {
      for (let idx = 0; idx < nodesArray.length; idx++) {
        // Usando ! non-null assertion
        const node: ForceNodeData = nodesArray[idx]!;
        const pos = positionsRef.current.get(node.id)!;
        const fx = -centerForce * pos.x;
        const fy = -centerForce * pos.y;
        const fz = -centerForce * pos.z;
        const f = forcesRef.current.get(node.id)!;
        f.x += fx;
        f.y += fy;
        f.z += fz;
      }
    }

    // 4. Atualizar velocidades e posições
    for (let idx = 0; idx < nodesArray.length; idx++) {
      // Usando ! non-null assertion
      const node: ForceNodeData = nodesArray[idx]!;
      const vel = velocitiesRef.current.get(node.id)!;
      const force = forcesRef.current.get(node.id)!;
      const mass = node.fixed ? 0.001 : 1;

      // vel += F/m * dt
      vel.x += (force.x / mass) * dt;
      vel.y += (force.y / mass) * dt;
      vel.z += (force.z / mass) * dt;

      // Aplicar damping
      vel.x *= damping;
      vel.y *= damping;
      vel.z *= damping;

      // pos += v * dt
      const pos = positionsRef.current.get(node.id)!;
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      pos.z += vel.z * dt;

      // Nós fixos: posição permanece, velocidade zerada
      if (node.fixed) {
        vel.set(0, 0, 0);
      }
    }
  };

  // Reiniciar mantendo posições atuais
  const reset = () => {
    const nodesArray = Array.from(nodes.values());
    for (let idx = 0; idx < nodesArray.length; idx++) {
      // Usando ! non-null assertion
      velocitiesRef.current.set(nodesArray[idx]!.id, new THREE.Vector3(0, 0, 0));
    }
  };

  // Congelar/descongelar
  const freeze = () => {
    isFrozenRef.current = true;
  };
  const unfreeze = () => {
    isFrozenRef.current = false;
  };

  return {
    positions: positionsRef.current,
    velocities: velocitiesRef.current,
    update,
    reset,
    freeze,
    unfreeze,
  };
}