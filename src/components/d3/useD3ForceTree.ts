import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCollide,
  forceX,
  forceY,
  type ForceLink,
  type Simulation,
  type SimulationNodeDatum,
  type SimulationLinkDatum,
} from 'd3-force';
import type { TechConfig } from '@/config/techIcons';
import type { TreeDiff } from '@/components/canvas/Tree';
import type { D3Layout } from '@/context/SettingsContext';
import { buildLinks, buildParentMap, resolveEffectiveIcons } from '@/lib/treeGraph';
import { diffScans } from '@/lib/gitDiff';
import { calculateSizeBounds, calculateNodeScale } from '@/lib/nodeSize';
import { radialTidyTreeLayout } from './D3Layouts';

export interface D3NodeDatum extends SimulationNodeDatum {
  id: string;
  config: TechConfig;
  radius: number;
  kind: TechConfig['kind'];
  depth: number;
  parentId?: string;
  childrenCount: number;
  effectiveIcon?: string | null;
  diffState: 'added' | 'removed' | 'modified' | 'normal';
}

export interface D3LinkDatum extends SimulationLinkDatum<D3NodeDatum> {
  id: string;
  source: string | D3NodeDatum;
  target: string | D3NodeDatum;
  stiffness?: number;
  restLength?: number;
}

export type D3NodeStyle = 'deluxe' | 'classic';

export interface UseD3ForceTreeOptions {
  data: Record<string, TechConfig> | null;
  diff?: TreeDiff | null;
  nodeStyle?: D3NodeStyle;
  d3Layout?: D3Layout;
  width?: number;
  height?: number;
  autoFreeze?: boolean;
  proportionalSizing?: boolean;
  minNodeScale?: number;
  maxNodeScale?: number;
  isBlooming?: boolean;
  onTick?: (nodes: D3NodeDatum[], links: D3LinkDatum[]) => void;
}

export interface UseD3ForceTreeResult {
  nodes: D3NodeDatum[];
  links: D3LinkDatum[];
  isSettled: boolean;
  simulation: Simulation<D3NodeDatum, D3LinkDatum> | null;
  reheat: () => void;
  resetPositions: () => void;
  getNodeById: (id: string) => D3NodeDatum | undefined;
}

/**
 * Computes node collision & display radius inspired by Gource directory area physics.
 * In Gource: dir_radius = max(1.0, sqrt(dir_area) * padding)
 */
export function computeNodeRadius(
  nodeId: string,
  kind: TechConfig['kind'],
  childrenCount: number,
  style: D3NodeStyle,
  scaleMultiplier = 1.0,
  proportionalSizing = true,
): number {
  if (!proportionalSizing) {
    return style === 'classic' ? 7 : 16;
  }

  if (style === 'classic') {
    if (nodeId === 'root') return Math.max(12, Math.min(32, Math.round(16 * scaleMultiplier)));
    if (kind === 'folder' || kind === 'group') {
      const base = Math.min(24, Math.max(10, 8 + Math.sqrt(childrenCount) * 2.2));
      return Math.max(6, Math.min(36, Math.round(base * scaleMultiplier)));
    }
    const base = kind === 'dep' || kind === 'devDep' ? 8 : 5;
    return Math.max(4, Math.min(28, Math.round(base * scaleMultiplier)));
  }

  // Deluxe style (with plates and SVG tech icons)
  if (nodeId === 'root') return Math.max(22, Math.min(48, Math.round(32 * scaleMultiplier)));
  if (kind === 'folder' || kind === 'group') {
    const base = Math.min(38, Math.max(24, 20 + Math.sqrt(childrenCount) * 3.5));
    return Math.max(14, Math.min(52, Math.round(base * scaleMultiplier)));
  }
  const base = kind === 'dep' || kind === 'devDep' ? 20 : 14;
  return Math.max(10, Math.min(40, Math.round(base * scaleMultiplier)));
}

