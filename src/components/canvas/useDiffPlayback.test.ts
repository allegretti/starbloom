import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { useDiffPlayback } from './useDiffPlayback';
import { resetVideoDiffPlayback, setVirtualClockMode, stepVideoDiffPlayback } from './physicsControl';
import { DIFF_MAX_PLAYBACK_MS, DIFF_PRE_ROLL_MS, DIFF_TRANSITION_S } from '@/lib/diffTiming';

describe('useDiffPlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    setVirtualClockMode(false);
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

  it('honors custom staggerMs and transitionSeconds from settings', () => {
    const { result } = renderHook(() =>
      useDiffPlayback({
        active: true,
        addedIds: ['a1', 'a2'],
        removedIds: ['r1'],
        staggerMs: 0,
        transitionSeconds: 0.2,
      }),
    );

    // Pre-roll is 600ms; with staggerMs = 0, both added nodes enter right at 600ms
    act(() => {
      vi.advanceTimersByTime(610);
    });
    expect(result.current.entered).toEqual(['a1', 'a2']);
    expect(result.current.gone).toEqual([]);

    // 200ms later, removed node finishes custom 0.2s exit transition
    act(() => {
      vi.advanceTimersByTime(210);
    });
    expect(result.current.gone).toEqual(['r1']);
  });

  it('compresses a huge diff into the playback budget instead of one render per node', () => {
    const addedIds = Array.from({ length: 500 }, (_, i) => `a${i}`);
    const { result } = renderHook(() => useDiffPlayback({ active: true, addedIds, removedIds: [] }));

    // One node per step would need 500 * 90ms = 45s; the schedule must fit in
    // the diff budget so the timeline can move on.
    act(() => {
      vi.advanceTimersByTime(DIFF_PRE_ROLL_MS + DIFF_MAX_PLAYBACK_MS + 100);
    });

    expect(result.current.entered).toHaveLength(500);
    expect(result.current.active).toBe(false);
  });

  it('ignores wall-clock timers and advances deterministically in virtual clock mode', () => {
    setVirtualClockMode(true);
    const { result } = renderHook(() =>
      useDiffPlayback({
        active: true,
        addedIds: ['a1', 'a2'],
        removedIds: ['r1'],
        collapsedIds: ['c1'],
        staggerMs: 100,
        preRollMs: 600,
        transitionSeconds: 0.4,
      }),
    );

    // Wall-clock timers must not advance playback in virtual clock mode
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(result.current.entered).toEqual([]);
    expect(result.current.exiting).toEqual([]);
    expect(result.current.gone).toEqual([]);
    expect(result.current.collapsed).toEqual([]);
    expect(result.current.collapsing).toEqual(['c1']);

    // Collapse finishes at 400ms
    act(() => {
      stepVideoDiffPlayback(0.41);
    });
    expect(result.current.collapsed).toEqual(['c1']);
    expect(result.current.entered).toEqual([]);

    // First batch enters and removed begins exiting at 600ms
    act(() => {
      stepVideoDiffPlayback(0.2);
    });
    expect(result.current.entered).toEqual(['a1']);
    expect(result.current.exiting).toEqual(['r1']);
    expect(result.current.gone).toEqual([]);

    // Second batch enters at 700ms
    act(() => {
      stepVideoDiffPlayback(0.1);
    });
    expect(result.current.entered).toEqual(['a1', 'a2']);

    // Removed node finishes exiting at 600ms + 400ms = 1000ms
    act(() => {
      stepVideoDiffPlayback(0.3);
    });
    expect(result.current.gone).toEqual(['r1']);

    // Reset restarts playback cleanly from t = 0
    act(() => {
      resetVideoDiffPlayback();
    });
    expect(result.current.entered).toEqual([]);
    expect(result.current.exiting).toEqual([]);
    expect(result.current.gone).toEqual([]);
    expect(result.current.collapsed).toEqual([]);
    expect(result.current.collapsing).toEqual(['c1']);
  });
});
