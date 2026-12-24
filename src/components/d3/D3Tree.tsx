import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { select } from 'd3-selection';
import { drag, type D3DragEvent } from 'd3-drag';
import type { TechConfig } from '@/config/techIcons';
import type { TreeDiff } from '@/components/canvas/Tree';
import { useSettings, ThemePreset, type D3Layout } from '@/context/SettingsContext';
import { THEME_CONFIGS } from '@/components/canvas/Scene';
import { useD3ForceTree, type D3NodeDatum, type D3NodeStyle } from './useD3ForceTree';
import { useD3Zoom } from './useD3Zoom';
import { D3LinksLayer } from './D3LinksLayer';
import { D3ArchitectureMeshLayer } from './D3ArchitectureMeshLayer';
import { D3NodesLayer } from './D3NodesLayer';
import { D3LabelsOverlay } from './D3LabelsOverlay';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { resolveConnectionLineColor } from '@/lib/themeSurface';
import { buildArchitectureLinks, type ArchitectureLink } from '@/lib/architectureMesh';
import { buildLinks, buildParentMap } from '@/lib/treeGraph';
import { useProgressiveCount } from '@/components/canvas/NodeAtom/hooks/useProgressiveCount';
import { registerSprout } from '@/components/canvas/physicsControl';
import { prefersReducedMotion } from '@/lib/motion';
import type { NodeDiagnosticSources } from '@/lib/haloColors';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import type { NavigatorNodesDetail } from '@/components/dom/Navigator/types';

const D3_KIND_PRIORITY: Record<string, number> = {
  group: 1,
  folder: 2,
  dep: 3,
  devDep: 4,
  config: 5,
  file: 6,
};

export interface D3TreeProps {
  data: Record<string, TechConfig>;
  diff?: TreeDiff | null;
  onNodeClick?: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
  auditReport?: AuditReport | null;
  outdatedReport?: OutdatedReport | null;
  complexityReport?: ComplexityReport | null;
}

