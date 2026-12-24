import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { select } from 'd3-selection';
import { drag, type D3DragEvent } from 'd3-drag';
import type { TechConfig } from '@/config/techIcons';
import type { TreeDiff } from '@/components/canvas/Tree';
import { useSettings, ThemePreset, type D3Layout } from '@/context/SettingsContext';
import { THEME_CONFIGS } from '@/components/canvas/Scene';
import { useD3ForceTree, type D3LinkDatum, type D3NodeDatum, type D3NodeStyle } from './useD3ForceTree';
import { useD3Zoom } from './useD3Zoom';
import { D3LabelsOverlay } from './D3LabelsOverlay';
import { drawD3Canvas, findD3NodeAt } from './D3CanvasRenderer';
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
  const [isDraggingNode, setIsDraggingNode] = useState(false);
  const [, setLabelTick] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const bornAtMapRef = useRef<Map<string, number>>(new Map());
  const dragMovedRef = useRef(false);
  const lastLabelTickRef = useRef(0);

  const selectedNodeIdRef = useRef<string | null>(selectedNodeId);
  selectedNodeIdRef.current = selectedNodeId;
  const hoveredNodeIdRef = useRef<string | null>(hoveredNodeId);
  hoveredNodeIdRef.current = hoveredNodeId;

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
  // parent and pushes neighbors outward in live physics.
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

  const currentTheme = THEME_CONFIGS[settings.themePreset as ThemePreset] ?? THEME_CONFIGS['deep-space'];
  const connectionLineColor = resolveConnectionLineColor(settings.connectionLineColor || '#ffffff', surfaceMode);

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

  // Live refs read inside the requestAnimationFrame Canvas draw loop
  const nodesRef = useRef<D3NodeDatum[]>([]);
  const linksRef = useRef<D3LinkDatum[]>([]);
  const archLinksRef = useRef<ArchitectureLink[]>(architectureLinks);
  archLinksRef.current = architectureLinks;
  const transformRef = useRef<{ x: number; y: number; k: number }>({ x: 600, y: 400, k: 1 });
  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;
  const nodeStyleRef = useRef(nodeStyle);
  nodeStyleRef.current = nodeStyle;
  const surfaceModeRef = useRef(surfaceMode);
  surfaceModeRef.current = surfaceMode;
  const effectiveBgRef = useRef(effectiveBackground);
  effectiveBgRef.current = effectiveBackground;
  const glowColorRef = useRef(currentTheme.point1);
  glowColorRef.current = currentTheme.point1;
  const lineColorRef = useRef(connectionLineColor);
  lineColorRef.current = connectionLineColor;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const diagSourcesRef = useRef<NodeDiagnosticSources>({
    auditReport: null,
    outdatedReport: null,
    complexityReport: null,
    removedIds: new Set(),
    modifiedIds: new Set(),
    treatHighComplexityAsError: true,
  });
  const getNodeByIdRef = useRef<(id: string) => D3NodeDatum | undefined>(() => undefined);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null || typeof window === 'undefined') return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = dimensionsRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const s = settingsRef.current;

      const { hasActiveAnimations } = drawD3Canvas(ctx, {
        width,
        height,
        dpr,
        transform: transformRef.current,
        nodes: nodesRef.current,
        links: linksRef.current,
        architectureLinks: archLinksRef.current,
        getNodeById: getNodeByIdRef.current,
        nodeStyle: nodeStyleRef.current,
        accentColor: s.accentColor || '#38bdf8',
        surfaceMode: surfaceModeRef.current,
        effectiveBackground: effectiveBgRef.current,
        glowColor: glowColorRef.current,
        connectionLineColor: lineColorRef.current,
        connectionLineWidth: s.connectionLineWidth ?? 0.025,
        connectionLineIntensity: s.connectionLineIntensity ?? 0.35,
        showArchitectureMesh: Boolean(s.showArchitectureMesh),
        architectureMeshIntensity: s.architectureMeshIntensity ?? 0.1,
        selectedNodeId: selectedNodeIdRef.current,
        hoveredNodeId: hoveredNodeIdRef.current,
        diagnosticSources: diagSourcesRef.current,
        bornAtMap: bornAtMapRef.current,
        now,
        reducedMotion: prefersReducedMotion(),
        onImageLoaded: scheduleDraw,
      });

      if (hasActiveAnimations) {
        scheduleDraw();
      }
    });
  }, []);

  const handlePhysicsTick = useCallback(
    (liveNodes: D3NodeDatum[], liveLinks: D3LinkDatum[]) => {
      nodesRef.current = liveNodes;
      linksRef.current = liveLinks;
      scheduleDraw();
      if (selectedNodeIdRef.current || hoveredNodeIdRef.current) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - lastLabelTickRef.current >= 33) {
          lastLabelTickRef.current = now;
          setLabelTick((t) => (t + 1) | 0);
        }
      }
    },
    [scheduleDraw],
  );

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
    isBlooming,
    onTick: handlePhysicsTick,
  });
  nodesRef.current = nodes;
  linksRef.current = links;
  getNodeByIdRef.current = getNodeById;

  const handleTransform = useCallback(
    (nextTransform: { x: number; y: number; k: number }) => {
      transformRef.current = nextTransform;
      scheduleDraw();
    },
    [scheduleDraw],
  );

  const { transform, handleFit, focusNode } = useD3Zoom({
    targetRef: canvasRef,
    mounted,
    nodes,
    dimensions,
    isSettled,
    d3Layout,
    isBlooming,
    onTransform: handleTransform,
  });
  transformRef.current = transform;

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
  diagSourcesRef.current = diagnosticSources;

  const reheatRef = useRef(reheat);
  reheatRef.current = reheat;
  const resetPositionsRef = useRef(resetPositions);
  resetPositionsRef.current = resetPositions;

  useEffect(() => {
    return registerSprout(() => {
      bornAtMapRef.current.clear();
      resetPositionsRef.current();
      setBloomKey((k) => k + 1);
      reheatRef.current();
    });
  }, []);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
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

  // Size backing store for HiDPI screens and trigger redraw on visual state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mounted) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.floor(dimensions.width * dpr));
    const targetH = Math.max(1, Math.floor(dimensions.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    scheduleDraw();
  }, [
    mounted,
    dimensions.width,
    dimensions.height,
    nodes,
    links,
    architectureLinks,
    transform,
    nodeStyle,
    selectedNodeId,
    hoveredNodeId,
    diagnosticSources,
    surfaceMode,
    effectiveBackground,
    currentTheme.point1,
    connectionLineColor,
    settings.accentColor,
    settings.connectionLineWidth,
    settings.connectionLineIntensity,
    settings.showArchitectureMesh,
    settings.architectureMeshIntensity,
    scheduleDraw,
  ]);

  // Attach d3-drag to canvas so dragging a node repositions it while dragging empty space pans via d3-zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!mounted || !canvas || !simulation) return;

    const toWorld = (event: { sourceEvent?: Event; x: number; y: number }) => {
      const rect = canvas.getBoundingClientRect();
      const se = event.sourceEvent as MouseEvent | TouchEvent | undefined;
      let clientX: number | undefined;
      let clientY: number | undefined;
      if (se && 'clientX' in se) {
        clientX = se.clientX;
        clientY = se.clientY;
      } else if (se && 'touches' in se && se.touches[0]) {
        clientX = se.touches[0].clientX;
        clientY = se.touches[0].clientY;
      }
      const sx = clientX !== undefined ? clientX - rect.left : event.x;
      const sy = clientY !== undefined ? clientY - rect.top : event.y;
      const t = transformRef.current;
      return {
        wx: (sx - t.x) / (t.k || 1),
        wy: (sy - t.y) / (t.k || 1),
      };
    };

    const behavior = drag<HTMLCanvasElement, unknown>()
      .subject((event) => {
        const { wx, wy } = toWorld(event);
        return findD3NodeAt(nodesRef.current, wx, wy, nodeStyleRef.current) as D3NodeDatum | undefined;
      })
      .on('start', (event: D3DragEvent<HTMLCanvasElement, unknown, D3NodeDatum>) => {
        const target = event.subject;
        if (!target || target.x === undefined || target.y === undefined) return;
        dragMovedRef.current = false;
        setIsDraggingNode(true);
        if (!event.active) simulation.alphaTarget(0.3).restart();
        target.fx = target.x;
        target.fy = target.y;
      })
      .on('drag', (event: D3DragEvent<HTMLCanvasElement, unknown, D3NodeDatum>) => {
        const target = event.subject;
        if (!target) return;
        dragMovedRef.current = true;
        const { wx, wy } = toWorld(event);
        target.fx = wx;
        target.fy = wy;
        scheduleDraw();
      })
      .on('end', (event: D3DragEvent<HTMLCanvasElement, unknown, D3NodeDatum>) => {
        const target = event.subject;
        setIsDraggingNode(false);
        if (!target) return;
        if (!event.active) simulation.alphaTarget(0);
        target.fx = null;
        target.fy = null;
      });

    const selection = select(canvas);
    selection.call(behavior);
    return () => {
      selection.on('.drag', null);
    };
  }, [mounted, simulation, scheduleDraw]);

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
    (id: string) => {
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

  const hitTestClient = useCallback((clientX: number, clientY: number): D3NodeDatum | undefined => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const rect = canvas.getBoundingClientRect();
    const t = transformRef.current;
    const wx = (clientX - rect.left - t.x) / (t.k || 1);
    const wy = (clientY - rect.top - t.y) / (t.k || 1);
    return findD3NodeAt(nodesRef.current, wx, wy, nodeStyleRef.current);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (isDraggingNode) return;
      const hit = hitTestClient(e.clientX, e.clientY);
      const nextId = hit ? hit.id : null;
      if (nextId !== hoveredNodeIdRef.current) {
        setHoveredNodeId(nextId);
      }
    },
    [hitTestClient, isDraggingNode],
  );

  const handlePointerLeave = useCallback(() => {
    if (hoveredNodeIdRef.current !== null) {
      setHoveredNodeId(null);
    }
  }, []);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (dragMovedRef.current) {
        dragMovedRef.current = false;
        return;
      }
      const hit = hitTestClient(e.clientX, e.clientY);
      if (hit) {
        handleNodeClick(hit.id);
      } else if (selectedNodeIdRef.current !== null) {
        setSelectedNodeId(null);
        emit('starbloom:selectnode', { nodeId: null, source: 'tree' });
        emit('starbloom:nodeselect', { nodeId: null });
      }
    },
    [hitTestClient, handleNodeClick],
  );

  if (!mounted) {
    return <div className='h-full w-full' />;
  }

  const selectedNode = selectedNodeId ? getNodeById(selectedNodeId) : undefined;
  const hoveredNode = hoveredNodeId && hoveredNodeId !== selectedNodeId ? getNodeById(hoveredNodeId) : undefined;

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
      <canvas
        ref={canvasRef}
        data-testid='d3-canvas'
        style={{ width: `${dimensions.width}px`, height: `${dimensions.height}px` }}
        className={`block select-none outline-none ${
          isDraggingNode ? 'cursor-grabbing' : hoveredNodeId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleCanvasClick}
        onDoubleClick={() => handleFit(true)}
      />

      <svg
        data-testid='d3-labels-svg'
        width='100%'
        height='100%'
        className='pointer-events-none absolute inset-0 select-none'>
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
      </svg>
    </div>
  );
}

export default D3Tree;