/**
 * Gource-inspired radial outward bias force.
 * Each directory pushes children outwards along the vector between its grandparent and parent,
 * preventing branch crossing and creating an organic botanical tree growth.
 */
interface GourceRadialForce {
  (alpha: number): void;
  initialize: (initNodes: D3NodeDatum[]) => void;
  setParentMap: (next: Map<string, string>) => void;
}

function forceGourceRadial(initialParentMap: Map<string, string>, strength = 0.04): GourceRadialForce {
  let parentMap = initialParentMap;
  let nodes: D3NodeDatum[] = [];
  const nodeMap = new Map<string, D3NodeDatum>();

  const force = ((alpha: number) => {
    const k = alpha * strength * 20;

    for (const node of nodes) {
      if (!node.parentId || node.x === undefined || node.y === undefined) continue;

      const parent = nodeMap.get(node.parentId);
      if (!parent || parent.x === undefined || parent.y === undefined) continue;

      const grandparent = parent.parentId ? nodeMap.get(parent.parentId) : undefined;

      let dirX = 0;
      let dirY = 0;

      if (grandparent && grandparent.x !== undefined && grandparent.y !== undefined) {
        dirX = parent.x - grandparent.x;
        dirY = parent.y - grandparent.y;
      } else {
        // Fallback: outward from (0, 0)
        dirX = parent.x;
        dirY = parent.y;
      }

      const len = Math.hypot(dirX, dirY);
      if (len > 0.001) {
        node.vx = (node.vx ?? 0) + (dirX / len) * k;
        node.vy = (node.vy ?? 0) + (dirY / len) * k;
      }
    }
  }) as GourceRadialForce;

  force.initialize = (initNodes: D3NodeDatum[]) => {
    nodes = initNodes;
    nodeMap.clear();
    for (const node of initNodes) {
      nodeMap.set(node.id, node);
    }
  };
  force.setParentMap = (next: Map<string, string>) => {
    parentMap = next;
    void parentMap;
  };

  return force;
}