export function D3Tree({
  data,
  diff,
  onNodeClick,
  className,
  style,
  auditReport: auditReportProp,
  outdatedReport: outdatedReportProp,
  complexityReport: complexityReportProp,
}: D3TreeProps) {
  const { settings, updateSetting, surfaceMode, effectiveBackground } = useSettings();
  const [mounted, setMounted] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 1200, height: 800 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const selectedNodeIdRef = useRef<string | null>(selectedNodeId);
  selectedNodeIdRef.current = selectedNodeId;
  const hoveredNodeIdRef = useRef<string | null>(hoveredNodeId);
  hoveredNodeIdRef.current = hoveredNodeId;
  const [, setLabelTick] = useState(0);
  const lastLabelTickRef = useRef(0);
  const domCacheRef = useRef<{
    nodes: Map<string, SVGGElement>;
    links: Map<string, SVGLineElement>;
    mesh: { el: SVGPathElement; source: string; target: string }[];
  }>({ nodes: new Map(), links: new Map(), mesh: [] });
  const getNodeByIdRef = useRef<(id: string) => D3NodeDatum | undefined>(() => undefined);

  const handlePhysicsTick = useCallback((liveNodes: D3NodeDatum[], liveLinks: typeof links) => {
    const cache = domCacheRef.current;
    for (let i = 0; i < liveNodes.length; i += 1) {
      const n = liveNodes[i];
      if (!n || n.x === undefined || n.y === undefined) continue;
      const el = cache.nodes.get(n.id);
      if (el) {
        el.setAttribute('transform', `translate(${n.x}, ${n.y})`);
      }
    }
    for (let i = 0; i < liveLinks.length; i += 1) {
      const l = liveLinks[i];
      if (!l) continue;
      const el = cache.links.get(l.id);
      if (!el) continue;
      const src = typeof l.source === 'object' ? l.source : getNodeByIdRef.current(l.source);
      const tgt = typeof l.target === 'object' ? l.target : getNodeByIdRef.current(l.target);
      if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
        continue;
      }
      el.setAttribute('x1', String(src.x));
      el.setAttribute('y1', String(src.y));
      el.setAttribute('x2', String(tgt.x));
      el.setAttribute('y2', String(tgt.y));
    }
    if (cache.mesh.length > 0) {
      for (let i = 0; i < cache.mesh.length; i += 1) {
        const entry = cache.mesh[i];
        if (!entry) continue;
        const src = getNodeByIdRef.current(entry.source);
        const tgt = getNodeByIdRef.current(entry.target);
        if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
          continue;
        }
        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0) continue;
        const nx = -dy / dist;
        const ny = dx / dist;
        const arcHeight = Math.min(100, Math.max(25, dist * 0.22));
        const cx = (src.x + tgt.x) / 2 + nx * arcHeight;
        const cy = (src.y + tgt.y) / 2 + ny * arcHeight;
        entry.el.setAttribute('d', `M ${src.x} ${src.y} Q ${cx} ${cy} ${tgt.x} ${tgt.y}`);
      }
    }
    if (selectedNodeIdRef.current || hoveredNodeIdRef.current) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - lastLabelTickRef.current >= 33) {
        lastLabelTickRef.current = now;
        setLabelTick((t) => (t + 1) | 0);
      }
    }
  }, []);

  const nodeStyle: D3NodeStyle = settings.d3NodeStyle || 'classic';
  const d3Layout: D3Layout = settings.d3Layout ?? 'force';
  const [bloomKey, setBloomKey] = useState(0);

  // Order node IDs by BFS depth from root, then kind priority so the tree sprouts outward organically.
  const orderedIds = useMemo(() => {
    const entries = Object.entries(data ?? {});
    if (entries.length === 0) return [];
    const rawLinks = buildLinks(data);
    const parentMap = buildParentMap(rawLinks);
    const depthMap = new Map<string, number>();
    depthMap.set('root', 0);
    const getDepth = (id: string, visited = new Set<string>()): number => {
      const cached = depthMap.get(id);
      if (cached !== undefined) return cached;
      if (visited.has(id)) return 1;
      visited.add(id);
      const parent = parentMap.get(id);
      if (!parent) return 1;
      const d = getDepth(parent, visited) + 1;
      depthMap.set(id, d);
      return d;
    };
    return entries
      .map(([id, cfg]) => ({
        id,
        depth: getDepth(id),
        priority: id === 'root' ? 0 : (D3_KIND_PRIORITY[cfg.kind] ?? 99),
      }))
      .sort((a, b) => (a.depth !== b.depth ? a.depth - b.depth : a.priority - b.priority))
      .map((item) => item.id);
  }, [data]);

  const revealAll = Boolean(diff) || prefersReducedMotion();
  const effectiveBatchSize = settings.fastPhysics ? 80 : (settings.assemblyBatchSize ?? 5);
  const effectiveInitialCount = settings.fastPhysics ? 60 : (settings.assemblyBatchSize ?? 5);
  const revealDelay = settings.fastPhysics
    ? Math.min(settings.assemblyDelay ?? 150, 16)
    : (settings.assemblyDelay ?? 150);
  const revealedCount = useProgressiveCount(
    orderedIds.length,
    effectiveInitialCount,
    effectiveBatchSize,
    revealDelay,
    bloomKey,
  );
  const isBlooming = !revealAll && revealedCount < orderedIds.length;

  // Feed ONLY the currently revealed slice into useD3ForceTree so each batch spawns from its
  // parent, pushes neighbors outward in live physics, and the camera tracks the real bloom.
  const activeData = useMemo(() => {
    if (!isBlooming) return data;
    const subset: Record<string, TechConfig> = {};
    for (let i = 0; i < revealedCount; i += 1) {
      const id = orderedIds[i];
      if (id !== undefined && data[id] !== undefined) {
        subset[id] = data[id]!;
      }
    }
    return subset;
  }, [data, orderedIds, revealedCount, isBlooming]);

  const architectureLinks: ArchitectureLink[] = useMemo(() => buildArchitectureLinks(activeData), [activeData]);

  const { nodes, links, isSettled, simulation, reheat, resetPositions, getNodeById } = useD3ForceTree({
    data: activeData,
    diff,
    nodeStyle,
    d3Layout,
    width: dimensions.width,
    height: dimensions.height,
    proportionalSizing: settings.proportionalSizing ?? true,
    minNodeScale: settings.minNodeScale ?? 0.7,
    maxNodeScale: settings.maxNodeScale ?? 2.2,
    onTick: handlePhysicsTick,
  });
  getNodeByIdRef.current = getNodeById;

  const reheatRef = useRef(reheat);
  reheatRef.current = reheat;
  const resetPositionsRef = useRef(resetPositions);
  resetPositionsRef.current = resetPositions;

  useEffect(() => {
    return registerSprout(() => {
      resetPositionsRef.current();
      setBloomKey((k) => k + 1);
      reheatRef.current();
    });
  }, []);

  const { transform, handleFit, focusNode } = useD3Zoom({
    svgRef,
    mounted,
    nodes,
    dimensions,
    isSettled,
    d3Layout,
    isBlooming,
  });

  const [internalAuditReport, setInternalAuditReport] = useState<AuditReport | null>(auditReportProp ?? null);
  const auditReport = auditReportProp !== undefined ? auditReportProp : internalAuditReport;

  const [internalOutdatedReport, setInternalOutdatedReport] = useState<OutdatedReport | null>(
    outdatedReportProp ?? null,
  );
  const outdatedReport = outdatedReportProp !== undefined ? outdatedReportProp : internalOutdatedReport;

  const [internalComplexityReport, setInternalComplexityReport] = useState<ComplexityReport | null>(
    complexityReportProp ?? null,
  );
  const complexityReport = complexityReportProp !== undefined ? complexityReportProp : internalComplexityReport;

  useStarBloomEvent<AuditReport>('starbloom:auditreport', (detail) => {
    if (detail) setInternalAuditReport(detail);
  });
  useStarBloomEvent<OutdatedReport>('starbloom:outdatedreport', (detail) => {
    if (detail) setInternalOutdatedReport(detail);
  });
  useStarBloomEvent<ComplexityReport>('starbloom:complexityreport', (detail) => {
    if (detail) setInternalComplexityReport(detail);
  });

  const { removedSet, modifiedSet } = useMemo(() => {
    const removed = new Set<string>();
    const modified = new Set<string>();
    for (const node of nodes) {
      if (node.diffState === 'removed') removed.add(node.id);
      else if (node.diffState === 'modified') modified.add(node.id);
    }
    return { removedSet: removed, modifiedSet: modified };
  }, [nodes]);

  const diagnosticSources = useMemo<NodeDiagnosticSources>(
    () => ({
      auditReport: settings.showAuditHalos !== false ? auditReport : null,
      outdatedReport: settings.showOutdatedHalos !== false ? outdatedReport : null,
      complexityReport: settings.showComplexityHalos !== false ? complexityReport : null,
      removedIds: removedSet,
      modifiedIds: modifiedSet,
      treatHighComplexityAsError: settings.treatHighComplexityAsError,
    }),
    [
      auditReport,
      outdatedReport,
      complexityReport,
      settings.showAuditHalos,
      settings.showOutdatedHalos,
      settings.showComplexityHalos,
      removedSet,
      modifiedSet,
      settings.treatHighComplexityAsError,
    ],
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !containerRef.current) return;
    const updateSize = () => {
      if (!containerRef.current) return;
      const { clientWidth, clientHeight } = containerRef.current;
      if (clientWidth > 0 && clientHeight > 0) {
        setDimensions({ width: clientWidth, height: clientHeight });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [mounted]);

  // Rebuild direct-DOM cache only when graph topology changes (never per physics tick)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const nodeEls = new Map<string, SVGGElement>();
    svg.querySelectorAll<SVGGElement>('.starbloom-d3-node[data-node-id]').forEach((el) => {
      const id = el.getAttribute('data-node-id');
      if (id) nodeEls.set(id, el);
    });
    const linkEls = new Map<string, SVGLineElement>();
    svg.querySelectorAll<SVGLineElement>('.starbloom-d3-links line[data-link-id]').forEach((el) => {
      const id = el.getAttribute('data-link-id');
      if (id) linkEls.set(id, el);
    });
    const meshEls: { el: SVGPathElement; source: string; target: string }[] = [];
    if (settings.showArchitectureMesh) {
      svg.querySelectorAll<SVGPathElement>('.starbloom-d3-architecture-mesh path[data-mesh-source]').forEach((el) => {
        const source = el.getAttribute('data-mesh-source');
        const target = el.getAttribute('data-mesh-target');
        if (source && target) meshEls.push({ el, source, target });
      });
    }
    domCacheRef.current = { nodes: nodeEls, links: linkEls, mesh: meshEls };
  }, [mounted, nodes.length, links.length, settings.showArchitectureMesh, architectureLinks.length]);

  const dragBehaviorRef = useRef<ReturnType<typeof drag<SVGGElement, D3NodeDatum>> | null>(null);
  const dragSimRef = useRef<typeof simulation>(null);

  // Create drag behavior once per simulation instance
  useEffect(() => {
    if (!simulation) {
      dragBehaviorRef.current = null;
      dragSimRef.current = null;
      return;
    }
    const behavior = drag<SVGGElement, D3NodeDatum>()
      .subject(function (this: SVGGElement, _event, d) {
        if (d && d.x !== undefined && d.y !== undefined) return d;
        const id = this.getAttribute('data-node-id');
        return (id ? getNodeByIdRef.current(id) : undefined) ?? { x: 0, y: 0 };
      })
      .on('start', (event: D3DragEvent<SVGGElement, D3NodeDatum, D3NodeDatum>, d) => {
        const target = d || (event.subject as D3NodeDatum | undefined);
        if (!target || target.x === undefined || target.y === undefined) return;
        if (!event.active) simulation.alphaTarget(0.3).restart();
        target.fx = target.x;
        target.fy = target.y;
      })
      .on('drag', (event: D3DragEvent<SVGGElement, D3NodeDatum, D3NodeDatum>, d) => {
        const target = d || (event.subject as D3NodeDatum | undefined);
        if (!target) return;
        target.fx = event.x;
        target.fy = event.y;
      })
      .on('end', (event: D3DragEvent<SVGGElement, D3NodeDatum, D3NodeDatum>, d) => {
        const target = d || (event.subject as D3NodeDatum | undefined);
        if (!target) return;
        if (!event.active) simulation.alphaTarget(0);
        target.fx = null;
        target.fy = null;
      });
    dragBehaviorRef.current = behavior;
    dragSimRef.current = simulation;
    const svg = svgRef.current;
    return () => {
      if (svg) {
        select(svg).selectAll<SVGGElement, D3NodeDatum>('.starbloom-d3-node').on('.drag', null);
        svg.querySelectorAll('.starbloom-d3-node[data-drag-bound]').forEach((el) => {
          el.removeAttribute('data-drag-bound');
        });
      }
    };
  }, [simulation]);

  // Bind drag only to newly mounted node elements
  useEffect(() => {
    const svg = svgRef.current;
    const behavior = dragBehaviorRef.current;
    if (!svg || !behavior || !simulation || dragSimRef.current !== simulation) return;

    const unbound = select(svg).selectAll<SVGGElement, D3NodeDatum>('.starbloom-d3-node:not([data-drag-bound="true"])');
    if (unbound.empty()) return;

    unbound.each(function () {
      const id = this.getAttribute('data-node-id');
      if (!id) return;
      const datum = getNodeByIdRef.current(id);
      if (datum) (this as unknown as { __data__: D3NodeDatum }).__data__ = datum;
      this.setAttribute('data-drag-bound', 'true');
    });
    unbound.call(behavior);
  }, [nodes.length, simulation, getNodeById]);

  useEffect(() => {
    emit('starbloom:graphmetrics', {
      nodesCount: nodes.length,
      linksCount: links.length,
      isPhysicsFrozen: isSettled,
      fitDistance: 100,
    });
  }, [nodes.length, links.length, isSettled]);

  // Feed the 2D Navigator with a throttled silhouette of the force layout.
  const lastNavigatorEmitRef = useRef(0);
  useEffect(() => {
    if (nodes.length === 0 || dimensions.width <= 0 || dimensions.height <= 0) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!isSettled && now - lastNavigatorEmitRef.current < 200) return;
    lastNavigatorEmitRef.current = now;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const payloadNodes = nodes.map((node) => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      minX = Math.min(minX, x - node.radius);
      maxX = Math.max(maxX, x + node.radius);
      minY = Math.min(minY, y - node.radius);
      maxY = Math.max(maxY, y + node.radius);
      return { id: node.id, x, y, radius: node.radius, color: node.config.color };
    });

    emit<NavigatorNodesDetail>('starbloom:navigatornodes', {
      nodes: payloadNodes,
      bounds: { minX, maxX, minY, maxY },
      viewport: { width: dimensions.width, height: dimensions.height },
    });
  }, [nodes, dimensions, isSettled]);

  useStarBloomEvent<{ enabled?: boolean }>('starbloom:togglemesh', (detail) => {
    if (detail && detail.enabled !== undefined) {
      updateSetting('showArchitectureMesh', detail.enabled);
    } else {
      updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
    }
  });

  useStarBloomEvent<{ nodeId: string | null; source?: string }>('starbloom:selectnode', (detail) => {
    if (!detail?.nodeId) {
      setSelectedNodeId(null);
      return;
    }
    setSelectedNodeId(detail.nodeId);
    if (detail.source === 'tree') return;
    const targetNode = getNodeById(detail.nodeId);
    if (targetNode) focusNode(targetNode);
  });

  const handleNodeClick = useCallback(
    (id: string, e?: React.MouseEvent) => {
      if (e?.defaultPrevented) return;
      e?.stopPropagation();
      setSelectedNodeId(id);
      emit('starbloom:selectnode', { nodeId: id, source: 'tree' });
      emit('starbloom:nodeselect', { nodeId: id });

      if (onNodeClick) {
        onNodeClick(id);
        return;
      }

      const config = data[id];
      if (!config) return;

      if (config.kind === 'file' || config.kind === 'config') {
        emit('starbloom:inspect', { type: 'file', path: id, ref: 'WORKTREE' });
      } else if (id.startsWith('script:')) {
        emit('starbloom:inspect', { type: 'script', name: id.slice('script:'.length), command: config.command });
      } else if (config.kind === 'dep' || config.kind === 'devDep') {
        emit('starbloom:inspect', {
          type: 'package',
          name: id,
          kind: config.kind,
          version: config.version,
          label: config.label,
        });
      } else if (config.kind === 'folder' || config.kind === 'group') {
        emit('starbloom:inspect', {
          type: 'aggregator',
          id,
          label: config.label || id,
          kind: config.kind,
          ref: 'WORKTREE',
        });
      }
    },
    [data, onNodeClick],
  );

  const currentTheme = THEME_CONFIGS[settings.themePreset as ThemePreset] ?? THEME_CONFIGS['deep-space'];

  if (!mounted) {
    return <div className='h-full w-full' />;
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: effectiveBackground,
        ...style,
      }}
      className={className}>
      <svg
        ref={svgRef}
        width='100%'
        height='100%'
        className='cursor-grab active:cursor-grabbing select-none outline-none'
        onDoubleClick={() => handleFit(true)}>
        <defs>
          <radialGradient id='starbloom-d3-glow' cx='50%' cy='50%' r='50%'>
            <stop offset='0%' stopColor={currentTheme.point1} stopOpacity='0.12' />
            <stop offset='100%' stopColor={effectiveBackground} stopOpacity='0' />
          </radialGradient>
          <filter id='node-glow' x='-30%' y='-30%' width='160%' height='160%'>
            <feGaussianBlur stdDeviation='3' result='blur' />
            <feComposite in='SourceGraphic' in2='blur' operator='over' />
          </filter>
          <marker
            id='mesh-arrow-outbound'
            viewBox='0 0 10 10'
            refX='6'
            refY='5'
            markerWidth='5'
            markerHeight='5'
            orient='auto-start-reverse'>
            <path d='M 0 1.5 L 8 5 L 0 8.5 z' fill='#38bdf8' />
          </marker>
          <marker
            id='mesh-arrow-inbound'
            viewBox='0 0 10 10'
            refX='6'
            refY='5'
            markerWidth='5'
            markerHeight='5'
            orient='auto-start-reverse'>
            <path d='M 0 1.5 L 8 5 L 0 8.5 z' fill='#fbbf24' />
          </marker>
        </defs>

        {surfaceMode !== 'light' && <rect width='100%' height='100%' fill={`url(#starbloom-d3-glow)`} />}

        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}>
          <D3LinksLayer
            links={links}
            getNodeById={getNodeById}
            selectedNodeId={selectedNodeId}
            connectionLineWidth={settings.connectionLineWidth ?? 0.025}
            connectionLineColor={resolveConnectionLineColor(settings.connectionLineColor || '#ffffff', surfaceMode)}
            connectionLineIntensity={settings.connectionLineIntensity ?? 0.35}
          />

          {settings.showArchitectureMesh && (
            <D3ArchitectureMeshLayer
              links={architectureLinks}
              getNodeById={getNodeById}
              selectedNodeId={selectedNodeId}
              architectureMeshIntensity={settings.architectureMeshIntensity ?? 0.1}
            />
          )}

          <D3NodesLayer
            nodes={nodes}
            nodeStyle={nodeStyle}
            accentColor={settings.accentColor || '#38bdf8'}
            selectedNodeId={selectedNodeId}
            hoveredNodeId={hoveredNodeId}
            diagnosticSources={diagnosticSources}
            onNodeClick={handleNodeClick}
            onNodeHover={setHoveredNodeId}
          />
        </g>

        {(() => {
          const selectedNode = selectedNodeId ? getNodeById(selectedNodeId) : undefined;
          const hoveredNode =
            hoveredNodeId && hoveredNodeId !== selectedNodeId ? getNodeById(hoveredNodeId) : undefined;
          return (
            <D3LabelsOverlay
              selectedNodeId={selectedNodeId}
              hoveredNodeId={hoveredNodeId}
              getNodeById={getNodeById}
              selectedX={selectedNode?.x}
              selectedY={selectedNode?.y}
              hoveredX={hoveredNode?.x}
              hoveredY={hoveredNode?.y}
              nodeStyle={nodeStyle}
              accentColor={settings.accentColor || '#38bdf8'}
              surfaceMode={surfaceMode}
              transform={transform}
            />
          );
        })()}
      </svg>
    </div>
  );
}

export default D3Tree;
