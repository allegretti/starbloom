import { useState, useEffect } from 'react';

/**
 * Returns a count that grows from `initial` toward `total` in batches of
 * `batchSize`, with `delayMs` between each batch. Used to reveal heavy
 * scene content progressively instead of all at once.
 *
 * Uses a setTimeout chain (not setInterval): each batch schedules the next
 * one, so timers pause naturally when the tab is hidden and are cleaned up
 * on unmount or when `total` changes.
 */
export function useProgressiveCount(total: number, initial: number, batchSize: number, delayMs: number): number {
  const [count, setCount] = useState(() => Math.min(initial, total));

  useEffect(() => {
    if (count >= total) return;

    if (delayMs <= 0) {
      setCount(total);
      return;
    }

    const timer = setTimeout(() => {
      setCount((current) => Math.min(current + batchSize, total));
    }, delayMs);

    return () => clearTimeout(timer);
  }, [count, total, batchSize, delayMs]);

  return count;
}
