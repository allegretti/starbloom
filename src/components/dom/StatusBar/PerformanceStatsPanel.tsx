import React, { useCallback, useEffect, useState } from 'react';
import { Stats } from '@react-three/drei';
import { useTranslation } from '@/i18n/I18nContext';

interface PerformancePanelPosition {
  left: number;
  top: number;
}

const PERFORMANCE_PANEL_POSITION_KEY = 'starbloom:performance-panel-position:v1';

/**
 * Draggable floating Performance HUD (Three.js + Stats.js FPS graph) for devMode.
 */
export function PerformanceStatsPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const panelRef = React.useRef<HTMLElement>(null);
  const statsContainerRef = React.useRef<HTMLDivElement>(null);
  const positionRef = React.useRef<PerformancePanelPosition | null>(null);
  const dragOriginRef = React.useRef<{
    pointerX: number;
    pointerY: number;
    left: number;
    top: number;
    pointerId: number;
  } | null>(null);
  const [position, setPosition] = useState<PerformancePanelPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const updatePosition = useCallback((nextPosition: PerformancePanelPosition) => {
    positionRef.current = nextPosition;
    setPosition(nextPosition);
  }, []);

  const clampPosition = useCallback((left: number, top: number): PerformancePanelPosition => {
    const panel = panelRef.current;
    const rect = panel?.getBoundingClientRect();
    const width = rect?.width || 224;
    const height = rect?.height || 150;
    return {
      left: Math.max(0, Math.min(window.innerWidth - width, left)),
      top: Math.max(0, Math.min(window.innerHeight - height, top)),
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PERFORMANCE_PANEL_POSITION_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('left' in parsed) ||
        !('top' in parsed) ||
        typeof parsed.left !== 'number' ||
        !Number.isFinite(parsed.left) ||
        typeof parsed.top !== 'number' ||
        !Number.isFinite(parsed.top)
      ) {
        return;
      }
      updatePosition(clampPosition(parsed.left, parsed.top));
    } catch {
      // Ignore unavailable or malformed persisted panel positions.
    }
  }, [clampPosition, updatePosition]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin || event.pointerId !== origin.pointerId) return;
      updatePosition(
        clampPosition(origin.left + event.clientX - origin.pointerX, origin.top + event.clientY - origin.pointerY),
      );
    };
    const handlePointerUp = (event: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin || event.pointerId !== origin.pointerId) return;
      dragOriginRef.current = null;
      setIsDragging(false);
      const finalPosition = positionRef.current;
      if (!finalPosition) return;
      try {
        localStorage.setItem(PERFORMANCE_PANEL_POSITION_KEY, JSON.stringify(finalPosition));
      } catch {
        // Keep the panel usable when browser storage is unavailable.
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [clampPosition, updatePosition]);

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button > 0 || (event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOriginRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: positionRef.current?.left ?? rect.left,
      top: positionRef.current?.top ?? rect.top,
      pointerId: event.pointerId,
    };
    setIsDragging(true);
  };

  useEffect(() => {
    const container = statsContainerRef.current;
    if (!container) return;

    const patchGraph = (el: HTMLElement) => {
      Object.assign(el.style, {
        position: 'relative',
        top: 'auto',
        left: 'auto',
        right: 'auto',
        bottom: 'auto',
        zIndex: '1',
        opacity: '1',
        width: '80px',
        height: '48px',
        margin: '0 auto',
        flex: '0 0 80px',
      });
    };

    const tryPatch = () => {
      const graph = container.querySelector<HTMLElement>('.starbloom-stats-graph');
      if (graph) patchGraph(graph);
    };

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (node instanceof HTMLElement) {
            if (node.classList.contains('starbloom-stats-graph')) {
              patchGraph(node);
            } else {
              const inner = node.querySelector<HTMLElement>('.starbloom-stats-graph');
              if (inner) patchGraph(inner);
            }
          }
        }
      }
    });

    observer.observe(container, { childList: true, subtree: true });
    requestAnimationFrame(tryPatch);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={panelRef}
      role='region'
      id='performance-stats-panel'
      aria-label={t('status.performanceMonitor')}
      data-testid='performance-stats-panel'
      onPointerDown={(event) => event.stopPropagation()}
      style={
        position
          ? {
              left: position.left,
              top: position.top,
              right: 'auto',
              bottom: 'auto',
            }
          : undefined
      }
      className={`fixed z-[110] w-[224px] rounded-xl border border-emerald-300/20 bg-slate-950/95 p-3 shadow-[0_12px_42px_rgba(0,0,0,0.65),0_0_24px_rgba(16,185,129,0.08)] backdrop-blur-xl ${
        position ? '' : 'bottom-12 right-3'
      }`}>
      <header
        onPointerDown={startDrag}
        className={`mb-2 flex items-center justify-between gap-3 touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}>
        <div className='flex items-center gap-2'>
          <span className='h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]' />
          <div>
            <h2 className='m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-100'>PERFORMANCE</h2>
            <p className='m-0 text-[9px] text-slate-500'>Three.js · Stats.js</p>
          </div>
        </div>
        <button
          type='button'
          onClick={onClose}
          aria-label={t('status.performanceMonitorClose')}
          className='flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-sm text-slate-400 transition-colors hover:border-white/20 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent'>
          ×
        </button>
      </header>
      <div
        ref={statsContainerRef}
        data-testid='statsjs-container'
        className='flex min-h-[54px] items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-black/40 p-1'>
        <Stats showPanel={0} parent={statsContainerRef} className='starbloom-stats-graph' />
      </div>
      <p className='mb-0 mt-2 text-[9px] leading-relaxed text-slate-500'>{t('status.performanceMonitorHint')}</p>
    </section>
  );
}
