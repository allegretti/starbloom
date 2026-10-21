import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { useDiffPlayback } from './useDiffPlayback';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';

describe('useDiffPlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays idle when inactive', () => {
    const { result } = renderHook(() =>
      useDiffPlayback({
        active: false,
        addedIds: ['added-1'],
        removedIds: ['removed-1'],
        collapsedIds: ['unchanged-1'],
      }),
    );

    expect(result.current.entered).toEqual([]);
    expect(result.current.exiting).toEqual([]);
    expect(result.current.gone).toEqual([]);
    expect(result.current.collapsing).toEqual([]);
    expect(result.current.collapsed).toEqual([]);
    expect(result.current.active).toBe(false);
  });

  it('animates collapsing and marks collapsed after transition time', () => {
    const { result } = renderHook(() =>
      useDiffPlayback({
        active: true,
        addedIds: [],
        removedIds: [],
        collapsedIds: ['unchanged-1', 'unchanged-2'],
      }),
    );

    // Immediately at start of playback, nodes enter collapsing state
    expect(result.current.collapsing).toEqual(['unchanged-1', 'unchanged-2']);
    expect(result.current.collapsed).toEqual([]);
    expect(result.current.active).toBe(true);

    // Fast-forward past transition duration
    act(() => {
      vi.advanceTimersByTime(DIFF_TRANSITION_S * 1000);
    });

    expect(result.current.collapsed).toEqual(['unchanged-1', 'unchanged-2']);
    expect(result.current.active).toBe(false);
  });

  it('coordinates added, removed and collapsed nodes during diff activation', () => {
    const { result } = renderHook(() =>
      useDiffPlayback({
        active: true,
        addedIds: ['added-1'],
        removedIds: ['removed-1'],
        collapsedIds: ['unchanged-1'],
      }),
    );

    expect(result.current.collapsing).toEqual(['unchanged-1']);
    expect(result.current.collapsed).toEqual([]);

    // Advance to finish collapse animation
    act(() => {
      vi.advanceTimersByTime(DIFF_TRANSITION_S * 1000);
    });

    expect(result.current.collapsed).toEqual(['unchanged-1']);

    // Advance past diff pre-roll and stagger for added and removed nodes
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current.entered).toContain('added-1');
    expect(result.current.gone).toContain('removed-1');
  });
});
