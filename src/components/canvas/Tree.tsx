import * as THREE from 'three';
import { useMemo, useRef, useEffect, useState, ReactNode } from 'react';
import { useFrame, GroupProps } from '@react-three/fiber';
import { motion } from 'framer-motion';

import {
  NodeAtom,
  iconRegistry,
  DefaultIcon,
  useForceLayout,
  useProgressiveCount,
  ForceNodeData,
  ForceLink,
} from './NodeAtom';
import { registerUnfreeze } from './physicsControl';
import type { TechConfig } from '../../config/techIcons';

interface TreeProps extends GroupProps {
  /** Project data: map of node id → TechConfig. Injected by the caller. */
  data: Record<string, TechConfig>;
  /** Called when a node is clicked. The caller decides navigation. */
  onNodeClick?: (nodeId: string) => void;
  positionY?: number;
  scale?: number;
}

function PhysicsNode({
  nodeId,
  parentId,
  positions,
  children,
  isFrozen,
}: {
  nodeId: string;
  parentId?: string;
  positions: Map<string, THREE.Vector3>;
  children: ReactNode;
  isFrozen: () => boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (isFrozen()) return;
    const pos = positions.get(nodeId);
    if (pos && groupRef.current) {
      groupRef.current.position.set(pos.x, pos.y, pos.z);

      if (parentId) {
        const parentPos = positions.get(parentId);
        if (parentPos) {
          const dx = pos.x - parentPos.x;
          const dz = pos.z - parentPos.z;
          const targetYaw = Math.atan2(dx, dz);
          const current = groupRef.current.rotation.y;
          let diff = targetYaw - current;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          groupRef.current.rotation.y = current + diff * 0.08;
        }
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {children}
    </group>
  );
}

// Reusable scratch objects for per-frame line updates (avoids ~3 allocations
// per link per frame — GC pressure with ~90 links at 60fps).
const lineDirection = new THREE.Vector3();
const lineMidPoint = new THREE.Vector3();
const lineUp = new THREE.Vector3(0, 1, 0);
const lineQuaternion = new THREE.Quaternion();

function DynamicConnectionLine({
  sourceId,
  targetId,
  positions,
  isFrozen,
}: {
  sourceId: string;
  targetId: string;
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (isFrozen()) return;
    const source = positions.get(sourceId);
    const target = positions.get(targetId);
    if (!source || !target || !meshRef.current) return;

    lineDirection.subVectors(target, source);
    const distance = lineDirection.length();
    lineMidPoint.addVectors(source, target).multiplyScalar(0.5);

    meshRef.current.position.copy(lineMidPoint);

    lineQuaternion.setFromUnitVectors(lineUp, lineDirection.normalize());
    meshRef.current.quaternion.copy(lineQuaternion);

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

  const GROUPS = ['root', 'package.json', 'devDeps', 'deps', 'npm-scripts', 'configs'];
  const isGroup = (n: string) => GROUPS.includes(n);

  // Root → package.json (everything hangs off the Root group)
  links.push({ source: 'root', target: 'package.json', stiffness: 0.3, restLength: 8 });

  // Radial from package.json: → Dev Deps, Deps, Scripts, Configs
  links.push({ source: 'package.json', target: 'devDeps', stiffness: 0.3, restLength: 8 });
  links.push({ source: 'package.json', target: 'deps', stiffness: 0.3, restLength: 8 });
  links.push({ source: 'package.json', target: 'npm-scripts', stiffness: 0.3, restLength: 8 });
  links.push({ source: 'package.json', target: 'configs', stiffness: 0.3, restLength: 8 });

  // Group @types/* under typescript
  for (const name of names) {
    if (name.startsWith('@types/') && techMap['typescript'] && techMap[name]) {
      children.add(name);
      const restLen = Math.max(0.8, techMap[name]?.scale ?? 0.5) * 4 + 2;
      links.push({ source: 'typescript', target: name, stiffness: 0.3, restLength: restLen });
    }
  }

  // Group children: link child → parent (prefix matching, same kind only, skip groups)
  for (const a of names) {
    for (const b of names) {
      if (a === b || isGroup(a) || isGroup(b)) continue;
      if (b.startsWith('@types/')) continue;
      const configA = techMap[a];
      const configB = techMap[b];
      if (!configA || !configB) continue;
      if (configA.kind !== configB.kind) continue;
      if (configA.kind === 'config' || configB.kind === 'config') continue;
      if (a.length >= 3 && b.length > a.length && b.startsWith(a)) {
        children.add(b);
        const restLen = Math.max(configA.scale ?? 1, configB.scale ?? 1) * 4 + 2;
        links.push({ source: a, target: b, stiffness: 0.3, restLength: restLen });
      }
    }
  }

  // Link non-group, non-child nodes to their group parent
  for (const name of names) {
    if (isGroup(name) || children.has(name)) continue;
    const config = techMap[name];
    if (!config) continue;

    let parent: string;
    if (
      name.startsWith('script:') ||
      name === 'lint' ||
      name === 'build' ||
      name === 'export' ||
      name === 'analyze' ||
      name === 'start'
    ) {
      parent = 'npm-scripts';
    } else if (config.kind === 'config') {
      parent = 'configs';
    } else if (config.kind === 'folder' || config.kind === 'file') {
      // Explicit hierarchy: 'src/components' → 'src', anything else → root
      const slash = name.lastIndexOf('/');
      parent = slash > 0 ? name.slice(0, slash) : 'root';
    } else if (config.kind === 'devDep') {
      parent = 'devDeps';
    } else {
      parent = 'deps';
    }

    const parentConfig = techMap[parent];
    const restLen = ((config.scale ?? 1) + (parentConfig?.scale ?? 1)) * 2 + 2;
    links.push({ source: parent, target: name, stiffness: 0.2, restLength: restLen });
  }

  return links;
}

const INHERITANCE_BREAKERS = new Set(['deps', 'devDeps']);

// Progressive reveal tuning: first batch appears immediately, then a new
// batch every 150ms until all nodes are mounted (~1.35s for ~90 nodes).
// Kind reveal priority: structural nodes (groups, packages) appear first,
// then filesystem folders/files, then config files (smallest/most numerous).
const KIND_PRIORITY: Record<string, number> = {
  group: 0,
  dep: 1,
  devDep: 2,
  folder: 3,
  file: 4,
  config: 5,
};

const REVEAL_INITIAL = 10;
const REVEAL_BATCH_SIZE = 10;
const REVEAL_DELAY_MS = 150;

// Auto-freeze tuning: physics sleeps once max node velocity stays below
// SETTLE_EPSILON for SETTLE_FRAMES consecutive frames (~1s at 60fps).
const SETTLE_EPSILON = 0.01;
const SETTLE_FRAMES = 60;

function buildParentMap(links: ForceLink[]): Map<string, string> {
  const parentOf = new Map<string, string>();
  for (const link of links) {
    if (!parentOf.has(link.target)) {
      parentOf.set(link.target, link.source);
    }
  }
  return parentOf;
}

function resolveEffectiveIcons(
  parentOf: Map<string, string>,
  techMap: Record<string, TechConfig>,
): Map<string, string | null> {
  const effective = new Map<string, string | null>();

  const resolve = (nodeId: string): string | null => {
    const cached = effective.get(nodeId);
    if (cached !== undefined) return cached;

    // Files are generic: never inherit a logo (render the default icon)
    if (techMap[nodeId]?.kind === 'file') {
      effective.set(nodeId, null);
      return null;
    }

    const own = techMap[nodeId]?.icon ?? null;
    if (own) {
      effective.set(nodeId, own);
      return own;
    }

    const parentId = parentOf.get(nodeId);
    if (!parentId || INHERITANCE_BREAKERS.has(parentId)) {
      effective.set(nodeId, null);
      return null;
    }

    const inherited = resolve(parentId);
    effective.set(nodeId, inherited);
    return inherited;
  };

  for (const id of Object.keys(techMap)) resolve(id);
  return effective;
}

export default function Tree({ data, onNodeClick, positionY = -4, scale = 0.5, ...props }: TreeProps) {
  const prevDataRef = useRef<Record<string, TechConfig> | null>(null);

  // Update prevData ref when data changes
  useEffect(() => {
    prevDataRef.current = data;
  }, [data]);

  const nodes = useMemo(() => {
    const map = new Map<string, ForceNodeData>();
    for (const [name, config] of Object.entries(data)) {
      map.set(name, { id: name, label: config.label, kind: config.kind, yTarget: config.yTarget });
    }
    return map;
  }, [data]);

  const links = useMemo(() => buildLinks(data), [data]);

  const parentOf = useMemo(() => buildParentMap(links), [links]);

  const effectiveIcons = useMemo(() => resolveEffectiveIcons(parentOf, data), [parentOf, data]);

  const { positions, velocities, update, freeze, unfreeze, isFrozen } = useForceLayout(nodes, links, {
    repulsionStrength: 40,
    springStrength: 0.5,
    springRestLength: 5,
    damping: 0.92,
    centerForce: 0.02,
  });

  // Register unfreeze so Scene's OrbitControls can wake physics on interaction
  useEffect(() => registerUnfreeze(unfreeze), [unfreeze]);

  // Auto-freeze physics once the layout settles (max velocity below epsilon
  // for SETTLE_FRAMES consecutive frames) to stop the O(N²) simulation cost.
  const settleCounterRef = useRef(0);
  useFrame((_, delta) => {
    if (isFrozen()) return;
    update(delta);

    let maxSpeed = 0;
    velocities.forEach((vel) => {
      const speed = vel.length();
      if (speed > maxSpeed) maxSpeed = speed;
    });

    if (maxSpeed < SETTLE_EPSILON) {
      settleCounterRef.current += 1;
      if (settleCounterRef.current >= SETTLE_FRAMES) {
        freeze();
      }
    } else {
      settleCounterRef.current = 0;
    }
  });

  const nodesArray = useMemo(
    () =>
      Array.from(nodes.values()).sort((a, b) => {
        const pa = KIND_PRIORITY[a.kind ?? ''] ?? 99;
        const pb = KIND_PRIORITY[b.kind ?? ''] ?? 99;
        return pa - pb;
      }),
    [nodes],
  );

  // Diff state: track which nodes are added/removed/unchanged between data updates
  const diffState = useMemo(() => {
    const prev = prevDataRef.current || {};
    const next = data;
    const added = new Set(Object.keys(next).filter((k) => !Object.keys(prev).includes(k)));
    const removed = new Set(Object.keys(prev).filter((k) => !Object.keys(next).includes(k)));
    const unchanged = new Set(Object.keys(next).filter((k) => Object.keys(prev).includes(k)));
    return { added, removed, unchanged };
  }, [data]);

  // Reveal nodes progressively in batches to spread the cost of mounting
  // Text/SVG-heavy atoms over time instead of all at once at startup.
  const revealedCount = useProgressiveCount(nodesArray.length, REVEAL_INITIAL, REVEAL_BATCH_SIZE, REVEAL_DELAY_MS);
  const visibleNodes = useMemo(() => nodesArray.slice(0, revealedCount), [nodesArray, revealedCount]);
  // Only draw links once BOTH endpoints are revealed (no dangling lines)
  const revealedSet = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleLinks = useMemo(
    () => links.filter((l) => revealedSet.has(l.source) && revealedSet.has(l.target)),
    [links, revealedSet],
  );

  return (
    <group position={[0, positionY, 0]} scale={scale} {...props}>
      {visibleLinks.map((link) => (
        <DynamicConnectionLine
          key={`link-${link.source}-${link.target}`}
          sourceId={link.source}
          targetId={link.target}
          positions={positions}
          isFrozen={isFrozen}
        />
      ))}

      {visibleNodes.map((node) => {
        const config = data[node.id];
        if (!config) return null;
        const iconKey = effectiveIcons.get(node.id);
        const Icon = iconKey ? iconRegistry[iconKey] : undefined;
        const BadgeIcon = config.badge ? iconRegistry[config.badge] : undefined;

        return (
          <PhysicsNode
            key={node.id}
            nodeId={node.id}
            parentId={parentOf.get(node.id)}
            positions={positions}
            isFrozen={isFrozen}
          >
            <NodeAtom
              label={config.label}
              scale={config.scale ?? 1}
              onClickHandler={() => onNodeClick?.(node.id)}
              primaryColor={config.color}
              textBgColor={config.textBgColor ?? config.color}
              Icon={Icon ?? DefaultIcon}
              BadgeIcon={BadgeIcon}
              diffState={
                diffState.added.has(node.id) ? 'added' : diffState.removed.has(node.id) ? 'removed' : 'unchanged'
              }
            />
          </PhysicsNode>
        );
      })}
    </group>
  );
}
