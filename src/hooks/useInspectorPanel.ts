import { useCallback, useEffect, useRef, useState } from 'react';
import type { InspectorItem } from '@/components/dom/InspectorSidebar';

/**
 * Delay the unmount of the inspector so its drawer exit animation can run.
 * Must stay in sync with the `slide-drawer-out` animation duration in
 * `tailwind.config.ts`.
 */
export const INSPECTOR_EXIT_MS = 240;

/**
 * Owns the inspector item and keeps it mounted while the drawer plays its exit
 * animation. Without this the panel unmounts instantly on deselect, which reads
 * like a glitch instead of a closing drawer.
 */
export function useInspectorPanel() {
  const [item, setItem] = useState<InspectorItem | null>(null);
  const [exiting, setExiting] = useState(false);
  const itemRef = useRef<InspectorItem | null>(null);
  const exitingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const open = useCallback(
    (next: InspectorItem) => {
      clearTimer();
      itemRef.current = next;
      exitingRef.current = false;
      setExiting(false);
      setItem(next);
    },
    [clearTimer],
  );

  const close = useCallback(() => {
    if (!itemRef.current || exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    clearTimer();
    timerRef.current = setTimeout(() => {
      itemRef.current = null;
      exitingRef.current = false;
      setItem(null);
      setExiting(false);
      timerRef.current = null;
    }, INSPECTOR_EXIT_MS);
  }, [clearTimer]);

  return { item, exiting, open, close };
}
