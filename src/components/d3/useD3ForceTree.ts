import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCollide,
  forceCenter,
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
function forceGourceRadial(parentMap: Map<string, string>, strength = 0.04) {
  let nodes: D3NodeDatum[] = [];
  const nodeMap = new Map<string, D3NodeDatum>();

  function force(alpha: number) {
    nodeMap.clear();
    for (const node of nodes) {
      nodeMap.set(node.id, node);
    }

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
  }

  force.initialize = (initNodes: D3NodeDatum[]) => {
    nodes = initNodes;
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
}: UseD3ForceTreeOptions): UseD3ForceTreeResult {
  const simulationRef = useRef<Simulation<D3NodeDatum, D3LinkDatum> | null>(null);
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

    // Prepare node objects
    const newNodes: D3NodeDatum[] = Object.entries(mergedMap).map(([id, config]) => {
      const parentId = parentMap.get(id);
      const childrenCount = childCounts.get(id) ?? 0;
      const depth = getDepth(id);
      const scaleMultiplier = calculateNodeScale(config, sizeBounds, minNodeScale, maxNodeScale, proportionalSizing);
      const radius = computeNodeRadius(id, config.kind, childrenCount, nodeStyle, scaleMultiplier, proportionalSizing);
      const diffState = diffStateMap.get(id) ?? 'normal';
      const effectiveIcon = effectiveIcons.get(id) ?? config.icon;

      const cached = posCacheRef.current.get(id);

      let initialX: number | undefined = cached?.x;
      let initialY: number | undefined = cached?.y;

      // If new node, seed position near parent if available
      if (initialX === undefined && parentId && posCacheRef.current.has(parentId)) {
        const parentPos = posCacheRef.current.get(parentId)!;
        const angle = Math.random() * Math.PI * 2;
        const seedDist = radius + 20;
        initialX = parentPos.x + Math.cos(angle) * seedDist;
        initialY = parentPos.y + Math.sin(angle) * seedDist;
      }

      return {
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
    });

    // Prepare link objects
    const nodeMap = new Map<string, D3NodeDatum>();
    nodeMapRef.current.clear();
    for (const node of newNodes) {
      nodeMap.set(node.id, node);
      nodeMapRef.current.set(node.id, node);
    }

    const newLinks: D3LinkDatum[] = rawLinks
      .filter((l) => nodeMap.has(l.source) && nodeMap.has(l.target))
      .map((l) => ({
        id: `${l.source}->${l.target}`,
        source: l.source,
        target: l.target,
        stiffness: l.stiffness,
        restLength: l.restLength,
      }));

    // Stop any previous D3 simulation before switching or rebuilding layout
    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }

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

    const isIncrementalBloom = posCacheRef.current.size > 0;
    setNodes([...newNodes]);
    setLinks([...newLinks]);
    setIsSettled(false);

    try {
      const simulation = forceSimulation<D3NodeDatum, D3LinkDatum>(newNodes)
        .force(
          'link',
          forceLink<D3NodeDatum, D3LinkDatum>(newLinks)
            .id((d) => d.id)
            .distance((l) => {
              const src = typeof l.source === 'object' ? l.source : nodeMap.get(l.source as string);
              const tgt = typeof l.target === 'object' ? l.target : nodeMap.get(l.target as string);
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
            .distanceMax(650),
        )
        .force(
          'collide',
          forceCollide<D3NodeDatum>()
            .radius((d) => d.radius + (nodeStyle === 'deluxe' ? 12 : 5))
            .strength(0.85)
            .iterations(2),
        )
        .force('center', forceCenter<D3NodeDatum>(0, 0))
        .force('gourceRadial', forceGourceRadial(parentMap, 0.05))
        .alpha(isIncrementalBloom ? 0.55 : 0.8)
        .alphaDecay(0.028)
        .velocityDecay(0.42);

      simulation.on('tick', () => {
        // Keep cache updated with current positions
        for (const node of newNodes) {
          if (node.x !== undefined && node.y !== undefined) {
            posCacheRef.current.set(node.id, {
              x: node.x,
              y: node.y,
              vx: node.vx ?? 0,
              vy: node.vy ?? 0,
            });
          }
        }
        setNodes([...newNodes]);
        setLinks([...newLinks]);
      });

      simulation.on('end', () => {
        setIsSettled(true);
      });

      simulationRef.current = simulation;
    } catch (err) {
      console.error('Error creating D3 simulation:', err);
    }

    return () => {
      simulationRef.current?.stop();
    };
  }, [data, mergedMap, diffStateMap, nodeStyle, d3Layout, autoFreeze, proportionalSizing, minNodeScale, maxNodeScale]);

  const reheat = useCallback(() => {
    if (simulationRef.current) {
      setIsSettled(false);
      simulationRef.current.alpha(0.5).restart();
    }
  }, []);

  const resetPositions = useCallback(() => {
    posCacheRef.current.clear();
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
