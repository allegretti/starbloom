import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import type { NavigatorNodesDetail, NavigatorPanDetail, NavigatorToggleDetail, NavigatorViewportDetail } from './types';

const MINI_WIDTH = 210;
const MINI_HEIGHT = 150;
const MINI_PADDING = 8;

export interface NavigatorProps {
  /** Start open (tests and deep links). Defaults to closed. */
  initialOpen?: boolean;
}

interface PanelPosition {
  left: number;
  top: number;
}

interface Mapping {
  minX: number;
  minY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Minimal Photoshop-style Navigator for the 2D tree.
 *
 * Renders a compressed silhouette of the graph plus the current viewport
 * rectangle. Dragging the thumbnail pans the 2D view; the whole panel is also
 * draggable from its header. It only mounts in 2D mode — the 3D scene keeps the
 * radar Minimap on the timeline.
 */
export function Navigator({ initialOpen = false }: NavigatorProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [detail, setDetail] = useState<NavigatorNodesDetail | null>(null);
  const [viewport, setViewport] = useState<NavigatorViewportDetail | null>(null);
  const [position, setPosition] = useState<PanelPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    left: number;
    top: number;
    pointerId: number;
  } | null>(null);
  const isPanningRef = useRef(false);

  useStarBloomEvent<NavigatorToggleDetail>('starbloom:navigatortoggle', (next) => {
    setIsOpen((prev) => next?.open ?? !prev);
  });

  useStarBloomEvent<NavigatorNodesDetail>('starbloom:navigatornodes', (next) => {
    if (next) setDetail(next);
  });

  useStarBloomEvent<NavigatorViewportDetail>('starbloom:navigatorviewport', (next) => {
    if (next) setViewport(next);
  });

  const mapping = useMemo<Mapping | null>(() => {
    if (!detail || detail.nodes.length === 0) return null;
    const { minX, maxX, minY, maxY } = detail.bounds;
    const graphWidth = Math.max(1, maxX - minX);
    const graphHeight = Math.max(1, maxY - minY);
    const scale = Math.min(
      (MINI_WIDTH - MINI_PADDING * 2) / graphWidth,
      (MINI_HEIGHT - MINI_PADDING * 2) / graphHeight,
    );
    return {
      minX,
      minY,
      scale,
      offsetX: (MINI_WIDTH - graphWidth * scale) / 2,
      offsetY: (MINI_HEIGHT - graphHeight * scale) / 2,
    };
  }, [detail]);

  const viewportRect = useMemo(() => {
    if (!mapping || !viewport || viewport.k <= 0) return null;
    const left = -viewport.x / viewport.k;
    const top = -viewport.y / viewport.k;
    return {
      x: mapping.offsetX + (left - mapping.minX) * mapping.scale,
      y: mapping.offsetY + (top - mapping.minY) * mapping.scale,
      width: Math.max(2, (viewport.width / viewport.k) * mapping.scale),
      height: Math.max(2, (viewport.height / viewport.k) * mapping.scale),
    };
  }, [mapping, viewport]);

  const panTo = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (!mapping) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = ((event.clientX - rect.left) / rect.width) * MINI_WIDTH;
      const py = ((event.clientY - rect.top) / rect.height) * MINI_HEIGHT;
      const graphX = mapping.minX + (px - mapping.offsetX) / mapping.scale;
      const graphY = mapping.minY + (py - mapping.offsetY) / mapping.scale;
      emit<NavigatorPanDetail>('starbloom:navigatorpan', { x: graphX, y: graphY });
    },
    [mapping],
  );

  const handlePanStart = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    isPanningRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    panTo(event);
  };

  const handlePanMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!isPanningRef.current) return;
    panTo(event);
  };

  const handlePanEnd = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!isPanningRef.current) return;
    isPanningRef.current = false;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    }
  };

  const startPanelDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button > 0 || (event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOriginRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: position?.left ?? rect.left,
      top: position?.top ?? rect.top,
      pointerId: event.pointerId,
    };
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;
    const handlePointerMove = (event: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin || event.pointerId !== origin.pointerId) return;
      const rect = panelRef.current?.getBoundingClientRect();
      const width = rect?.width ?? 236;
      const height = rect?.height ?? 210;
      setPosition({
        left: Math.max(0, Math.min(window.innerWidth - width, origin.left + event.clientX - origin.pointerX)),
        top: Math.max(0, Math.min(window.innerHeight - height, origin.top + event.clientY - origin.pointerY)),
      });
    };
    const handlePointerUp = (event: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin || event.pointerId !== origin.pointerId) return;
      dragOriginRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  if (!isOpen) return null;

  return (
    <section
      ref={panelRef}
      role='region'
      aria-label={t('navigator.title')}
      data-testid='navigator-panel'
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      style={position ? { left: position.left, top: position.top, right: 'auto', bottom: 'auto' } : undefined}
      className={cn(
        'fixed z-[96] w-[236px] rounded-xl border border-white/[0.12] bg-slate-950/92 p-2.5 text-slate-200 shadow-[0_12px_42px_rgba(0,0,0,0.6)] backdrop-blur-xl',
        position ? '' : 'bottom-14 left-3',
      )}>
      <header
        onPointerDown={startPanelDrag}
        className={cn(
          'mb-2 flex touch-none items-center justify-between gap-2',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
        )}>
        <div className='flex items-center gap-1.5'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            className='text-sky-300'
            aria-hidden='true'>
            <rect x='3' y='3' width='18' height='18' rx='2' />
            <rect x='7' y='7' width='7' height='5' rx='1' />
          </svg>
          <h2 className='m-0 text-[10px] font-bold tracking-[0.12em] text-sky-100 uppercase'>{t('navigator.title')}</h2>
        </div>
        <button
          type='button'
          onClick={() => setIsOpen(false)}
          aria-label={t('navigator.close')}
          data-testid='navigator-close'
          className='flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.04] text-[11px] text-slate-400 transition-colors hover:border-white/25 hover:text-white'>
          ×
        </button>
      </header>

      <div className='relative'>
        <svg
          viewBox={`0 0 ${MINI_WIDTH} ${MINI_HEIGHT}`}
          width='100%'
          height={MINI_HEIGHT}
          role='presentation'
          data-testid='navigator-canvas'
          onPointerDown={handlePanStart}
          onPointerMove={handlePanMove}
          onPointerUp={handlePanEnd}
          onPointerCancel={handlePanEnd}
          className='block cursor-crosshair touch-none rounded-lg border border-white/[0.06] bg-black/45'>
          {mapping &&
            detail?.nodes.map((node) => (
              <circle
                key={node.id}
                cx={mapping.offsetX + (node.x - mapping.minX) * mapping.scale}
                cy={mapping.offsetY + (node.y - mapping.minY) * mapping.scale}
                r={Math.max(1.1, Math.min(3.2, node.radius * mapping.scale * 0.55))}
                fill={node.color}
                opacity={0.6}
              />
            ))}
          {viewportRect && (
            <rect
              data-testid='navigator-viewport'
              x={viewportRect.x}
              y={viewportRect.y}
              width={viewportRect.width}
              height={viewportRect.height}
              rx={2}
              fill='rgba(56,189,248,0.12)'
              stroke='#38bdf8'
              strokeWidth={1.25}
            />
          )}
        </svg>
        {!mapping && (
          <span className='pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center text-[10px] text-slate-500'>
            {t('navigator.empty')}
          </span>
        )}
      </div>

      <p className='mb-0 mt-1.5 text-[9px] leading-snug text-slate-500'>{t('navigator.panHint')}</p>
    </section>
  );
}

export default Navigator;
