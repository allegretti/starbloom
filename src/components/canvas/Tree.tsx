import * as THREE from 'three';
import { useMemo, useRef, ReactNode } from 'react';
import { useRouter } from 'next/router';
import { useFrame, GroupProps } from '@react-three/fiber';

import { NodeAtom, iconRegistry, DefaultIcon, useForceLayout, ForceNodeData, ForceLink } from './NodeAtom';
import { techIconMap, TechConfig } from '../../config/techIcons';

interface TreeProps extends GroupProps {
  route: string;
  positionY?: number;
  scale?: number;
}

function PhysicsNode({
  nodeId,
  positions,
  children,
}: {
  nodeId: string;
  positions: Map<string, THREE.Vector3>;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const pos = positions.get(nodeId);
    if (pos && groupRef.current) {
      groupRef.current.position.set(pos.x, pos.y, pos.z);
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {children}
    </group>
  );
}

function DynamicConnectionLine({
  sourceId,
  targetId,
  positions,
}: {
  sourceId: string;
  targetId: string;
  positions: Map<string, THREE.Vector3>;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const source = positions.get(sourceId);
    const target = positions.get(targetId);
    if (!source || !target || !meshRef.current) return;

    const direction = new THREE.Vector3().subVectors(target, source);
    const distance = direction.length();
    const midPoint = new THREE.Vector3().addVectors(source, target).multiplyScalar(0.5);

    meshRef.current.position.copy(midPoint);

    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().normalize(),
    );
    meshRef.current.quaternion.copy(quaternion);

    meshRef.current.scale.set(1, distance, 1);
  });

  return (
    <mesh ref={meshRef}>
      <cylinderGeometry args={[0.04, 0.04, 1, 8, 1, true]} />
      <meshBasicMaterial color='white' transparent opacity={0.4} />
    </mesh>
  );
}

function buildLinks(techMap: Record<string, TechConfig>): ForceLink[] {
  const links: ForceLink[] = [];
  const children = new Set<string>();
  const names = Object.keys(techMap);

  // Group children: link child → parent (prefix matching, same kind only)
  for (const a of names) {
    for (const b of names) {
      if (a === b) continue;
      const configA = techMap[a];
      const configB = techMap[b];
      if (!configA || !configB) continue;
      if (configA.kind !== configB.kind) continue;
      if (a.length >= 3 && b.length > a.length && b.startsWith(a)) {
        children.add(b);
        const restLen = Math.max(configA.scale ?? 1, configB.scale ?? 1) * 4 + 2;
        links.push({ source: a, target: b, stiffness: 0.3, restLength: restLen });
      }
    }
  }

  // Link parents + standalone nodes to package.json (skip children)
  for (const name of names) {
    if (name !== 'package.json' && !children.has(name)) {
      const config = techMap[name];
      const restLen = (config?.scale ?? 1) * 4 + 4;
      links.push({ source: 'package.json', target: name, stiffness: 0.15, restLength: restLen });
    }
  }

  return links;
}

export default function Tree({ route, positionY = -4, scale = 0.5, ...props }: TreeProps) {
  const router = useRouter();

  const nodes = useMemo(() => {
    const map = new Map<string, ForceNodeData>();
    for (const [name, config] of Object.entries(techIconMap)) {
      map.set(name, { id: name, label: config.label, kind: config.kind });
    }
    return map;
  }, []);

  const links = useMemo(() => buildLinks(techIconMap), []);

  const { positions, update } = useForceLayout(nodes, links, {
    repulsionStrength: 40,
    springStrength: 0.5,
    springRestLength: 5,
    damping: 0.92,
    centerForce: 0.02,
  });

  useFrame((_, delta) => {
    update(delta);
  });

  const nodesArray = useMemo(() => Array.from(nodes.values()), [nodes]);

  return (
    <group position={[0, positionY, 0]} scale={scale} {...props}>
      {links.map((link, i) => (
        <DynamicConnectionLine key={`link-${i}`} sourceId={link.source} targetId={link.target} positions={positions} />
      ))}

      {nodesArray.map((node) => {
        const config = techIconMap[node.id];
        if (!config) return null;
        const Icon = config.icon ? iconRegistry[config.icon] : undefined;

        return (
          <PhysicsNode key={node.id} nodeId={node.id} positions={positions}>
            <NodeAtom
              label={config.label}
              scale={config.scale ?? 1}
              onClickHandler={() => router.push(node.id === 'package.json' ? '/' : route)}
              primaryColor={config.color}
              textBgColor={config.textBgColor ?? config.color}
              Icon={Icon ?? DefaultIcon}
            />
          </PhysicsNode>
        );
      })}
    </group>
  );
}
