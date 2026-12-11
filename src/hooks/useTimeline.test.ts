import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  useTimeline,
  useTimelinePlayback,
  useTimelineTimePlayback,
  TIMELINE_SPEEDS,
  TIMELINE_STEP_MS,
} from './useTimeline';
import { buildTimelineSchedule } from '@/lib/timelineSchedule';
import type { TimelineCommit } from '@/lib/timelineTypes';

const mockCommits: TimelineCommit[] = [
  {
    sha: '1111111111111111111111111111111111111111',
    shortSha: '1111111',
    message: 'Initial commit',
    authorName: 'Alice',
    authorEmail: 'alice@example.com',
    date: '2026-01-01T12:00:00Z',
    parents: [],
  },
  {
    sha: '2222222222222222222222222222222222222222',
    shortSha: '2222222',
    message: 'Add features',
    authorName: 'Bob',
    authorEmail: 'bob@example.com',
    date: '2026-01-02T12:00:00Z',
    parents: ['1111111111111111111111111111111111111111'],
  },
  {
    sha: '3333333333333333333333333333333333333333',
    shortSha: '3333333',
    message: 'Fix bug',
    authorName: 'Alice',
    authorEmail: 'alice@example.com',
    date: '2026-01-03T12:00:00Z',
    parents: ['2222222222222222222222222222222222222222'],
  },
];

describe('useTimeline', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('fetches timeline commits from API and handles errors gracefully', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ commits: mockCommits, hasMore: false }),
    } as Response);

    const { result } = renderHook(() => useTimeline('main', 50));

    expect(result.current.loading).toBe(true);

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.commits).toEqual(mockCommits);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('sets error state when API fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Git crash' }),
    } as Response);

    const { result } = renderHook(() => useTimeline('main', 50));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.commits).toEqual([]);
    expect(result.current.error).toBe('Git crash');
  });
});

describe('useTimelinePlayback', () => {
  it('supports high-speed playback options including 50x and 100x', () => {
    expect(TIMELINE_SPEEDS).toContain(50);
    expect(TIMELINE_SPEEDS).toContain(100);
  });
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('manages index bounds and steps correctly', () => {
    const { result } = renderHook(() => useTimelinePlayback(3, 0));

    expect(result.current.index).toBe(0);

    act(() => {
      result.current.step(1);
    });
    expect(result.current.index).toBe(1);

    act(() => {
      result.current.step(5); // clamps to 2
    });
    expect(result.current.index).toBe(2);

    act(() => {
      result.current.step(-10); // clamps to 0
    });
    expect(result.current.index).toBe(0);
  });

  it('advances on timer when playing and readyIndex matches', () => {
    const { result, rerender } = renderHook(({ count, readyIndex }) => useTimelinePlayback(count, readyIndex), {
      initialProps: { count: 3, readyIndex: 0 as number | null },
    });

    act(() => {
      result.current.togglePlay();
    });
    expect(result.current.isPlaying).toBe(true);

    // Fast-forward timer past step ms
    act(() => {
      vi.advanceTimersByTime(TIMELINE_STEP_MS);
    });
    expect(result.current.index).toBe(1);

    // If readyIndex does not match, it holds the frame
    rerender({ count: 3, readyIndex: 0 }); // still 0, not ready for 1
    act(() => {
      vi.advanceTimersByTime(TIMELINE_STEP_MS);
    });
    expect(result.current.index).toBe(1); // did not advance

    // Ready index catches up to 1
    rerender({ count: 3, readyIndex: 1 });
    act(() => {
      vi.advanceTimersByTime(TIMELINE_STEP_MS);
    });
    expect(result.current.index).toBe(2);

    // Auto-stops at end
    expect(result.current.isPlaying).toBe(false);
  });

  it('preserves isPlaying during initial loading and auto-plays when commits arrive', () => {
    const { result, rerender } = renderHook(({ count, readyIndex }) => useTimelinePlayback(count, readyIndex, true), {
      initialProps: { count: 0, readyIndex: null as number | null },
    });

    // Still true while loading (count == 0)
    expect(result.current.isPlaying).toBe(true);

    // Commits arrive (count == 3) and canvas becomes ready (readyIndex == 0)
    rerender({ count: 3, readyIndex: 0 });
    expect(result.current.isPlaying).toBe(true);

    // Advances automatically after step ms
    act(() => {
      vi.advanceTimersByTime(TIMELINE_STEP_MS);
    });
    expect(result.current.index).toBe(1);
  });
});

describe('useTimelineTimePlayback', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('advances elapsed time, waits for readySha at bucket boundaries, and rescales on duration change', () => {
    const schedule10 = buildTimelineSchedule(mockCommits, {
      durationSec: 10,
      pacing: 'even',
      idleSkip: false,
      idleSkipHours: 1,
    });

    const { result, rerender } = renderHook(
      ({ schedule, readySha }) => useTimelineTimePlayback(schedule, readySha, true),
      {
        initialProps: { schedule: schedule10, readySha: mockCommits[0]!.sha as string | null },
      },
    );

    expect(result.current.bucketIndex).toBe(0);

    // Advance 4 seconds: should cross into bucket 1 (starts at 3.33s) since readySha matched bucket 0
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current.bucketIndex).toBe(1);
    expect(result.current.elapsedSec).toBeGreaterThanOrEqual(3.9);

    // readySha is still commit 0 (lags behind bucket 1), so advancing 4 more seconds holds before bucket 2 (6.67s)
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(result.current.bucketIndex).toBe(1);

    // Commit 1 becomes ready: playback continues through bucket 1 and finishes at 10s
    rerender({ schedule: schedule10, readySha: mockCommits[1]!.sha });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.elapsedSec).toBe(10);
    expect(result.current.isPlaying).toBe(false);

    // Changing duration proportionally rescales elapsed position
    const schedule20 = buildTimelineSchedule(mockCommits, {
      durationSec: 20,
      pacing: 'even',
      idleSkip: false,
      idleSkipHours: 1,
    });
    rerender({ schedule: schedule20, readySha: mockCommits[2]!.sha });
    expect(result.current.elapsedSec).toBe(20);

    // togglePlay from the end rewinds to 0 and resumes
    act(() => {
      result.current.togglePlay();
    });
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.elapsedSec).toBe(0);
  });
});
