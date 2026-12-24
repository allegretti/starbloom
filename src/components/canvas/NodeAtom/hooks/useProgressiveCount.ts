import { useState, useEffect, useRef } from 'react';

/**
 * Returns a count that grows from `initial` toward `total` in batches of
 * `batchSize`, with `delayMs` between each batch. Used to reveal heavy
 * scene content progressively instead of all at once.
 *
 * Uses a setTimeout chain (not setInterval): each batch schedules the next
 * one, so timers pause naturally when the tab is hidden and are cleaned up
 * on unmount or when `total` changes. Incrementing `resetKey` restarts the
 * reveal from `initial`.
 */
export function useProgressiveCount(
  total: number,
  initial: number,
  batchSize: number,
  delayMs: number,
  resetKey = 0,
): number {
  const [count, setCount] = useState(() => Math.min(initial, total));
  const prevResetKeyRef = useRef(resetKey);
  const prevTotalRef = useRef(total);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      prevTotalRef.current = total;
      setCount(delayMs <= 0 ? total : Math.min(initial, total));
      return;
    }

    if (prevTotalRef.current === 0 && total > 0 && count === 0) {
      prevTotalRef.current = total;
      setCount(delayMs <= 0 ? total : Math.min(initial, total));
      return;
    }
    prevTotalRef.current = total;

    if (count >= total) return;

    if (delayMs <= 0) {
      setCount(total);
      return;
    }

    const timer = setTimeout(() => {
      setCount((current) => Math.min(current + batchSize, total));
    }, delayMs);

    return () => clearTimeout(timer);
  }, [count, total, initial, batchSize, delayMs, resetKey]);

  return Math.min(count, total);
}
