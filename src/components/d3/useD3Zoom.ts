import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import 'd3-transition';
import type { D3Layout } from '@/context/SettingsContext';
import type { D3NodeDatum } from './useD3ForceTree';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import type { CameraZoomDetail } from '@/components/dom/StatusBar/types';
import type { NavigatorPanDetail, NavigatorViewportDetail } from '@/components/dom/Navigator/types';

export interface UseD3ZoomOptions {
  svgRef: RefObject<SVGSVGElement | null>;
  nodes: D3NodeDatum[];
  dimensions: { width: number; height: number };
  isSettled: boolean;
  d3Layout: D3Layout;
}

export interface UseD3ZoomResult {
  transform: { x: number; y: number; k: number };
  fitScaleRef: React.MutableRefObject<number>;
  handleFit: (animate?: boolean) => void;
  focusNode: (targetNode: D3NodeDatum) => void;
}

/**
 * Manages D3 zoom/pan/fit behaviors, viewport panel offset compensation,
 * and synchronization with Navigator and StatusBar camera controls.
 */
export function useD3Zoom({ svgRef, nodes, dimensions, isSettled, d3Layout }: UseD3ZoomOptions): UseD3ZoomResult {
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const fitScaleRef = useRef<number>(1);
  const settingsWidthRef = useRef<number>(0);
  const isInitialMountRef = useRef<boolean>(true);
  const hasAutoFittedRef = useRef<boolean>(false);

  const [transform, setTransform] = useState<{ x: number; y: number; k: number }>({
    x: 600,
    y: 400,
    k: 1,
  });
  const transformRef = useRef(transform);
  transformRef.current = transform;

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

        const fitK = fitScaleRef.current > 0 ? fitScaleRef.current : 1;
        const virtualDist = (100 * fitK) / (event.transform.k > 0 ? event.transform.k : 1);
        emit('grove:cameradistance', { distance: virtualDist });
      });

    svgElement.call(zoomBehavior);
    svgElement.on('dblclick.zoom', null);
    zoomBehaviorRef.current = zoomBehavior;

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
  }, [svgRef, dimensions.width, dimensions.height]);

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
    [svgRef, nodes, dimensions],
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

  useGroveEvent('grove:fitcamera', () => {
    handleFit(true);
  });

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
      const targetScale = (fitScaleRef.current > 0 ? fitScaleRef.current : 1) * (detail.value / 100);
      svgElement.transition().duration(300).call(zoomBehavior.scaleTo, targetScale);
    }
  });

  useGroveEvent<NavigatorPanDetail>('grove:navigatorpan', (detail) => {
    if (!detail || !svgRef.current || !zoomBehaviorRef.current) return;
    const { k } = transformRef.current;
    if (!(k > 0)) return;
    const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
    const targetX = usableWidth / 2 - detail.x * k;
    const targetY = dimensions.height / 2 - detail.y * k;
    select(svgRef.current).call(zoomBehaviorRef.current.transform, zoomIdentity.translate(targetX, targetY).scale(k));
  });

  const focusNode = useCallback(
    (targetNode: D3NodeDatum) => {
      if (!svgRef.current || !zoomBehaviorRef.current) return;
      if (targetNode.x === undefined || targetNode.y === undefined) return;
      const targetScale = Math.max(1.2, fitScaleRef.current * 1.5);
      const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
      const targetX = usableWidth / 2 - targetNode.x * targetScale;
      const targetY = dimensions.height / 2 - targetNode.y * targetScale;

      select(svgRef.current)
        .transition()
        .duration(600)
        .call(zoomBehaviorRef.current.transform, zoomIdentity.translate(targetX, targetY).scale(targetScale));
    },
    [svgRef, dimensions.width, dimensions.height],
  );

  return { transform, fitScaleRef, handleFit, focusNode };
}
