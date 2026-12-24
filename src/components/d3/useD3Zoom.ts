import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import 'd3-transition';
import type { D3Layout } from '@/context/SettingsContext';
import type { D3NodeDatum } from './useD3ForceTree';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { prefersReducedMotion } from '@/lib/motion';
import { FOOTER_BAR_HEIGHT, HEADER_BAR_HEIGHT, readFooterBarHeight, readSettingsPanelWidth } from '@/lib/panelLayout';
import type { CameraZoomDetail } from '@/components/dom/StatusBar/types';
import type { NavigatorPanDetail, NavigatorViewportDetail } from '@/components/dom/Navigator/types';

export interface UseD3ZoomOptions {
  targetRef: RefObject<Element | null>;
  mounted?: boolean;
  nodes: D3NodeDatum[];
  dimensions: { width: number; height: number };
  isSettled: boolean;
  d3Layout: D3Layout;
  isBlooming?: boolean;
  onTransform?: (transform: { x: number; y: number; k: number }) => void;
}

export interface UseD3ZoomResult {
  transform: { x: number; y: number; k: number };
  fitScaleRef: React.MutableRefObject<number>;
  handleFit: (animate?: boolean, duration?: number) => void;
  focusNode: (targetNode: D3NodeDatum) => void;
}

/**
 * Manages D3 zoom/pan/fit behaviors, viewport panel offset compensation,
 * and synchronization with Navigator and StatusBar camera controls.
 */
