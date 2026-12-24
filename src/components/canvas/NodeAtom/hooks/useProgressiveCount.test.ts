import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { useProgressiveCount } from './useProgressiveCount';

describe('useProgressiveCount', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts at Math.min(initial, total) and advances progressively in batches', () => {
    const { result } = renderHook(() => useProgressiveCount(50, 10, 15, 80));

    expect(result.current).toBe(10);

    // Fast-forward 80ms
    act(() => {
      vi.advanceTimersByTime(80);
    });
    expect(result.current).toBe(25);

    // Fast-forward another 80ms
    act(() => {
      vi.advanceTimersByTime(80);
    });
    expect(result.current).toBe(40);

    // Fast-forward another 80ms
    act(() => {
      vi.advanceTimersByTime(80);
    });
    expect(result.current).toBe(50);
  });

  it('immediately reveals all nodes when delayMs is 0 or negative', () => {
    const { result } = renderHook(() => useProgressiveCount(100, 10, 20, 0));

    expect(result.current).toBe(100);
  });

  it('restarts from initial count when resetKey increments', () => {
    const { result, rerender } = renderHook(({ resetKey }) => useProgressiveCount(30, 5, 10, 100, resetKey), {
      initialProps: { resetKey: 0 },
    });

    expect(result.current).toBe(5);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(15);

    rerender({ resetKey: 1 });
    expect(result.current).toBe(5);

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe(15);
  });
});
