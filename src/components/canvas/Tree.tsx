import * as THREE from 'three';
import { useMemo, useRef, useEffect, ReactNode } from 'react';
import { useFrame, GroupProps } from '@react-three/fiber';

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
import { DiffHalos } from './DiffHalos';
import { useDiffPlayback } from './useDiffPlayback';
import { diffScans } from '@/lib/gitDiff';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';
import type { TechConfig } from '../../config/techIcons';

export interface TreeDiff {
  baseRef: string;
  /** Scan of the base ref, used to render the removed nodes as ghosts. */
  base: Record<string, TechConfig>;
}

interface TreeProps extends GroupProps {
  /** Project data: map of node id → TechConfig. Injected by the caller. */
  data: Record<string, TechConfig>;
  /** Called when a node is clicked. The caller decides navigation. */
  onNodeClick?: (nodeId: string) => void;
  positionY?: number;
  scale?: number;
  /** When set, plays an added/removed diff against this base scan. */
  diff?: TreeDiff | null;
}

const EMPTY_IDS: string[] = [];

function PhysicsNode({
  nodeId,
  parentId,
  positions,
  isFrozen,
  exiting = false,
  children,
}: {
  nodeId: string;
  parentId?: string;
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  exiting?: boolean;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  // Position must be applied at least once even if physics is already frozen
  // (nodes can mount after the layout settles, e.g. a late diff entrance).
  const syncedRef = useRef(false);
  const exitProgressRef = useRef(0);
  const exitFromRef = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const pos = positions.get(nodeId);
    if (!pos) return;

    if (exiting) {
      if (exitProgressRef.current === 0) exitFromRef.current.copy(group.position);
      exitProgressRef.current = Math.min(1, exitProgressRef.current + delta / DIFF_TRANSITION_S);

      // Fade out while drifting back to the root (ease-in).
      const target = positions.get('root');
      const t = exitProgressRef.current * exitProgressRef.current;
      group.position.set(
        exitFromRef.current.x + ((target?.x ?? 0) - exitFromRef.current.x) * t,
        exitFromRef.current.y + ((target?.y ?? 0) - exitFromRef.current.y) * t,
        exitFromRef.current.z + ((target?.z ?? 0) - exitFromRef.current.z) * t,
      );
      return;
    }

    if (isFrozen() && syncedRef.current) return;

    group.position.set(pos.x, pos.y, pos.z);
    syncedRef.current = true;

    if (parentId) {
      const parentPos = positions.get(parentId);
      if (parentPos) {
        const dx = pos.x - parentPos.x;
        const dz = pos.z - parentPos.z;
        const targetYaw = Math.atan2(dx, dz);
        const current = group.rotation.y;
        let diff = targetYaw - current;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        group.rotation.y = current + diff * 0.08;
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
  const syncedRef = useRef(false);

  useFrame(() => {
    if (isFrozen() && syncedRef.current) return;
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
    syncedRef.current = true;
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
// batch every 300ms until all nodes are mounted (~2.7s for ~90 nodes).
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
const REVEAL_DELAY_MS = 300;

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

export default function Tree({ data, onNodeClick, positionY = -4, scale = 0.5, diff = null, ...props }: TreeProps) {
  const diffResult = useMemo(() => (diff ? diffScans(diff.base, data, diff.baseRef) : null), [diff, data]);
  const addedIds = useMemo(() => (diffResult ? Array.from(diffResult.added) : EMPTY_IDS), [diffResult]);
  const removedIds = useMemo(() => (diffResult ? Array.from(diffResult.removed) : EMPTY_IDS), [diffResult]);

  const playback = useDiffPlayback({ active: diff !== null, addedIds, removedIds });

  const addedSet = useMemo(() => new Set(addedIds), [addedIds]);
  const removedSet = useMemo(() => new Set(removedIds), [removedIds]);
  const enteredSet = useMemo(() => new Set(playback.entered), [playback.entered]);
  const exitingSet = useMemo(() => new Set(playback.exiting), [playback.exiting]);
  const goneSet = useMemo(() => new Set(playback.gone), [playback.gone]);

  // Current data + the base-only nodes that are still visible. Once a ghost
  // finishes its exit it leaves the layout, so the rest of the tree closes the
  // gap during the final re-settle.
  const layoutData = useMemo(() => {
    if (!diff || removedIds.length === 0) return data;
    const merged: Record<string, TechConfig> = { ...data };
    for (const id of removedIds) {
      if (goneSet.has(id)) continue;
      const config = diff.base[id];
      if (config) merged[id] = config;
    }
    return merged;
  }, [data, diff, removedIds, goneSet]);

  const links = useMemo(() => buildLinks(layoutData), [layoutData]);

  const parentOf = useMemo(() => buildParentMap(links), [links]);

  const nodes = useMemo(() => {
    const map = new Map<string, ForceNodeData>();
    for (const [name, config] of Object.entries(layoutData)) {
      map.set(name, {
        id: name,
        label: config.label,
        kind: config.kind,
        yTarget: config.yTarget,
        parentId: parentOf.get(name),
      });
    }
    return map;
  }, [layoutData, parentOf]);

  const effectiveIcons = useMemo(() => resolveEffectiveIcons(parentOf, layoutData), [parentOf, layoutData]);

  const { positions, velocities, update, freeze, unfreeze, isFrozen } = useForceLayout(nodes, links, {
    repulsionStrength: 40,
    springStrength: 0.5,
    springRestLength: 5,
    damping: 0.92,
    centerForce: 0.02,
  });

  // Register unfreeze so Scene's OrbitControls can wake physics on interaction
  useEffect(() => registerUnfreeze(unfreeze), [unfreeze]);

  // A new diff must re-accommodate the whole tree: a diff can add or drop a lot
  // of nodes, and we cannot know beforehand how much the layout changes. Wake
  // the simulation; the auto-freeze below keeps it awake until the playback is
  // over AND the last node has settled.
  const diffKey = diff?.baseRef ?? '';
  useEffect(() => {
    if (diffKey) unfreeze();
  }, [diffKey, unfreeze]);

  const playbackActiveRef = useRef(playback.active);
  playbackActiveRef.current = playback.active;

  // Auto-freeze physics once the layout settles (max velocity below epsilon
  // for SETTLE_FRAMES consecutive frames) to stop the O(N²) simulation cost.
  const settleCounterRef = useRef(0);
  useFrame((_, delta) => {
    if (isFrozen()) return;
    update(delta);

    // Never freeze mid-playback: wait for the last stagger to fire and the
    // last node to find its place.
    if (playbackActiveRef.current) {
      settleCounterRef.current = 0;
      return;
    }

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

  // Nodes that must not render yet: added ones waiting for their turn, and
  // removed ones whose exit animation already finished.
  const hidden = useMemo(() => {
    const set = new Set<string>();
    if (!diffResult) return set;
    for (const id of addedIds) {
      if (!enteredSet.has(id)) set.add(id);
    }
    for (const id of playback.gone) set.add(id);
    return set;
  }, [diffResult, addedIds, enteredSet, playback.gone]);

  const renderNodes = useMemo(() => nodesArray.filter((node) => !hidden.has(node.id)), [nodesArray, hidden]);

  // Exiting nodes detach from the tree before drifting to the root, so a link
  // is never drawn to a position the node no longer occupies.
  const renderLinks = useMemo(
    () =>
      links.filter(
        (link) =>
          !hidden.has(link.source) &&
          !hidden.has(link.target) &&
          !exitingSet.has(link.source) &&
          !exitingSet.has(link.target),
      ),
    [links, hidden, exitingSet],
  );

  // Reveal nodes progressively in batches to spread the cost of mounting
  // Text/SVG-heavy atoms over time instead of all at once at startup. During a
  // diff the playback owns the choreography, so reveal everything.
  const revealAll = diff !== null;
  const revealedCount = useProgressiveCount(nodesArray.length, REVEAL_INITIAL, REVEAL_BATCH_SIZE, REVEAL_DELAY_MS);
  const revealedIds = useMemo(() => {
    if (revealAll) return null;
    return new Set(nodesArray.slice(0, revealedCount).map((node) => node.id));
  }, [revealAll, nodesArray, revealedCount]);

  const visibleNodes = useMemo(
    () => (revealedIds ? renderNodes.filter((node) => revealedIds.has(node.id)) : renderNodes),
    [renderNodes, revealedIds],
  );

  const visibleLinks = useMemo(
    () =>
      revealedIds
        ? renderLinks.filter((link) => revealedIds.has(link.source) && revealedIds.has(link.target))
        : renderLinks,
    [renderLinks, revealedIds],
  );

  const enteredAddedIds = useMemo(() => addedIds.filter((id) => enteredSet.has(id)), [addedIds, enteredSet]);

  // Halos only while the ghost still exists in the layout.
  const exitingVisibleIds = useMemo(
    () => playback.exiting.filter((id) => !goneSet.has(id)),
    [playback.exiting, goneSet],
  );

  const nodeScales = useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, config] of Object.entries(layoutData)) map.set(id, config.scale ?? 1);
    return map;
  }, [layoutData]);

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
        const config = layoutData[node.id];
        if (!config) return null;
        const iconKey = effectiveIcons.get(node.id);
        const Icon = iconKey ? iconRegistry[iconKey] : undefined;
        const BadgeIcon = config.badge ? iconRegistry[config.badge] : undefined;
        const isAdded = addedSet.has(node.id);
        const isRemoved = removedSet.has(node.id);

        return (
          <PhysicsNode
            key={node.id}
            nodeId={node.id}
            parentId={parentOf.get(node.id)}
            positions={positions}
            isFrozen={isFrozen}
            exiting={exitingSet.has(node.id)}
          >
            <NodeAtom
              label={config.label}
              scale={config.scale ?? 1}
              onClickHandler={() => onNodeClick?.(node.id)}
              primaryColor={config.color}
              textBgColor={config.textBgColor ?? config.color}
              Icon={Icon ?? DefaultIcon}
              BadgeIcon={BadgeIcon}
              diffState={isAdded ? 'added' : isRemoved ? 'removed' : 'unchanged'}
              entering={isAdded}
              exiting={exitingSet.has(node.id)}
            />
          </PhysicsNode>
        );
      })}

      {enteredAddedIds.length > 0 && (
        <DiffHalos
          ids={enteredAddedIds}
          color='#34d399'
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
        />
      )}

      {exitingVisibleIds.length > 0 && (
        <DiffHalos
          ids={exitingVisibleIds}
          color='#f87171'
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
        />
      )}
    </group>
  );
}