export function useD3Zoom({
  targetRef,
  mounted = true,
  nodes,
  dimensions,
  isSettled,
  d3Layout,
  isBlooming = false,
  onTransform,
}: UseD3ZoomOptions): UseD3ZoomResult {
  const zoomBehaviorRef = useRef<ZoomBehavior<Element, unknown> | null>(null);
  const onTransformRef = useRef(onTransform);
  onTransformRef.current = onTransform;
  const fitScaleRef = useRef<number>(1);
  const settingsWidthRef = useRef<number>(0);
  const footerHeightRef = useRef<number>(FOOTER_BAR_HEIGHT);
  const isPanelResizingRef = useRef<boolean>(false);
  const isInitialMountRef = useRef<boolean>(true);
  const hasAutoFittedRef = useRef<boolean>(false);
  const userInteractedRef = useRef<boolean>(false);
  const lastBloomFitRef = useRef<number>(0);
  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;

  const [transform, setTransform] = useState<{ x: number; y: number; k: number }>({
    x: 600,
    y: 400,
    k: 1,
  });
  const transformRef = useRef(transform);
  transformRef.current = transform;

  // Track open right-hand side panel width and live footer height so the 2D graph
  // stays centered in the usable viewport area without altering the current zoom.
  useEffect(() => {
    settingsWidthRef.current = readSettingsPanelWidth();
    footerHeightRef.current = readFooterBarHeight();

    const onChromeResize = (e: Event) => {
      const detail = (e as CustomEvent<{ footerHeight?: number }>).detail;
      if (detail && typeof detail.footerHeight === 'number' && Number.isFinite(detail.footerHeight)) {
        footerHeightRef.current = Math.max(0, detail.footerHeight);
      } else {
        footerHeightRef.current = readFooterBarHeight();
      }
    };

    const onResizing = (e: Event) => {
      const detail = (e as CustomEvent<{ resizing?: boolean }>).detail;
      isPanelResizingRef.current = Boolean(detail?.resizing);
    };

    const onLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      const next = detail && typeof detail.width === 'number' ? detail.width : readSettingsPanelWidth();
      if (!Number.isFinite(next) || next < 0) return;

      const prev = settingsWidthRef.current;
      settingsWidthRef.current = next;

      if (next === prev || !targetRef.current || !zoomBehaviorRef.current || isInitialMountRef.current) {
        return;
      }

      const deltaX = (prev - next) / 2;
      if (Math.abs(deltaX) < 0.5) return;

      const cur = transformRef.current;
      const nextTransform = zoomIdentity.translate(cur.x + deltaX, cur.y).scale(cur.k);
      const targetEl = select(targetRef.current);

      if (isPanelResizingRef.current || prefersReducedMotion()) {
        targetEl.call(zoomBehaviorRef.current.transform, nextTransform);
      } else {
        targetEl.transition().duration(300).call(zoomBehaviorRef.current.transform, nextTransform);
      }
    };

    window.addEventListener('starbloom:settingslayout', onLayout);
    window.addEventListener('starbloom:panellayout', onLayout);
    window.addEventListener('starbloom:panelresizing', onResizing);
    window.addEventListener('starbloom:chromeresize', onChromeResize);
    return () => {
      window.removeEventListener('starbloom:settingslayout', onLayout);
      window.removeEventListener('starbloom:panellayout', onLayout);
      window.removeEventListener('starbloom:panelresizing', onResizing);
      window.removeEventListener('starbloom:chromeresize', onChromeResize);
    };
  }, [targetRef]);

  // Setup D3 Zoom on the target element (attaches once when mounted without tearing down on window resize)
  useEffect(() => {
    if (!mounted || !targetRef.current) return;

    const targetEl = select(targetRef.current);

    const zoomBehavior = zoom<Element, unknown>()
      .extent(() => [
        [0, 0],
        [Math.max(1, dimensionsRef.current.width), Math.max(1, dimensionsRef.current.height)],
      ])
      .scaleExtent([0.05, 12])
      .on('zoom', (event: D3ZoomEvent<Element, unknown>) => {
        if (event.sourceEvent) {
          userInteractedRef.current = true;
        }
        const nextTransform = {
          x: event.transform.x,
          y: event.transform.y,
          k: event.transform.k,
        };
        transformRef.current = nextTransform;
        onTransformRef.current?.(nextTransform);
        setTransform(nextTransform);

        const fitK = fitScaleRef.current > 0 ? fitScaleRef.current : 1;
        const virtualDist = (100 * fitK) / (event.transform.k > 0 ? event.transform.k : 1);
        emit('starbloom:cameradistance', { distance: virtualDist });
      });

    targetEl.call(zoomBehavior);
    targetEl.on('dblclick.zoom', null);
    zoomBehaviorRef.current = zoomBehavior;

    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      const { width, height } = dimensionsRef.current;
      const usableWidth = Math.max(200, width - settingsWidthRef.current);
      const topInset = HEADER_BAR_HEIGHT;
      const bottomInset = footerHeightRef.current;
      const usableHeight = Math.max(160, height - topInset - bottomInset);
      const initialX = usableWidth / 2;
      const initialY = topInset + usableHeight / 2;
      targetEl.call(zoomBehavior.transform, zoomIdentity.translate(initialX, initialY).scale(1));
    }

    return () => {
      targetEl.on('.zoom', null);
    };
  }, [targetRef, mounted]);

  // Keep the Navigator viewport rectangle in sync with the D3 zoom transform.
  useEffect(() => {
    if (dimensions.width <= 0 || dimensions.height <= 0) return;
    emit<NavigatorViewportDetail>('starbloom:navigatorviewport', {
      x: transform.x,
      y: transform.y,
      k: transform.k,
      width: dimensions.width,
      height: dimensions.height,
    });
  }, [transform, dimensions]);

  const handleFit = useCallback(
    (animate = true, duration = 600) => {
      if (!targetRef.current || !zoomBehaviorRef.current || nodes.length === 0) return;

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
      const topInset = HEADER_BAR_HEIGHT;
      const bottomInset = footerHeightRef.current;
      const usableHeight = Math.max(160, dimensions.height - topInset - bottomInset);
      const usableCenterY = topInset + usableHeight / 2;

      const scale = Math.max(0.08, Math.min(2.5, Math.min(usableWidth / graphWidth, usableHeight / graphHeight)));
      fitScaleRef.current = scale;

      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      const targetX = usableWidth / 2 - centerX * scale;
      const targetY = usableCenterY - centerY * scale;

      const targetTransform = zoomIdentity.translate(targetX, targetY).scale(scale);
      const targetEl = select(targetRef.current);

      if (animate) {
        targetEl.transition().duration(duration).call(zoomBehaviorRef.current.transform, targetTransform);
      } else {
        targetEl.call(zoomBehaviorRef.current.transform, targetTransform);
      }
    },
    [targetRef, nodes, dimensions],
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
    if (!isBlooming || userInteractedRef.current || nodes.length === 0) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastBloomFitRef.current < 700) return;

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
    if (!Number.isFinite(minX)) return;

    const { x, y, k } = transformRef.current;
    const margin = 60;
    const topInset = HEADER_BAR_HEIGHT;
    const bottomInset = footerHeightRef.current;
    const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
    const fitsHorizontally = minX * k + x >= margin && maxX * k + x <= usableWidth - margin;
    const fitsVertically =
      minY * k + y >= topInset + margin && maxY * k + y <= dimensions.height - bottomInset - margin;
    if (fitsHorizontally && fitsVertically) return;

    lastBloomFitRef.current = now;
    handleFit(true, 400);
  }, [isBlooming, nodes, dimensions.width, dimensions.height, handleFit]);

  useEffect(() => {
    if (!isBlooming && isSettled && nodes.length > 0) {
      if (!hasAutoFittedRef.current) {
        hasAutoFittedRef.current = true;
        handleFit(true);
      } else if (pendingLayoutFitRef.current && nodes !== nodesAtSwitchRef.current) {
        pendingLayoutFitRef.current = false;
        handleFit(true);
      }
    }
  }, [isBlooming, isSettled, nodes, handleFit]);

  useStarBloomEvent('starbloom:fitcamera', () => {
    userInteractedRef.current = false;
    handleFit(true);
  });

  useStarBloomEvent<CameraZoomDetail>('starbloom:camerazoom', (detail) => {
    if (!targetRef.current || !zoomBehaviorRef.current || !detail) return;
    const targetEl = select(targetRef.current);
    const zoomBehavior = zoomBehaviorRef.current;

    if (detail.type === 'step') {
      const step = detail.value ?? 0;
      const factor = step > 0 ? 1.25 : 0.8;
      targetEl.transition().duration(250).call(zoomBehavior.scaleBy, factor);
      return;
    }

    if (detail.type === 'scrub') {
      const dx = detail.value ?? 0;
      const factor = 1 + dx * 0.008;
      targetEl.call(zoomBehavior.scaleBy, factor);
      return;
    }

    if (detail.type === 'preset' && detail.value) {
      const targetScale = (fitScaleRef.current > 0 ? fitScaleRef.current : 1) * (detail.value / 100);
      targetEl.transition().duration(300).call(zoomBehavior.scaleTo, targetScale);
    }
  });

  useStarBloomEvent<NavigatorPanDetail>('starbloom:navigatorpan', (detail) => {
    if (!detail || !targetRef.current || !zoomBehaviorRef.current) return;
    const { k } = transformRef.current;
    if (!(k > 0)) return;
    const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
    const topInset = HEADER_BAR_HEIGHT;
    const usableHeight = Math.max(160, dimensions.height - topInset - footerHeightRef.current);
    const targetX = usableWidth / 2 - detail.x * k;
    const targetY = topInset + usableHeight / 2 - detail.y * k;
    select(targetRef.current).call(
      zoomBehaviorRef.current.transform,
      zoomIdentity.translate(targetX, targetY).scale(k),
    );
  });

  const focusNode = useCallback(
    (targetNode: D3NodeDatum) => {
      if (!targetRef.current || !zoomBehaviorRef.current) return;
      if (targetNode.x === undefined || targetNode.y === undefined) return;
      const targetScale = Math.max(1.2, fitScaleRef.current * 1.5);
      const usableWidth = Math.max(200, dimensions.width - settingsWidthRef.current);
      const topInset = HEADER_BAR_HEIGHT;
      const usableHeight = Math.max(160, dimensions.height - topInset - footerHeightRef.current);
      const targetX = usableWidth / 2 - targetNode.x * targetScale;
      const targetY = topInset + usableHeight / 2 - targetNode.y * targetScale;

      select(targetRef.current)
        .transition()
        .duration(600)
        .call(zoomBehaviorRef.current.transform, zoomIdentity.translate(targetX, targetY).scale(targetScale));
    },
    [targetRef, dimensions.width, dimensions.height],
  );

  return { transform, fitScaleRef, handleFit, focusNode };
}
