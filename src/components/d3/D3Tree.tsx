import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import { drag, type D3DragEvent } from 'd3-drag';
import 'd3-transition';
import type { TechConfig } from '@/config/techIcons';
import type { TreeDiff } from '@/components/canvas/Tree';
import { useSettings, ThemePreset, type D3Layout } from '@/context/SettingsContext';
import { THEME_CONFIGS } from '@/components/canvas/Scene';
import { useD3ForceTree, type D3NodeDatum, type D3NodeStyle } from './useD3ForceTree';
import { D3NodeIcon } from './D3NodeIcon';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import type { CameraZoomDetail } from '@/components/dom/StatusBar/types';
import { buildArchitectureLinks, type ArchitectureLink } from '@/lib/architectureMesh';
import { HALO_COLORS, getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import type {
  NavigatorNodesDetail,
  NavigatorPanDetail,
  NavigatorViewportDetail,
} from '@/components/dom/Navigator/types';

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
  const { settings, updateSetting } = useSettings();
  const [mounted, setMounted] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 1200, height: 800 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const fitScaleRef = useRef<number>(1);
  const settingsWidthRef = useRef<number>(0);
  const isInitialMountRef = useRef<boolean>(true);
  const hasAutoFittedRef = useRef<boolean>(false);

  const architectureLinks: ArchitectureLink[] = useMemo(() => buildArchitectureLinks(data), [data]);

  const [transform, setTransform] = useState<{ x: number; y: number; k: number }>({
    x: 600,
    y: 400,
    k: 1,
  });
  const transformRef = useRef(transform);
  transformRef.current = transform;
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const nodeStyle: D3NodeStyle = settings.d3NodeStyle || 'classic';
  const d3Layout: D3Layout = settings.d3Layout ?? 'force';

  const { nodes, links, isSettled, simulation, getNodeById } = useD3ForceTree({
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

  useGroveEvent<AuditReport>('grove:auditreport', (detail) => {
    if (detail) setInternalAuditReport(detail);
  });
  useGroveEvent<OutdatedReport>('grove:outdatedreport', (detail) => {
    if (detail) setInternalOutdatedReport(detail);
  });
  useGroveEvent<ComplexityReport>('grove:complexityreport', (detail) => {
    if (detail) setInternalComplexityReport(detail);
  });

  const removedSet = useMemo(() => {
    const set = new Set<string>();
    for (const node of nodes) {
      if (node.diffState === 'removed') set.add(node.id);
    }
    return set;
  }, [nodes]);

  const modifiedSet = useMemo(() => {
    const set = new Set<string>();
    for (const node of nodes) {
      if (node.diffState === 'modified') set.add(node.id);
    }
    return set;
  }, [nodes]);

  const diagnosticSources = useMemo<NodeDiagnosticSources>(
    () => ({
      auditReport,
      outdatedReport,
      complexityReport,
      removedIds: removedSet,
      modifiedIds: modifiedSet,
      treatHighComplexityAsError: settings.treatHighComplexityAsError,
    }),
    [auditReport, outdatedReport, complexityReport, removedSet, modifiedSet, settings.treatHighComplexityAsError],
  );

  // Hydration safety: ensure client-only SVG rendering
  useEffect(() => {
    setMounted(true);
  }, []);

  // Window resize observer
  useEffect(() => {
    if (!mounted || !containerRef.current) return;

    const updateSize = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        if (clientWidth > 0 && clientHeight > 0) {
          setDimensions({ width: clientWidth, height: clientHeight });
        }
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [mounted]);

  // Track open right-hand side panel width so Fit Screen centers within remaining viewport
  useEffect(() => {
    const readVar = () => {
      if (typeof window === 'undefined') return 0;
      const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width'));
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    settingsWidthRef.current = readVar();
    const onLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      const next = detail && typeof detail.width === 'number' ? detail.width : readVar();
      if (Number.isFinite(next) && next >= 0) {
        settingsWidthRef.current = next;
      }
    };
    window.addEventListener('grove:settingslayout', onLayout);
    window.addEventListener('grove:panellayout', onLayout);
    return () => {
      window.removeEventListener('grove:settingslayout', onLayout);
      window.removeEventListener('grove:panellayout', onLayout);
    };
  }, []);

  // Setup D3 Zoom on the SVG
  useEffect(() => {
    if (!svgRef.current) return;

    const svgElement = select(svgRef.current);

    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.05, 12])
      .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
        setTransform({
          x: event.transform.x,
          y: event.transform.y,
          k: event.transform.k,
        });

        // Broadcast camera distance so StatusBar percentage and scrubber stay in 1:1 sync
        const fitK = fitScaleRef.current > 0 ? fitScaleRef.current : 1;
        const virtualDist = (100 * fitK) / (event.transform.k > 0 ? event.transform.k : 1);
        emit('grove:cameradistance', { distance: virtualDist });
      });

    svgElement.call(zoomBehavior);
    // Disable default d3 double-click zoom on the SVG element so onDoubleClick controls fit smoothly
    svgElement.on('dblclick.zoom', null);
    zoomBehaviorRef.current = zoomBehavior;

    // Initial center transform only on first mount
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
      const initialX = usableWidth / 2;
      const initialY = dimensions.height / 2;
      svgElement.call(zoomBehavior.transform, zoomIdentity.translate(initialX, initialY).scale(1));
    }

    return () => {
      svgElement.on('.zoom', null);
    };
  }, [dimensions.width, dimensions.height]);

  // Setup D3 Drag on node groups
  useEffect(() => {
    if (!svgRef.current || !simulation) return;

    const svgElement = select(svgRef.current);
    const nodeGroups = svgElement.selectAll<SVGGElement, D3NodeDatum>('.grove-d3-node');

    // Bind datum to DOM element so D3 internal handlers always have access to __data__
    nodeGroups.each(function () {
      const id = this.getAttribute('data-node-id');
      if (id) {
        const datum = getNodeById(id);
        if (datum) {
          (this as unknown as { __data__: D3NodeDatum }).__data__ = datum;
        }
      }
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
  }, [nodes.length, simulation, getNodeById]);

  // Broadcast graph metrics to StatusBar
  useEffect(() => {
    emit('grove:graphmetrics', {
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

    emit<NavigatorNodesDetail>('grove:navigatornodes', {
      nodes: payloadNodes,
      bounds: { minX, maxX, minY, maxY },
      viewport: { width: dimensions.width, height: dimensions.height },
    });
  }, [nodes, dimensions, isSettled]);

  // Keep the Navigator viewport rectangle in sync with the D3 zoom transform.
  useEffect(() => {
    if (dimensions.width <= 0 || dimensions.height <= 0) return;
    emit<NavigatorViewportDetail>('grove:navigatorviewport', {
      x: transform.x,
      y: transform.y,
      k: transform.k,
      width: dimensions.width,
      height: dimensions.height,
    });
  }, [transform, dimensions]);

  // Fit camera callback: calculates bounding box and animates transform
  const handleFit = useCallback(
    (animate = true) => {
      if (!svgRef.current || !zoomBehaviorRef.current || nodes.length === 0) return;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const node of nodes) {
        if (node.x !== undefined && node.y !== undefined) {
          minX = Math.min(minX, node.x - node.radius);
          maxX = Math.max(maxX, node.x + node.radius);
          minY = Math.min(minY, node.y - node.radius);
          maxY = Math.max(maxY, node.y + node.radius);
        }
      }

      if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return;

      const padding = 100;
      const graphWidth = maxX - minX + padding * 2;
      const graphHeight = maxY - minY + padding * 2;
      const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);

      const scale = Math.max(0.08, Math.min(2.5, Math.min(usableWidth / graphWidth, dimensions.height / graphHeight)));
      fitScaleRef.current = scale;

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      const targetX = usableWidth / 2 - centerX * scale;
      const targetY = dimensions.height / 2 - centerY * scale;

      const targetTransform = zoomIdentity.translate(targetX, targetY).scale(scale);
      const svgElement = select(svgRef.current);

      if (animate) {
        svgElement.transition().duration(600).call(zoomBehaviorRef.current.transform, targetTransform);
      } else {
        svgElement.call(zoomBehaviorRef.current.transform, targetTransform);
      }
    },
    [nodes, dimensions],
  );

  // Auto-fit on initial settle and smoothly re-fit after switching D3 layout modes
  const prevLayoutRef = useRef<D3Layout>(d3Layout);
  const pendingLayoutFitRef = useRef(false);
  const nodesAtSwitchRef = useRef(nodes);

  useEffect(() => {
    if (d3Layout !== prevLayoutRef.current) {
      prevLayoutRef.current = d3Layout;
      pendingLayoutFitRef.current = true;
      nodesAtSwitchRef.current = nodes;
    }
  }, [d3Layout, nodes]);

  useEffect(() => {
    if (isSettled && nodes.length > 0) {
      if (!hasAutoFittedRef.current) {
        hasAutoFittedRef.current = true;
        handleFit(true);
      } else if (pendingLayoutFitRef.current && nodes !== nodesAtSwitchRef.current) {
        pendingLayoutFitRef.current = false;
        handleFit(true);
      }
    }
  }, [isSettled, nodes, handleFit]);

  // Listen to grove:fitcamera (from StatusBar Fit button or shortcut F)
  useGroveEvent('grove:fitcamera', () => {
    handleFit(true);
  });

  // Listen to grove:camerazoom from StatusBar controls & keyboard shortcuts (+, -, scrub, presets)
  useGroveEvent<CameraZoomDetail>('grove:camerazoom', (detail) => {
    if (!svgRef.current || !zoomBehaviorRef.current || !detail) return;
    const svgElement = select(svgRef.current);
    const zoomBehavior = zoomBehaviorRef.current;

    if (detail.type === 'step') {
      const step = detail.value ?? 0;
      const factor = step > 0 ? 1.25 : 0.8;
      svgElement.transition().duration(250).call(zoomBehavior.scaleBy, factor);
      return;
    }

    if (detail.type === 'scrub') {
      const dx = detail.value ?? 0;
      const factor = 1 + dx * 0.008;
      svgElement.call(zoomBehavior.scaleBy, factor);
      return;
    }

    if (detail.type === 'preset' && detail.value) {
      const targetPercent = detail.value;
      const fitK = fitScaleRef.current > 0 ? fitScaleRef.current : 1;
      const targetScale = fitK * (targetPercent / 100);
      svgElement.transition().duration(300).call(zoomBehavior.scaleTo, targetScale);
      return;
    }
  });

  // Listen to grove:navigatorpan from the 2D Navigator thumbnail
  useGroveEvent<NavigatorPanDetail>('grove:navigatorpan', (detail) => {
    if (!detail || !svgRef.current || !zoomBehaviorRef.current) return;
    const { k } = transformRef.current;
    if (!(k > 0)) return;
    const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
    const targetX = usableWidth / 2 - detail.x * k;
    const targetY = dimensions.height / 2 - detail.y * k;
    select(svgRef.current).call(zoomBehaviorRef.current.transform, zoomIdentity.translate(targetX, targetY).scale(k));
  });

  // Listen to grove:togglemesh from ProjectTools button or keyboard shortcut A
  useGroveEvent<{ enabled?: boolean }>('grove:togglemesh', (detail) => {
    if (detail && detail.enabled !== undefined) {
      updateSetting('showArchitectureMesh', detail.enabled);
    } else {
      updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
    }
  });

  // Listen to grove:selectnode (Spotlight ⌘K search or external focus)
  useGroveEvent<{ nodeId: string | null; source?: string }>('grove:selectnode', (detail) => {
    if (!detail?.nodeId) {
      setSelectedNodeId(null);
      return;
    }

    setSelectedNodeId(detail.nodeId);

    // Only cinematic flight if selected externally (Spotlight ⌘K or Audit modal)
    // Direct tree clicks should not hijack the user's zoom level
    if (detail.source === 'tree') return;

    const targetNode = getNodeById(detail.nodeId);
    if (!targetNode || targetNode.x === undefined || targetNode.y === undefined) return;

    if (svgRef.current && zoomBehaviorRef.current) {
      const targetScale = Math.max(1.2, fitScaleRef.current * 1.5);
      const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
      const targetX = usableWidth / 2 - targetNode.x * targetScale;
      const targetY = dimensions.height / 2 - targetNode.y * targetScale;

      select(svgRef.current)
        .transition()
        .duration(600)
        .call(zoomBehaviorRef.current.transform, zoomIdentity.translate(targetX, targetY).scale(targetScale));
    }
  });

  const handleNodeClick = (id: string, e?: React.MouseEvent) => {
    if (e?.defaultPrevented) return;
    e?.stopPropagation();
    setSelectedNodeId(id);
    emit('grove:selectnode', { nodeId: id, source: 'tree' });
    emit('grove:nodeselect', { nodeId: id });

    if (onNodeClick) {
      onNodeClick(id);
      return;
    }

    // Default inspection fallback
    const config = data[id];
    if (!config) return;

    if (config.kind === 'file' || config.kind === 'config') {
      emit('grove:inspect', { type: 'file', path: id, ref: 'WORKTREE' });
    } else if (id.startsWith('script:')) {
      emit('grove:inspect', {
        type: 'script',
        name: id.slice('script:'.length),
        command: config.command,
      });
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      emit('grove:inspect', {
        type: 'package',
        name: id,
        kind: config.kind,
        version: config.version,
        label: config.label,
      });
    } else if (config.kind === 'folder' || config.kind === 'group') {
      emit('grove:inspect', {
        type: 'aggregator',
        id,
        label: config.label || id,
        kind: config.kind,
        ref: 'WORKTREE',
      });
    }
  };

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
        backgroundColor: currentTheme.bg,
        ...style,
      }}
      className={className}>
      <svg
        ref={svgRef}
        width='100%'
        height='100%'
        className='cursor-grab active:cursor-grabbing select-none outline-none'
        onDoubleClick={() => handleFit(true)}>
        {/* Background Radial Ambiance */}
        <defs>
          <radialGradient id='grove-d3-glow' cx='50%' cy='50%' r='50%'>
            <stop offset='0%' stopColor={currentTheme.point1} stopOpacity='0.12' />
            <stop offset='100%' stopColor={currentTheme.bg} stopOpacity='0' />
          </radialGradient>
          <filter id='node-glow' x='-30%' y='-30%' width='160%' height='160%'>
            <feGaussianBlur stdDeviation='3' result='blur' />
            <feComposite in='SourceGraphic' in2='blur' operator='over' />
          </filter>
          {/* Architecture Mesh Directional Markers */}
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

        <rect width='100%' height='100%' fill={`url(#grove-d3-glow)`} />

        {/* Viewport Transform Group (Controlled by d3-zoom) */}
        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}>
          {/* Layer 1: Links */}
          <g className='grove-d3-links' stroke='rgba(255, 255, 255, 0.16)' strokeWidth='1.5'>
            {links.map((link) => {
              const src = typeof link.source === 'object' ? link.source : getNodeById(link.source);
              const tgt = typeof link.target === 'object' ? link.target : getNodeById(link.target);
              if (
                !src ||
                !tgt ||
                src.x === undefined ||
                src.y === undefined ||
                tgt.x === undefined ||
                tgt.y === undefined
              ) {
                return null;
              }

              const isGhost = src.diffState === 'removed' || tgt.diffState === 'removed';
              const isAdded = src.diffState === 'added' || tgt.diffState === 'added';
              const isParentLink = selectedNodeId ? tgt.id === selectedNodeId : false;
              const baseWidth = (settings.connectionLineWidth ?? 0.025) > 0.1 ? settings.connectionLineWidth : 1.2;
              const strokeWidth = isParentLink ? baseWidth * 2 : baseWidth;

              return (
                <line
                  key={link.id}
                  x1={src.x}
                  y1={src.y}
                  x2={tgt.x}
                  y2={tgt.y}
                  stroke={isAdded ? '#10b981' : isGhost ? '#ef4444' : settings.connectionLineColor || '#ffffff'}
                  strokeWidth={strokeWidth}
                  strokeOpacity={isGhost ? 0.35 : (settings.connectionLineIntensity ?? 0.35)}
                  strokeDasharray={isGhost ? '4 3' : undefined}
                />
              );
            })}
          </g>

          {/* Layer 1.5: Architecture Mesh (Static Dependency Imports) */}
          {settings.showArchitectureMesh && architectureLinks.length > 0 && (
            <g className='grove-d3-architecture-mesh' fill='none'>
              {architectureLinks.map((link) => {
                const src = getNodeById(link.source);
                const tgt = getNodeById(link.target);
                if (
                  !src ||
                  !tgt ||
                  src.x === undefined ||
                  src.y === undefined ||
                  tgt.x === undefined ||
                  tgt.y === undefined
                ) {
                  return null;
                }

                const isOutbound = selectedNodeId ? link.source === selectedNodeId : false;
                const isInbound = selectedNodeId ? link.target === selectedNodeId : false;
                const isHighlighted = isOutbound || isInbound;

                const strokeColor = selectedNodeId
                  ? isOutbound
                    ? '#38bdf8'
                    : isInbound
                      ? '#fbbf24'
                      : link.kind === 'internal'
                        ? '#c084fc'
                        : '#2dd4bf'
                  : link.kind === 'internal'
                    ? '#c084fc'
                    : '#2dd4bf';

                const intensity = settings.architectureMeshIntensity ?? 0.1;
                const opacity = selectedNodeId
                  ? isHighlighted
                    ? 0.95
                    : Math.max(0.04, intensity * 0.15)
                  : Math.max(0.15, intensity * 0.85);

                const strokeWidth = isHighlighted ? 2.2 : 1.2;

                const dx = tgt.x - src.x;
                const dy = tgt.y - src.y;
                const dist = Math.hypot(dx, dy);
                if (dist === 0) return null;

                const nx = -dy / dist;
                const ny = dx / dist;
                const arcHeight = Math.min(100, Math.max(25, dist * 0.22));
                const midX = (src.x + tgt.x) / 2;
                const midY = (src.y + tgt.y) / 2;
                const cx = midX + nx * arcHeight;
                const cy = midY + ny * arcHeight;

                return (
                  <path
                    key={`mesh-${link.source}->${link.target}`}
                    d={`M ${src.x} ${src.y} Q ${cx} ${cy} ${tgt.x} ${tgt.y}`}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeOpacity={opacity}
                    strokeDasharray={isHighlighted ? undefined : '4 3'}
                    markerEnd={
                      isHighlighted
                        ? isOutbound
                          ? 'url(#mesh-arrow-outbound)'
                          : 'url(#mesh-arrow-inbound)'
                        : undefined
                    }
                    className='transition-all duration-300'
                  />
                );
              })}
            </g>
          )}

          {/* Layer 2: Nodes */}
          <g className='grove-d3-nodes'>
            {nodes.map((node) => {
              if (node.x === undefined || node.y === undefined) return null;

              const isSelected = selectedNodeId === node.id;
              const isHovered = hoveredNodeId === node.id;
              const isDiffAdded = node.diffState === 'added';
              const isDiffRemoved = node.diffState === 'removed';
              const isDiffModified = node.diffState === 'modified';
              const isDiff = isDiffAdded || isDiffRemoved || isDiffModified;

              const shouldShowLabel = (() => {
                if (isSelected) return true;
                if (settings.labelMode === 'hidden') return false;
                if (isDiff) return true;
                if (settings.labelMode === 'always') return true;
                // 'proximity': show on hover or when zoomed in beyond overview
                const isZoomedIn =
                  fitScaleRef.current > 0 ? transform.k >= fitScaleRef.current * 1.35 : transform.k >= 1.25;
                return isHovered || isZoomedIn;
              })();

              const { haloColor, haloOpacity } = (() => {
                if (isSelected) {
                  const diag = getNodeDiagnosticLevel(node.id, diagnosticSources);
                  const color =
                    diag === 'error'
                      ? HALO_COLORS.selectedError
                      : diag === 'warning'
                        ? HALO_COLORS.selectedWarning
                        : settings.accentColor || '#38bdf8';
                  return { haloColor: color, haloOpacity: 0.85 };
                }
                if (isHovered) {
                  const diag = getNodeDiagnosticLevel(node.id, diagnosticSources);
                  const isWarnOrErr = diag !== 'none';
                  const color =
                    diag === 'error'
                      ? HALO_COLORS.selectedError
                      : diag === 'warning'
                        ? HALO_COLORS.selectedWarning
                        : settings.accentColor || '#38bdf8';
                  return { haloColor: color, haloOpacity: isWarnOrErr ? 0.85 : 0.42 };
                }
                if (isDiffAdded) return { haloColor: '#10b981', haloOpacity: 0.85 };
                if (isDiffRemoved) return { haloColor: '#ef4444', haloOpacity: 0.85 };
                if (isDiffModified) return { haloColor: '#f59e0b', haloOpacity: 0.85 };
                return { haloColor: null, haloOpacity: 0 };
              })();

              return (
                <g
                  key={node.id}
                  data-node-id={node.id}
                  className='grove-d3-node cursor-pointer'
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={(e) => handleNodeClick(node.id, e)}
                  onPointerEnter={() => setHoveredNodeId(node.id)}
                  onPointerLeave={() => setHoveredNodeId((curr) => (curr === node.id ? null : curr))}
                  role='button'
                  aria-label={`Node: ${node.config.label}`}>
                  {/* Diff / Focus Halo */}
                  {haloColor && (
                    <circle
                      r={node.radius + (nodeStyle === 'deluxe' ? 8 : 5)}
                      fill='none'
                      stroke={haloColor}
                      strokeWidth='2'
                      strokeOpacity={haloOpacity}
                      strokeDasharray={isDiffRemoved ? '3 3' : undefined}
                      filter='url(#node-glow)'
                    />
                  )}

                  {nodeStyle === 'classic' ? (
                    /* Mode B: Classic Iconic D3 Circle Dot */
                    <g className='node-classic-group'>
                      <circle
                        r={node.radius}
                        fill={node.config.color || '#38bdf8'}
                        stroke='#ffffff'
                        strokeWidth='1.5'
                        strokeOpacity='0.4'
                      />
                      {shouldShowLabel && (
                        <text
                          x={node.radius + 6}
                          y={4}
                          fill='#e2e8f0'
                          fontSize='11'
                          fontFamily='system-ui, -apple-system, sans-serif'
                          fontWeight='500'
                          className='pointer-events-none drop-shadow-sm'>
                          {node.config.label}
                        </text>
                      )}
                    </g>
                  ) : (
                    /* Mode A: Deluxe SVG Tech Icon + Plate */
                    <g className='node-deluxe-group'>
                      {(() => {
                        const labelText = node.config.label;
                        const plateWidth = shouldShowLabel ? Math.max(68, labelText.length * 7.5 + 44) : 36;
                        const plateHeight = 36;
                        const halfW = plateWidth / 2;
                        const halfH = plateHeight / 2;

                        return (
                          <>
                            {/* Glassmorphism Plate Background */}
                            <rect
                              x={-halfW}
                              y={-halfH}
                              width={plateWidth}
                              height={plateHeight}
                              rx={10}
                              fill='rgba(15, 23, 42, 0.88)'
                              stroke={isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.14)'}
                              strokeWidth={isSelected ? '2' : '1'}
                              className='transition-all duration-200'
                            />

                            {/* Node Accent Border Glow */}
                            <line
                              x1={-halfW + 10}
                              y1={halfH}
                              x2={halfW - 10}
                              y2={halfH}
                              stroke={node.config.color || '#38bdf8'}
                              strokeWidth='2'
                              strokeOpacity='0.7'
                              strokeLinecap='round'
                              className='transition-all duration-200'
                            />

                            {/* Tech Icon */}
                            <D3NodeIcon
                              icon={node.effectiveIcon}
                              config={node.config}
                              size={22}
                              x={shouldShowLabel ? -halfW + 8 : -11}
                              y={-11}
                            />

                            {/* Typography Label */}
                            {shouldShowLabel && (
                              <text
                                x={-halfW + 36}
                                y={4}
                                fill='#f8fafc'
                                fontSize='11.5'
                                fontFamily='ui-monospace, SFMono-Regular, Menlo, monospace'
                                fontWeight='600'
                                className='pointer-events-none'>
                                {labelText}
                              </text>
                            )}
                          </>
                        );
                      })()}
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
}

export default D3Tree;
