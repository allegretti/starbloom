import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimelineCommit } from '@/lib/timelineTypes';
import {
  getBucketIndexAtTime,
  getElapsedForCommitIndex,
  type TimelineBucket,
  type TimelineSchedule,
} from '@/lib/timelineSchedule';

/** Base step duration at 1×; playback speed divides it. */
export const TIMELINE_STEP_MS = 800;
export const TIMELINE_SPEEDS = [0.5, 1, 2, 5, 10, 50, 100] as const;
export type TimelineSpeed = (typeof TIMELINE_SPEEDS)[number];

export interface UseTimelineOptions {
  limit?: number;
  since?: string | null;
  until?: string | null;
}

/**
 * Loads the commit history of `ref` (oldest first, including merged branches)
 * from `/api/git/timeline`. Defaults to full repository history (`limit = 0`,
 * bounded on the server at `TIMELINE_MAX_LIMIT`). A new ref aborts the
 * previous request.
 */
export function useTimeline(ref: string, options: number | UseTimelineOptions = 0) {
  const limit = typeof options === 'number' ? options : (options.limit ?? 0);
  const since = typeof options === 'object' ? (options.since ?? null) : null;
  const until = typeof options === 'object' ? (options.until ?? null) : null;

  const [commits, setCommits] = useState<TimelineCommit[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isGit, setIsGit] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ ref });
    if (limit > 0) params.set('limit', String(limit));
    if (since) params.set('since', since);
    if (until) params.set('until', until);

    fetch(`/api/git/timeline?${params.toString()}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
        setIsGit(body?.isGit !== false);
        setCommits(body.commits ?? []);
        setHasMore(Boolean(body.hasMore));
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'failed to load timeline');
        setCommits([]);
        setHasMore(false);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [ref, limit, since, until, revision]);

  const refetch = useCallback(() => setRevision((r) => r + 1), []);

  return { commits, hasMore, isGit, loading, error, refetch };
}

/**
 * Cursor + playback over `count` commits.
 *
 * Playback only advances once the canvas reports the current commit as
 * rendered (`readyIndex === index`), so a slow scan holds the frame instead of
 * being skipped. It stops by itself on the last commit.
 */
export function useTimelinePlayback(count: number, readyIndex: number | null, initialPlaying = false) {
  const [index, setIndexState] = useState(0);
  const [isPlaying, setIsPlaying] = useState(initialPlaying);
  const [speed, setSpeed] = useState<TimelineSpeed>(1);

  const clamp = useCallback((i: number) => Math.min(Math.max(i, 0), Math.max(count - 1, 0)), [count]);
  const setIndex = useCallback((i: number) => setIndexState(clamp(i)), [clamp]);
  const step = useCallback((delta: number) => setIndexState((i) => clamp(i + delta)), [clamp]);

  // Keep the cursor valid when the list shrinks (filters, another branch).
  useEffect(() => {
    setIndexState((i) => clamp(i));
  }, [clamp]);

  const togglePlay = useCallback(() => {
    // Replaying from the end restarts from the first commit.
    if (!isPlaying && index >= count - 1) setIndexState(0);
    setIsPlaying(!isPlaying);
  }, [isPlaying, index, count]);

  useEffect(() => {
    if (!isPlaying) return;
    if (count <= 1) return;
    if (index >= count - 1) {
      setIsPlaying(false);
      return;
    }
    if (readyIndex !== index) return;
    const timer = setTimeout(() => setIndexState((i) => clamp(i + 1)), TIMELINE_STEP_MS / speed);
    return () => clearTimeout(timer);
  }, [isPlaying, index, readyIndex, count, speed, clamp]);

  return { index, setIndex, step, isPlaying, setIsPlaying, togglePlay, speed, setSpeed };
}

export interface UseTimelineTimePlaybackResult {
  elapsedSec: number;
  setElapsedSec: (sec: number) => void;
  bucketIndex: number;
  activeBucket: TimelineBucket | null;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  stepBucket: (delta: number) => void;
  seekToCommitIndex: (commitIndex: number) => void;
  speed: TimelineSpeed;
  setSpeed: (speed: TimelineSpeed) => void;
}

/**
 * Drives continuous time-based timeline playback over a precomputed `TimelineSchedule`.
 * Waits at bucket boundaries if the 3D canvas has not finished rendering the active bucket yet.
 */
export function useTimelineTimePlayback(
  schedule: TimelineSchedule,
  readySha: string | null,
  initialPlaying = false,
): UseTimelineTimePlaybackResult {
  const [elapsedSec, setElapsedSecState] = useState(0);
  const [isPlaying, setIsPlaying] = useState(initialPlaying);
  const [speed, setSpeed] = useState<TimelineSpeed>(1);

  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  const readyShaRef = useRef(readySha);
  readyShaRef.current = readySha;
  const elapsedRef = useRef(elapsedSec);
  elapsedRef.current = elapsedSec;
  const prevDurationRef = useRef(schedule.durationSec);

  // Proportionally rescale elapsed position when total configured duration changes
  useEffect(() => {
    const prevDuration = prevDurationRef.current;
    if (schedule.durationSec !== prevDuration) {
      prevDurationRef.current = schedule.durationSec;
      setElapsedSecState((prev) => {
        const ratio = prevDuration > 0 ? prev / prevDuration : 0;
        const scaled = ratio * schedule.durationSec;
        return Math.max(0, Math.min(schedule.durationSec, Number.isFinite(scaled) ? scaled : 0));
      });
    }
  }, [schedule.durationSec]);

  // Clamp or reset if schedule becomes empty
  useEffect(() => {
    if (schedule.buckets.length === 0) {
      setElapsedSecState(0);
    }
  }, [schedule.buckets.length]);

  // Pause automatically once playback reaches the end of the timeline duration
  useEffect(() => {
    if (isPlaying && schedule.buckets.length > 0 && elapsedSec >= schedule.durationSec) {
      setIsPlaying(false);
    }
  }, [isPlaying, elapsedSec, schedule.durationSec, schedule.buckets.length]);

  useEffect(() => {
    if (!isPlaying || schedule.buckets.length === 0) return;

    const tickMs = 50;
    const timer = setInterval(() => {
      const currentSchedule = scheduleRef.current;
      if (currentSchedule.buckets.length === 0) return;

      setElapsedSecState((prev) => {
        const curIdx = getBucketIndexAtTime(currentSchedule, prev);
        const curBucket = currentSchedule.buckets[curIdx];
        const stepSec = (tickMs / 1000) * speed;
        const next = Math.min(currentSchedule.durationSec, prev + stepSec);
        const nextIdx = getBucketIndexAtTime(currentSchedule, next);

        if (nextIdx > curIdx && curBucket && readyShaRef.current !== curBucket.commit.sha) {
          return prev;
        }
        return next;
      });
    }, tickMs);

    return () => clearInterval(timer);
  }, [isPlaying, speed, schedule.buckets.length]);

  const setElapsedSec = useCallback((sec: number) => {
    const maxSec = scheduleRef.current.durationSec;
    const clamped = Number.isFinite(sec) ? Math.max(0, Math.min(maxSec, sec)) : 0;
    elapsedRef.current = clamped;
    setElapsedSecState(clamped);
  }, []);

  const togglePlay = useCallback(() => {
    if (!isPlaying && elapsedRef.current >= scheduleRef.current.durationSec - 0.05) {
      elapsedRef.current = 0;
      setElapsedSecState(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying]);

  const stepBucket = useCallback((delta: number) => {
    const currentSchedule = scheduleRef.current;
    if (currentSchedule.buckets.length === 0) return;
    const curIdx = getBucketIndexAtTime(currentSchedule, elapsedRef.current);
    const targetIdx = Math.max(0, Math.min(currentSchedule.buckets.length - 1, curIdx + delta));
    const target = currentSchedule.buckets[targetIdx];
    if (target) {
      elapsedRef.current = target.startSec;
      setElapsedSecState(target.startSec);
    }
  }, []);

  const seekToCommitIndex = useCallback((commitIndex: number) => {
    const targetSec = getElapsedForCommitIndex(scheduleRef.current, commitIndex);
    elapsedRef.current = targetSec;
    setElapsedSecState(targetSec);
  }, []);

  const bucketIndex = getBucketIndexAtTime(schedule, elapsedSec);
  const activeBucket = schedule.buckets[bucketIndex] ?? null;

  return {
    elapsedSec,
    setElapsedSec,
    bucketIndex,
    activeBucket,
    isPlaying,
    setIsPlaying,
    togglePlay,
    stepBucket,
    seekToCommitIndex,
    speed,
    setSpeed,
  };
}

export default useTimeline;
