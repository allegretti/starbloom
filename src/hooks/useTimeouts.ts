import { useCallback, useEffect, useRef } from 'react';

/**
 * Keyed, self-cleaning `setTimeout` for transient UI effects (flashes, toasts).
 *
 * Two problems this solves:
 *
 * 1. **Stale timers.** A newer toast must not be dismissed by the timer of an
 *    older one. Each key owns at most one pending timer, so scheduling the same
 *    key again replaces the previous one.
 * 2. **Updates after unmount.** Every pending timer is cancelled when the
 *    component unmounts, so a flash/toast cannot call `setState` on a component
 *    that is already gone.
 */
export function useTimeouts() {
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const clear = useCallback((key: string) => {
    const id = timers.current.get(key);
    if (id === undefined) return;
    clearTimeout(id);
    timers.current.delete(key);
  }, []);

  const schedule = useCallback(
    (key: string, callback: () => void, ms: number) => {
      clear(key);
      const id = setTimeout(() => {
        timers.current.delete(key);
        callback();
      }, ms);
      timers.current.set(key, id);
    },
    [clear],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => clearTimeout(id));
      pending.clear();
    };
  }, []);

  return { schedule, clear };
}
