import { useCallback, useEffect, useRef, useState } from 'react';
import { emit } from '@/lib/starbloomEvents';
import { SETTINGS_PANEL_WIDTH_CSS_VAR } from '@/lib/panelLayout';

export interface UseResizablePanelOptions {
  /** localStorage key used to remember the width per panel. */
  storageKey: string;
  /** Width used on first mount, as a fraction of `window.innerWidth`. Defaults to 0.5. */
  defaultWidthRatio?: number;
  /** SSR-safe initial width rendered before the mount effect runs. Defaults to 640. */
  initialWidth?: number;
  /** Minimum width in pixels. Defaults to 360. */
  minWidth?: number;
  /** Distance reserved on the right edge of the viewport. Defaults to 60. */
  maxWidthOffset?: number;
}

export interface ResizablePanelApi {
  panelWidth: number;
  isDragging: boolean;
  drawerRef: React.RefObject<HTMLDivElement>;
  resizerRef: React.RefObject<HTMLDivElement>;
  handlePointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  handleDoubleClickResizer: () => void;
}

/**
 * Shared resize behaviour for right-hand drawers (Project, Settings, Diagnostics).
 *
 * Handles width persistence, drag gestures, event isolation from the 3D canvas
 * and the `starbloom:settingslayout` / `starbloom:panellayout` / `starbloom:panelresizing`
 * events that keep the tree camera centred on the visible area.
 */
export function useResizablePanel({
  storageKey,
  defaultWidthRatio = 0.5,
  initialWidth = 640,
  minWidth = 360,
  maxWidthOffset = 60,
}: UseResizablePanelOptions): ResizablePanelApi {
  const [panelWidth, setPanelWidth] = useState<number>(initialWidth);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ startX: number; startWidth: number }>({ startX: 0, startWidth: initialWidth });
  const drawerRef = useRef<HTMLDivElement>(null);
  const resizerRef = useRef<HTMLDivElement>(null);
  const panelWidthRef = useRef(panelWidth);
  panelWidthRef.current = panelWidth;

  const clampWidth = useCallback(
    (width: number) => {
      if (typeof window === 'undefined') return width;
      const maxWidth = Math.max(minWidth, window.innerWidth - maxWidthOffset);
      return Math.max(minWidth, Math.min(maxWidth, width));
    },
    [minWidth, maxWidthOffset],
  );

  // Restore the persisted width (or fall back to the ratio default) after mount
  // so the server-rendered markup and the first client render always match.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const val = parseInt(stored, 10);
        if (!Number.isNaN(val)) {
          setPanelWidth(clampWidth(val));
          return;
        }
      }
    } catch {
      // Ignore storage read errors
    }
    if (typeof window !== 'undefined') {
      setPanelWidth(clampWidth(Math.round(window.innerWidth * defaultWidthRatio)));
    }
  }, [storageKey, defaultWidthRatio, clampWidth]);

  const syncLayoutWidth = useCallback((widthPx: number) => {
    if (typeof window === 'undefined') return;
    const effective = window.innerWidth > 640 && widthPx > 0 ? widthPx + 12 : 0;
    document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, `${effective}px`);
    emit('starbloom:settingslayout', { width: effective });
    emit('starbloom:panellayout', { width: effective });
  }, []);

  // Restore the full viewport when the drawer unmounts.
  useEffect(() => {
    return () => {
      document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, '0px');
      emit('starbloom:settingslayout', { width: 0 });
      emit('starbloom:panellayout', { width: 0 });
    };
  }, []);

  useEffect(() => {
    syncLayoutWidth(panelWidth);
  }, [panelWidth, syncLayoutWidth]);

  // Strict event isolation: scrolling or interacting inside the panel must never
  // reach the 3D canvas behind it. The resize handle is intentionally exempt so
  // its native pointerdown still starts a drag.
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    const stopBubble = (event: Event) => {
      if ((event.target as HTMLElement | null)?.closest?.('[data-settings-resizer="true"]')) {
        return;
      }
      event.stopPropagation();
    };
    el.addEventListener('wheel', stopBubble, { passive: true });
    el.addEventListener('pointerdown', stopBubble);
    el.addEventListener('mousedown', stopBubble);
    el.addEventListener('touchstart', stopBubble);
    return () => {
      el.removeEventListener('wheel', stopBubble);
      el.removeEventListener('pointerdown', stopBubble);
      el.removeEventListener('mousedown', stopBubble);
      el.removeEventListener('touchstart', stopBubble);
    };
  }, []);

  // Native listener on the handle itself: the isolation listener above stops the
  // bubbling pointer event before React's synthetic handler at the root can see it.
  useEffect(() => {
    const el = resizerRef.current;
    if (!el) return;
    const handleNativePointerDown = (event: PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();
      emit('starbloom:panelresizing', { resizing: true });
      setIsDragging(true);
      dragStartRef.current = { startX: event.clientX, startWidth: panelWidthRef.current };
    };
    el.addEventListener('pointerdown', handleNativePointerDown);
    return () => {
      el.removeEventListener('pointerdown', handleNativePointerDown);
    };
  }, []);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    emit('starbloom:panelresizing', { resizing: true });
    setIsDragging(true);
    dragStartRef.current = { startX: event.clientX, startWidth: panelWidthRef.current };
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (event: PointerEvent) => {
      const delta = dragStartRef.current.startX - event.clientX;
      const nextWidth = clampWidth(dragStartRef.current.startWidth + delta);
      setPanelWidth(nextWidth);
      syncLayoutWidth(nextWidth);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      emit('starbloom:panelresizing', { resizing: false });
      try {
        localStorage.setItem(storageKey, String(panelWidthRef.current));
      } catch {
        // Ignore storage write errors
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      emit('starbloom:panelresizing', { resizing: false });
    };
  }, [isDragging, clampWidth, syncLayoutWidth, storageKey]);

  const handleDoubleClickResizer = useCallback(() => {
    const defaultWidth =
      typeof window !== 'undefined' ? clampWidth(Math.round(window.innerWidth * defaultWidthRatio)) : initialWidth;
    setPanelWidth(defaultWidth);
    syncLayoutWidth(defaultWidth);
    try {
      localStorage.setItem(storageKey, String(defaultWidth));
    } catch {
      // Ignore storage write errors
    }
  }, [clampWidth, defaultWidthRatio, initialWidth, syncLayoutWidth, storageKey]);

  // Allow "Reset UI" actions elsewhere in the app to restore the default width.
  useEffect(() => {
    const resetPanel = () => {
      const defaultWidth =
        typeof window !== 'undefined' ? clampWidth(Math.round(window.innerWidth * defaultWidthRatio)) : initialWidth;
      setPanelWidth(defaultWidth);
      syncLayoutWidth(defaultWidth);
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage write errors
      }
    };
    window.addEventListener('starbloom:panelwidthreset', resetPanel);
    return () => window.removeEventListener('starbloom:panelwidthreset', resetPanel);
  }, [clampWidth, defaultWidthRatio, initialWidth, syncLayoutWidth, storageKey]);

  return {
    panelWidth,
    isDragging,
    drawerRef,
    resizerRef,
    handlePointerDown,
    handleDoubleClickResizer,
  };
}
