import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INSPECTOR_EXIT_MS, useInspectorPanel } from './useInspectorPanel';

describe('useInspectorPanel', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the item mounted during the exit animation, then clears it', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useInspectorPanel());

    act(() => {
      result.current.open({ type: 'script', name: 'dev' });
    });
    expect(result.current.item).not.toBeNull();
    expect(result.current.exiting).toBe(false);

    act(() => {
      result.current.close();
    });
    expect(result.current.exiting).toBe(true);
    expect(result.current.item).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(INSPECTOR_EXIT_MS);
    });
    expect(result.current.exiting).toBe(false);
    expect(result.current.item).toBeNull();
  });

  it('cancels a pending exit when a new item opens', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useInspectorPanel());

    act(() => {
      result.current.open({ type: 'script', name: 'dev' });
    });
    act(() => {
      result.current.close();
    });
    expect(result.current.exiting).toBe(true);

    act(() => {
      result.current.open({ type: 'script', name: 'build' });
    });
    expect(result.current.exiting).toBe(false);
    expect(result.current.item).toEqual({ type: 'script', name: 'build' });

    act(() => {
      vi.advanceTimersByTime(INSPECTOR_EXIT_MS);
    });
    expect(result.current.item).toEqual({ type: 'script', name: 'build' });
  });
});