export function useD3ForceTree({
  data,
  diff,
  nodeStyle = 'deluxe',
  d3Layout = 'force',
  width = 1000,
  height = 800,
  autoFreeze = true,
  proportionalSizing = true,
  minNodeScale = 0.7,
  maxNodeScale = 2.2,
  isBlooming = false,
  onTick,
}: UseD3ForceTreeOptions): UseD3ForceTreeResult {
  const simulationRef = useRef<Simulation<D3NodeDatum, D3LinkDatum> | null>(null);
  const isBloomingRef = useRef(isBlooming);
  isBloomingRef.current = isBlooming;
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  // Release continuous bloom momentum once the last batch has sprouted
  useEffect(() => {
    if (!isBlooming && simulationRef.current) {
      simulationRef.current.alphaTarget(0);
    }
  }, [isBlooming]);
  const widthRef = useRef(width);
  widthRef.current = width;
  const heightRef = useRef(height);
  heightRef.current = height;
  const [nodes, setNodes] = useState<D3NodeDatum[]>([]);
  const [links, setLinks] = useState<D3LinkDatum[]>([]);
  const [isSettled, setIsSettled] = useState(false);

  // Persistent coordinates cache for incremental updates (avoids reshuffling when branches switch)
  const posCacheRef = useRef<Map<string, { x: number; y: number; vx: number; vy: number }>>(new Map());
  const nodeMapRef = useRef<Map<string, D3NodeDatum>>(new Map());
  const liveNodesRef = useRef<Map<string, D3NodeDatum>>(new Map());
  const simConfigKeyRef = useRef<string>('');
  const gourceForceRef = useRef<GourceRadialForce | null>(null);
  const currentNodesRef = useRef<D3NodeDatum[]>([]);
  const currentLinksRef = useRef<D3LinkDatum[]>([]);
  const lastTickCommitRef = useRef<number>(0);

  // Stop simulation only on unmount so incremental bloom batches keep momentum smoothly
  useEffect(() => {
    return () => {
      simulationRef.current?.stop();
      simulationRef.current = null;
    };
  }, []);

  const diffBase = diff?.base;
  const diffBaseRef = diff?.baseRef;

  // Merge current scan and base diff (with ghosts for removed nodes)
  const mergedMap = useMemo(() => {
    if (!data) return {};
    const map: Record<string, TechConfig> = { ...data };

    if (diffBase) {
      for (const [id, cfg] of Object.entries(diffBase)) {
        if (!map[id]) {
          map[id] = { ...cfg, label: `${cfg.label} (removed)` };
        }
      }
    }
    return map;
  }, [data, diffBase]);

  // Compute diff states
  const diffStateMap = useMemo(() => {
    const states = new Map<string, 'added' | 'removed' | 'modified' | 'normal'>();
    if (!data || !diffBase || !diffBaseRef) return states;

    const res = diffScans(diffBase, data, diffBaseRef);
    res.added.forEach((id) => states.set(id, 'added'));
    res.removed.forEach((id) => states.set(id, 'removed'));
    res.modified.forEach((id) => states.set(id, 'modified'));
    return states;
  }, [data, diffBase, diffBaseRef]);

  useEffect(() => {
    if (!data || Object.keys(mergedMap).length === 0) {
      if (simulationRef.current) {
        simulationRef.current.stop();
        simulationRef.current = null;
      }
      setNodes([]);
      setLinks([]);
      return;
    }

    const rawLinks = buildLinks(mergedMap);
    const parentMap = buildParentMap(rawLinks);
    const effectiveIcons = resolveEffectiveIcons(parentMap, mergedMap);

    // Count children per parent
    const childCounts = new Map<string, number>();
    for (const link of rawLinks) {
      const src = link.source;
      childCounts.set(src, (childCounts.get(src) ?? 0) + 1);
    }

    // Compute depth from root
    const depthMap = new Map<string, number>();
    depthMap.set('root', 0);
    const getDepth = (id: string, visited = new Set<string>()): number => {
      if (depthMap.has(id)) return depthMap.get(id)!;
      if (visited.has(id)) return 1;
      visited.add(id);
      const parent = parentMap.get(id);
      if (!parent) return 1;
      const d = getDepth(parent, visited) + 1;
      depthMap.set(id, d);
      return d;
    };

    const sizeBounds = calculateSizeBounds(mergedMap);
    const configKey = `${d3Layout}|${nodeStyle}|${proportionalSizing}|${minNodeScale}|${maxNodeScale}`;
    const canUpdateInPlace =
      d3Layout === 'force' &&
      simulationRef.current !== null &&
      simConfigKeyRef.current === configKey &&
      liveNodesRef.current.size > 0;

    // Prepare node objects (reusing live simulation objects on incremental updates to prevent jitter)
    const nextLiveMap = new Map<string, D3NodeDatum>();
    const newNodes: D3NodeDatum[] = Object.entries(mergedMap).map(([id, config]) => {
      const parentId = parentMap.get(id);
      const childrenCount = childCounts.get(id) ?? 0;
      const depth = getDepth(id);
      const scaleMultiplier = calculateNodeScale(config, sizeBounds, minNodeScale, maxNodeScale, proportionalSizing);
      const radius = computeNodeRadius(id, config.kind, childrenCount, nodeStyle, scaleMultiplier, proportionalSizing);
      const diffState = diffStateMap.get(id) ?? 'normal';
      const effectiveIcon = effectiveIcons.get(id) ?? config.icon;

      if (canUpdateInPlace) {
        const existing = liveNodesRef.current.get(id);
        if (existing) {
          existing.config = config;
          existing.radius = radius;
          existing.kind = config.kind;
          existing.depth = depth;
          existing.parentId = parentId;
          existing.childrenCount = childrenCount;
          existing.effectiveIcon = effectiveIcon;
          existing.diffState = diffState;
          nextLiveMap.set(id, existing);
          return existing;
        }
      }

      const cached = posCacheRef.current.get(id);
      const liveParent = parentId ? liveNodesRef.current.get(parentId) : undefined;

      let initialX: number | undefined = cached?.x;
      let initialY: number | undefined = cached?.y;

      // If new node, seed position near live parent position (or cached parent position)
      if (initialX === undefined && liveParent && liveParent.x !== undefined && liveParent.y !== undefined) {
        const angle = Math.random() * Math.PI * 2;
        const seedDist = radius + 18;
        initialX = liveParent.x + Math.cos(angle) * seedDist;
        initialY = liveParent.y + Math.sin(angle) * seedDist;
      } else if (initialX === undefined && parentId && posCacheRef.current.has(parentId)) {
        const parentPos = posCacheRef.current.get(parentId)!;
        const angle = Math.random() * Math.PI * 2;
        const seedDist = radius + 18;
        initialX = parentPos.x + Math.cos(angle) * seedDist;
        initialY = parentPos.y + Math.sin(angle) * seedDist;
      }

      const datum: D3NodeDatum = {
        id,
        config,
        radius,
        kind: config.kind,
        depth,
        parentId,
        childrenCount,
        effectiveIcon,
        diffState,
        x: initialX,
        y: initialY,
        vx: cached?.vx ?? 0,
        vy: cached?.vy ?? 0,
      };
      nextLiveMap.set(id, datum);
      return datum;
    });

    // Prepare link objects
    const nodeMap = new Map<string, D3NodeDatum>();
    nodeMapRef.current.clear();
    for (const node of newNodes) {
      nodeMap.set(node.id, node);
      nodeMapRef.current.set(node.id, node);
    }
    liveNodesRef.current = nextLiveMap;

    const newLinks: D3LinkDatum[] = rawLinks
      .filter((l) => nodeMap.has(l.source) && nodeMap.has(l.target))
      .map((l) => ({
        id: `${l.source}->${l.target}`,
        source: l.source,
        target: l.target,
        stiffness: l.stiffness,
        restLength: l.restLength,
      }));

    currentNodesRef.current = newNodes;
    currentLinksRef.current = newLinks;

    // Fast path: update running force simulation in-place during incremental bloom / diff updates
    if (canUpdateInPlace && simulationRef.current) {
      const sim = simulationRef.current;
      sim.nodes(newNodes);
      const linkForce = sim.force('link') as ForceLink<D3NodeDatum, D3LinkDatum> | undefined;
      linkForce?.links(newLinks);
      gourceForceRef.current?.setParentMap(parentMap);
      setIsSettled(false);
      sim.alphaTarget(isBloomingRef.current ? 0.14 : 0);
      if (sim.alpha() < 0.16) sim.alpha(0.16);
      sim.restart();
      setNodes([...newNodes]);
      setLinks([...newLinks]);
      return;
    }

    // Stop any previous D3 simulation before switching or rebuilding layout
    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }
    simConfigKeyRef.current = configKey;

    if (d3Layout === 'radial') {
      const layoutResult = radialTidyTreeLayout(mergedMap, widthRef.current, heightRef.current);
      const posById = new Map<string, { x: number; y: number }>();
      for (const n of layoutResult.nodes) {
        posById.set(n.id, { x: n.x, y: n.y });
      }
      for (const node of newNodes) {
        const pos = posById.get(node.id) ?? { x: 0, y: 0 };
        node.x = pos.x;
        node.y = pos.y;
        node.fx = pos.x;
        node.fy = pos.y;
        node.vx = 0;
        node.vy = 0;
        posCacheRef.current.set(node.id, { x: pos.x, y: pos.y, vx: 0, vy: 0 });
      }
      setNodes([...newNodes]);
      setLinks([...newLinks]);
      setIsSettled(true);
      return;
    }

    setNodes([...newNodes]);
    setLinks([...newLinks]);
    setIsSettled(false);

    try {
      const gourceForce = forceGourceRadial(parentMap, 0.05);
      gourceForceRef.current = gourceForce;

      const simulation = forceSimulation<D3NodeDatum, D3LinkDatum>(newNodes)
        .force(
          'link',
          forceLink<D3NodeDatum, D3LinkDatum>(newLinks)
            .id((d) => d.id)
            .distance((l) => {
              const src = typeof l.source === 'object' ? l.source : nodeMapRef.current.get(l.source as string);
              const tgt = typeof l.target === 'object' ? l.target : nodeMapRef.current.get(l.target as string);
              const baseDist = (src?.radius ?? 15) + (tgt?.radius ?? 15) + 24;
              const linkLen = (l.restLength ?? 8) * (nodeStyle === 'deluxe' ? 4.5 : 3.2);
              return Math.max(baseDist, linkLen);
            })
            .strength((l) => l.stiffness ?? 0.35),
        )
        .force(
          'charge',
          forceManyBody<D3NodeDatum>()
            .strength((d) => {
              if (d.id === 'root') return nodeStyle === 'deluxe' ? -650 : -420;
              if (d.kind === 'folder' || d.kind === 'group') return nodeStyle === 'deluxe' ? -380 : -220;
              return nodeStyle === 'deluxe' ? -120 : -60;
            })
            .theta(1.2)
            .distanceMax(650),
        )
        .force(
          'collide',
          forceCollide<D3NodeDatum>()
            .radius((d) => d.radius + (nodeStyle === 'deluxe' ? 12 : 5))
            .strength(0.85)
            .iterations(1),
        )
        .force(
          'x',
          forceX<D3NodeDatum>(0).strength((d) => (d.id === 'root' ? 0.15 : 0.02)),
        )
        .force(
          'y',
          forceY<D3NodeDatum>(0).strength((d) => (d.id === 'root' ? 0.15 : 0.02)),
        )
        .force('gourceRadial', gourceForce)
        .alpha(0.65)
        .alphaTarget(isBloomingRef.current ? 0.14 : 0)
        .alphaDecay(0.025)
        .velocityDecay(0.3);

      simulation.on('tick', () => {
        const liveNodes = currentNodesRef.current;
        for (const node of liveNodes) {
          if (node.x !== undefined && node.y !== undefined) {
            posCacheRef.current.set(node.id, {
              x: node.x,
              y: node.y,
              vx: node.vx ?? 0,
              vy: node.vy ?? 0,
            });
          }
        }
        if (onTickRef.current) {
          onTickRef.current(liveNodes, currentLinksRef.current);
          return;
        }
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - lastTickCommitRef.current < 33) return;
        lastTickCommitRef.current = now;
        setNodes([...liveNodes]);
        setLinks([...currentLinksRef.current]);
      });

      simulation.on('end', () => {
        setNodes([...currentNodesRef.current]);
        setLinks([...currentLinksRef.current]);
        setIsSettled(true);
      });

      simulationRef.current = simulation;
    } catch (err) {
      console.error('Error creating D3 simulation:', err);
    }
  }, [data, mergedMap, diffStateMap, nodeStyle, d3Layout, autoFreeze, proportionalSizing, minNodeScale, maxNodeScale]);

  const reheat = useCallback(() => {
    if (simulationRef.current) {
      setIsSettled(false);
      simulationRef.current.alpha(0.5).restart();
    }
  }, []);

  const resetPositions = useCallback(() => {
    posCacheRef.current.clear();
    liveNodesRef.current.clear();
    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }
    simConfigKeyRef.current = '';
  }, []);

  const getNodeById = useCallback((id: string): D3NodeDatum | undefined => {
    return nodeMapRef.current.get(id);
  }, []);

  return {
    nodes,
    links,
    isSettled,
    simulation: simulationRef.current,
    reheat,
    resetPositions,
    getNodeById,
  };
}
