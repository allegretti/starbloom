import * as THREE from 'three';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { isProgrammaticCameraActive } from './physicsControl';

const INTERACTIVE_DOM_SELECTOR =
  'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]';

function getSettingsPanelWidth(): number {
  if (typeof window === 'undefined') return 0;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width');
  return parseFloat(raw) || 0;
}

export interface UseTreeSelectionOptions {
  camera: THREE.Camera;
  timelineMode: boolean;
  selectedNodeId?: string | null;
  onNodeSelect?: (nodeId: string | null) => void;
  onNodeClick?: (nodeId: string) => void;
}

/**
 * Manages node selection/hover state, drag-vs-click disambiguation, Escape deselect,
 * canvas backdrop missed clicks, and presentation toggle coordination for `Tree`.
 */
export function useTreeSelection({
  camera,
  timelineMode,
  selectedNodeId,
  onNodeSelect,
  onNodeClick,
}: UseTreeSelectionOptions) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const selectedId = selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const [isPresentationActive, setIsPresentationActive] = useState(false);
  const isPresentationActiveRef = useRef(false);
  isPresentationActiveRef.current = isPresentationActive;

  useGroveEvent<{ active?: boolean }>('grove:presentationtoggle', (detail) => {
    setIsPresentationActive((prev) => (detail?.active !== undefined ? detail.active : !prev));
  });

  const handleSelect = useCallback(
    (id: string | null) => {
      selectedIdRef.current = id;
      if (selectedNodeId === undefined) {
        setInternalSelectedId(id);
      }
      onNodeSelect?.(id);
      emit('grove:nodeselect', { nodeId: id });
    },
    [selectedNodeId, onNodeSelect],
  );

  const pointerDownInfoRef = useRef<{
    clientX: number;
    clientY: number;
    camQuat: THREE.Quaternion;
    time: number;
  }>({
    clientX: 0,
    clientY: 0,
    camQuat: new THREE.Quaternion(),
    time: 0,
  });

  const recordPointerDown = useCallback(
    (clientX: number, clientY: number) => {
      pointerDownInfoRef.current.clientX = clientX;
      pointerDownInfoRef.current.clientY = clientY;
      pointerDownInfoRef.current.time = Date.now();
      if (camera) {
        pointerDownInfoRef.current.camQuat.copy(camera.quaternion);
      }
    },
    [camera],
  );

  useEffect(() => {
    const handleNativePointerDown = (e: MouseEvent | PointerEvent) => {
      recordPointerDown(e.clientX, e.clientY);
    };

    window.addEventListener('pointerdown', handleNativePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handleNativePointerDown);
  }, [recordPointerDown]);

  const onNodeClickRef = useRef(onNodeClick);
  onNodeClickRef.current = onNodeClick;

  const handleAtomPointerOver = useCallback(
    (nodeId: string) => {
      if (timelineMode) return;
      setHoveredNodeId(nodeId);
    },
    [timelineMode],
  );

  const handleAtomPointerOut = useCallback(
    (nodeId: string) => {
      if (timelineMode) return;
      setHoveredNodeId((curr) => (curr === nodeId ? null : curr));
    },
    [timelineMode],
  );

  const handleAtomClick = useCallback(
    (nodeId: string, event?: ThreeEvent<MouseEvent>) => {
      if (timelineMode) return;

      const settingsWidth = getSettingsPanelWidth();
      const clientX = event?.clientX ?? (event?.nativeEvent as MouseEvent)?.clientX;
      if (settingsWidth > 0 && clientX !== undefined && clientX >= window.innerWidth - settingsWidth) {
        return;
      }

      const nativeTarget = (event?.nativeEvent as MouseEvent)?.target as HTMLElement | null;
      if (nativeTarget?.closest?.(INTERACTIVE_DOM_SELECTOR)) {
        return;
      }

      if (event) {
        if (typeof event.delta === 'number' && event.delta > 5) return;
        const clickY = event.clientY ?? (event.nativeEvent as MouseEvent)?.clientY;
        if (clientX !== undefined && clickY !== undefined && pointerDownInfoRef.current.time > 0) {
          const dx = clientX - pointerDownInfoRef.current.clientX;
          const dy = clickY - pointerDownInfoRef.current.clientY;
          if (Math.hypot(dx, dy) > 5) return;
        }
      }

      if (!isProgrammaticCameraActive() && camera && pointerDownInfoRef.current.time > 0) {
        if (camera.quaternion.angleTo(pointerDownInfoRef.current.camQuat) > 0.05) {
          return;
        }
      }

      if (isPresentationActiveRef.current) {
        setIsPresentationActive(false);
        emit('grove:presentationtoggle', { active: false });
      }

      const nextId = selectedIdRef.current === nodeId ? null : nodeId;
      selectedIdRef.current = nextId;
      handleSelect(nextId);
      if (nextId !== null) {
        onNodeClickRef.current?.(nodeId);
      }
    },
    [camera, handleSelect, timelineMode],
  );

  const handlePointerMissed = useCallback(
    (event?: MouseEvent | PointerEvent) => {
      setHoveredNodeId(null);
      if (event) {
        const target = event.target as HTMLElement | null;
        if (target?.closest(INTERACTIVE_DOM_SELECTOR)) return;

        const settingsWidth = getSettingsPanelWidth();
        if (settingsWidth > 0 && event.clientX >= window.innerWidth - settingsWidth) {
          return;
        }
      }
      handleSelect(null);
    },
    [handleSelect],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (document.activeElement as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        handleSelect(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSelect]);

  useGroveEvent<{ nodeId: string | null }>('grove:selectnode', (detail) => {
    if (detail && detail.nodeId !== undefined) {
      handleSelect(detail.nodeId);
    }
  });

  useGroveEvent<{ clientX?: number; clientY?: number }>('grove:canvasmissed', (detail) => {
    setHoveredNodeId(null);
    if (detail && pointerDownInfoRef.current.time > 0 && detail.clientX !== undefined && detail.clientY !== undefined) {
      const dx = detail.clientX - pointerDownInfoRef.current.clientX;
      const dy = detail.clientY - pointerDownInfoRef.current.clientY;
      if (Math.hypot(dx, dy) > 5) return;
    }
    handleSelect(null);
  });

  return {
    selectedId,
    selectedIdRef,
    hoveredNodeId,
    setHoveredNodeId,
    isPresentationActive,
    isPresentationActiveRef,
    setIsPresentationActive,
    handleSelect,
    handleAtomPointerOver,
    handleAtomPointerOut,
    handleAtomClick,
    handlePointerMissed,
    pointerDownInfoRef,
  };
}
