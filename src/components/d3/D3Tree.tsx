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

  const architectureLinks: ArchitectureLink[] = useMemo(() => buildArchitectureLinks(data), [data]);
  const nodeStyle: D3NodeStyle = settings.d3NodeStyle || 'classic';
  const d3Layout: D3Layout = settings.d3Layout ?? 'force';

  const { nodes, links, isSettled, simulation, reheat, getNodeById } = useD3ForceTree({
    data,
    diff,
    nodeStyle,
    d3Layout,
    width: dimensions.width,
    height: dimensions.height,
    proportionalSizing: settings.proportionalSizing ?? true,
    minNodeScale: settings.minNodeScale ?? 0.7,
    maxNodeScale: settings.maxNodeScale ?? 2.2,
  });

  const [bloomKey, setBloomKey] = useState(0);
  const reheatRef = useRef(reheat);
  reheatRef.current = reheat;

  useEffect(() => {
    return registerSprout(() => {
      setBloomKey((k) => k + 1);
      reheatRef.current();
    });
  }, []);

  const orderedNodes = useMemo(() => {
    return [...nodes].sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      const pa = a.id === 'root' ? 0 : (D3_KIND_PRIORITY[a.kind] ?? 99);
      const pb = b.id === 'root' ? 0 : (D3_KIND_PRIORITY[b.kind] ?? 99);
      return pa - pb;
    });
  }, [nodes]);

  const revealAll = Boolean(diff) || prefersReducedMotion();
  const effectiveBatchSize = settings.fastPhysics ? 80 : (settings.assemblyBatchSize ?? 5);
  const effectiveInitialCount = settings.fastPhysics ? 60 : (settings.assemblyBatchSize ?? 5);
  const revealDelay = settings.fastPhysics
    ? Math.min(settings.assemblyDelay ?? 150, 16)
    : (settings.assemblyDelay ?? 150);
  const revealedCount = useProgressiveCount(
    orderedNodes.length,
    effectiveInitialCount,
    effectiveBatchSize,
    revealDelay,
    bloomKey,
  );

  const visibleNodes = useMemo(() => {
    if (revealAll || revealedCount >= orderedNodes.length) return nodes;
    return orderedNodes.slice(0, revealedCount);
  }, [nodes, orderedNodes, revealAll, revealedCount]);

  const visibleIds = useMemo(() => {
    if (revealAll || revealedCount >= orderedNodes.length) return null;
    return new Set(visibleNodes.map((n) => n.id));
  }, [visibleNodes, orderedNodes.length, revealAll, revealedCount]);

  const visibleLinks = useMemo(() => {
    if (!visibleIds) return links;
    return links.filter((l) => {
      const srcId = typeof l.source === 'object' ? l.source.id : l.source;
      const tgtId = typeof l.target === 'object' ? l.target.id : l.target;
      return visibleIds.has(srcId) && visibleIds.has(tgtId);
    });
  }, [links, visibleIds]);

  const visibleArchitectureLinks = useMemo(() => {
    if (!visibleIds) return architectureLinks;
    return architectureLinks.filter((l) => visibleIds.has(l.source) && visibleIds.has(l.target));
  }, [architectureLinks, visibleIds]);

  const { transform, handleFit, focusNode } = useD3Zoom({
    svgRef,
    mounted,
    nodes,
    dimensions,
    isSettled,
    d3Layout,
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

  // Setup D3 Drag on node groups
  useEffect(() => {
    if (!svgRef.current || !simulation) return;

    const svgElement = select(svgRef.current);
    const nodeGroups = svgElement.selectAll<SVGGElement, D3NodeDatum>('.starbloom-d3-node');

    nodeGroups.each(function () {
      const id = this.getAttribute('data-node-id');
      if (!id) return;
      const datum = getNodeById(id);
      if (datum) (this as unknown as { __data__: D3NodeDatum }).__data__ = datum;
    });

    const dragBehavior = drag<SVGGElement, D3NodeDatum>()
      .subject(function (this: SVGGElement, _event, d) {
        if (d && d.x !== undefined && d.y !== undefined) return d;
        const id = this.getAttribute('data-node-id');
        return (id ? getNodeById(id) : undefined) ?? { x: 0, y: 0 };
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

    nodeGroups.call(dragBehavior);
    return () => {
      nodeGroups.on('.drag', null);
    };
  }, [visibleNodes.length, simulation, getNodeById]);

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
            links={visibleLinks}
            getNodeById={getNodeById}
            selectedNodeId={selectedNodeId}
            connectionLineWidth={settings.connectionLineWidth ?? 0.025}
            connectionLineColor={resolveConnectionLineColor(settings.connectionLineColor || '#ffffff', surfaceMode)}
            connectionLineIntensity={settings.connectionLineIntensity ?? 0.35}
          />

          {settings.showArchitectureMesh && (
            <D3ArchitectureMeshLayer
              links={visibleArchitectureLinks}
              getNodeById={getNodeById}
              selectedNodeId={selectedNodeId}
              architectureMeshIntensity={settings.architectureMeshIntensity ?? 0.1}
            />
          )}

          <D3NodesLayer
            nodes={visibleNodes}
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
