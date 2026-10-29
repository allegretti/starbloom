import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimeouts } from './useTimeouts';

describe('useTimeouts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs a scheduled callback once the delay elapses', () => {
    const { result } = renderHook(() => useTimeouts());
    const callback = vi.fn();

    act(() => result.current.schedule('toast', callback, 1000));
    expect(callback).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1000));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('replaces a pending timer for the same key instead of stacking them', () => {
    const { result } = renderHook(() => useTimeouts());
    const first = vi.fn();
    const second = vi.fn();

    act(() => {
      result.current.schedule('toast', first, 1000);
      result.current.schedule('toast', second, 1000);
    });

    act(() => vi.advanceTimersByTime(1000));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('keeps timers of different keys independent', () => {
    const { result } = renderHook(() => useTimeouts());
    const flash = vi.fn();
    const toast = vi.fn();

    act(() => {
      result.current.schedule('flash', flash, 350);
      result.current.schedule('toast', toast, 3000);
    });

    act(() => vi.advanceTimersByTime(350));
    expect(flash).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(2650));
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('cancels pending timers on unmount', () => {
    const { result, unmount } = renderHook(() => useTimeouts());
    const callback = vi.fn();

    act(() => result.current.schedule('toast', callback, 1000));
    unmount();
    act(() => vi.advanceTimersByTime(5000));

    expect(callback).not.toHaveBeenCalled();
  });

  it('clears a pending timer on demand', () => {
    const { result } = renderHook(() => useTimeouts());
    const callback = vi.fn();

    act(() => result.current.schedule('toast', callback, 1000));
    act(() => result.current.clear('toast'));
    act(() => vi.advanceTimersByTime(5000));

    expect(callback).not.toHaveBeenCalled();
  });
});
