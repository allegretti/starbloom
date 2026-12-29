import type { TimelineCommit } from '@/lib/timelineTypes';

export type TimelinePlaybackMode = 'time' | 'commits';
export type TimelineTimePacing = 'even' | 'chronological';
export type TimelineIdleSkipHours = 1 | 6 | 12 | 24 | 168;

export const DEFAULT_TIMELINE_DURATION_SEC = 120;
export const MIN_TIMELINE_DURATION_SEC = 5;
export const MAX_TIMELINE_DURATION_SEC = 86400;
export const DEFAULT_TIMELINE_BUCKET_MIN_SEC = 0.35;

/**
 * Scales default timeline duration sublinearly by commit count in 10s steps:
 * ~10 commits → 20s, ~100 commits → 40s, ~1,000 commits → 2:00, ~10,000 commits → 5:30.
 */
export function computeDefaultTimelineDuration(commitCount: number): number {
  if (!Number.isFinite(commitCount) || commitCount <= 0) return DEFAULT_TIMELINE_DURATION_SEC;
  const raw = 6.0 * Math.pow(commitCount, 0.435);
  const rounded = Math.round(raw / 10) * 10;
  return Math.max(10, Math.min(600, rounded));
}

export interface TimelineBucket {
  index: number;
  startSec: number;
  endSec: number;
  commit: TimelineCommit;
  commitIndex: number;
  commitCount: number;
  authors: string[];
  authorInfos: Array<{ name: string; email?: string }>;
}

export interface TimelineSchedule {
  durationSec: number;
  buckets: TimelineBucket[];
  totalCommits: number;
}

export interface BuildScheduleOptions {
  durationSec: number;
  pacing: TimelineTimePacing;
  idleSkip: boolean;
  idleSkipHours: TimelineIdleSkipHours;
  minBucketSec?: number;
}

export function clampTimelineDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_TIMELINE_DURATION_SEC;
  return Math.max(MIN_TIMELINE_DURATION_SEC, Math.min(MAX_TIMELINE_DURATION_SEC, Math.round(seconds)));
}

/**
 * Formats a duration or position in seconds as `M:SS` (or `H:MM:SS` when >= 1 hour).
 * When `negative` is true, prefixes `-` (e.g. `-5:00`, `-0:00`).
 */
export function formatTimecode(seconds: number, options?: { negative?: boolean }): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const body =
    hours > 0
      ? `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${mins}:${String(secs).padStart(2, '0')}`;
  return options?.negative ? `-${body}` : body;
}

/**
 * Applies a right-to-left `XX:XX` / `XX:XX:XX` timecode mask while typing:
 * - strips non-digit characters (up to 6 digits);
 * - `500` -> `5:00`, `1000` -> `10:00`, `13000` -> `1:30:00`, `123045` -> `12:30:45`.
 */
export function maskTimecodeInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 6);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) {
    return `${digits.slice(0, -2)}:${digits.slice(-2)}`;
  }
  return `${digits.slice(0, -4)}:${digits.slice(-4, -2)}:${digits.slice(-2)}`;
}

/**
 * Parses human time input (`5:00`, `-5:00`, `1:30:00`, `90s`, `5m`, `120`) into seconds.
 * Returns `null` if the string cannot be interpreted as a valid non-negative time.
 */
export function parseTimecode(raw: string, bounds?: { min?: number; max?: number }): number | null {
  const cleaned = raw.trim().replace(/^[+-]/, '').trim();
  if (!cleaned) return null;

  let parsedSec: number | null = null;

  if (/^\d+(\.\d+)?s$/i.test(cleaned)) {
    parsedSec = Number(cleaned.slice(0, -1));
  } else if (/^\d+(\.\d+)?m$/i.test(cleaned)) {
    parsedSec = Number(cleaned.slice(0, -1)) * 60;
  } else if (/^\d+(\.\d+)?h$/i.test(cleaned)) {
    parsedSec = Number(cleaned.slice(0, -1)) * 3600;
  } else if (/^\d+$/.test(cleaned)) {
    parsedSec = Number(cleaned);
  } else {
    const parts = cleaned.split(':');
    if (parts.length === 2 || parts.length === 3) {
      const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
      if (nums.every((n) => Number.isFinite(n))) {
        if (parts.length === 2 && nums[1]! < 60) {
          parsedSec = nums[0]! * 60 + nums[1]!;
        } else if (parts.length === 3 && nums[1]! < 60 && nums[2]! < 60) {
          parsedSec = nums[0]! * 3600 + nums[1]! * 60 + nums[2]!;
        }
      }
    }
  }

  if (parsedSec === null || !Number.isFinite(parsedSec)) return null;

  const min = bounds?.min ?? 0;
  const max = bounds?.max ?? MAX_TIMELINE_DURATION_SEC;
  return Math.max(min, Math.min(max, Math.round(parsedSec)));
}

function collectAuthorInfos(slice: TimelineCommit[]): Array<{ name: string; email?: string }> {
  const byName = new Map<string, string | undefined>();
  for (const c of slice) {
    const name = c.authorName?.trim();
    if (!name) continue;
    const email = c.authorEmail?.trim() || undefined;
    if (!byName.has(name)) {
      byName.set(name, email);
    } else if (!byName.get(name) && email) {
      byName.set(name, email);
    }
  }
  const out: Array<{ name: string; email?: string }> = [];
  byName.forEach((email, name) => {
    out.push(email ? { name, email } : { name });
  });
  return out;
}

function collectAuthors(slice: TimelineCommit[]): string[] {
  return collectAuthorInfos(slice).map((a) => a.name);
}

function buildEvenBuckets(commits: TimelineCommit[], durationSec: number, maxBuckets: number): TimelineBucket[] {
  const count = Math.min(commits.length, maxBuckets);
  const stepSec = durationSec / count;
  const buckets: TimelineBucket[] = [];

  for (let b = 0; b < count; b++) {
    const startIdx = Math.floor((b * commits.length) / count);
    const endIdx =
      b === count - 1 ? commits.length : Math.max(startIdx + 1, Math.floor(((b + 1) * commits.length) / count));
    const slice = commits.slice(startIdx, endIdx);
    const lastCommit = slice[slice.length - 1] ?? commits[startIdx]!;
    buckets.push({
      index: b,
      startSec: b * stepSec,
      endSec: (b + 1) * stepSec,
      commit: lastCommit,
      commitIndex: endIdx - 1,
      commitCount: slice.length,
      authors: collectAuthors(slice),
      authorInfos: collectAuthorInfos(slice),
    });
  }

  return buckets;
}

/**
 * Groups `commits` into time-aligned buckets covering `durationSec` so timeline
 * playback respects the requested total duration regardless of repo commit count.
 */
export function buildTimelineSchedule(commits: TimelineCommit[], options: BuildScheduleOptions): TimelineSchedule {
  const durationSec = clampTimelineDuration(options.durationSec);
  const minBucketSec = Math.max(0.05, options.minBucketSec ?? DEFAULT_TIMELINE_BUCKET_MIN_SEC);
  const maxBuckets = Math.max(1, Math.floor(durationSec / minBucketSec));

  if (commits.length === 0) {
    return { durationSec, buckets: [], totalCommits: 0 };
  }

  if (commits.length === 1) {
    return {
      durationSec,
      totalCommits: 1,
      buckets: [
        {
          index: 0,
          startSec: 0,
          endSec: durationSec,
          commit: commits[0]!,
          commitIndex: 0,
          commitCount: 1,
          authors: collectAuthors(commits),
          authorInfos: collectAuthorInfos(commits),
        },
      ],
    };
  }

  if (options.pacing === 'even') {
    return {
      durationSec,
      totalCommits: commits.length,
      buckets: buildEvenBuckets(commits, durationSec, maxBuckets),
    };
  }

  // Chronological (Gource-style): map real timestamps + optional idle gap compression
  const timestamps = commits.map((c) => Date.parse(c.date));
  if (timestamps.some((ts) => !Number.isFinite(ts))) {
    return {
      durationSec,
      totalCommits: commits.length,
      buckets: buildEvenBuckets(commits, durationSec, maxBuckets),
    };
  }

  const thresholdMs = Math.max(1, options.idleSkipHours) * 3600 * 1000;
  const compressedGapMs = Math.min(thresholdMs * 0.08, 10 * 60 * 1000);
  const cumulativeMs: number[] = [0];

  for (let i = 1; i < commits.length; i++) {
    const rawDelta = Math.max(0, timestamps[i]! - timestamps[i - 1]!);
    const stepMs = options.idleSkip && rawDelta > thresholdMs ? compressedGapMs : rawDelta;
    cumulativeMs.push(cumulativeMs[i - 1]! + stepMs);
  }

  const totalCompressedMs = cumulativeMs[cumulativeMs.length - 1] ?? 0;
  if (totalCompressedMs <= 0) {
    return {
      durationSec,
      totalCommits: commits.length,
      buckets: buildEvenBuckets(commits, durationSec, maxBuckets),
    };
  }

  // Keep room for the final bucket so it always stays visible until durationSec
  const usableSpanSec = Math.max(durationSec * 0.5, durationSec - minBucketSec);
  const commitTimes = cumulativeMs.map((ms) => (ms / totalCompressedMs) * usableSpanSec);

  const buckets: TimelineBucket[] = [];
  let groupStartIdx = 0;

  for (let i = 1; i <= commits.length; i++) {
    const isEnd = i === commits.length;
    const elapsedSinceGroup = isEnd ? Infinity : commitTimes[i]! - commitTimes[groupStartIdx]!;
    if (isEnd || elapsedSinceGroup >= minBucketSec) {
      const slice = commits.slice(groupStartIdx, i);
      const startSec = buckets.length === 0 ? 0 : commitTimes[groupStartIdx]!;
      const lastCommit = slice[slice.length - 1]!;
      buckets.push({
        index: buckets.length,
        startSec,
        endSec: durationSec,
        commit: lastCommit,
        commitIndex: i - 1,
        commitCount: slice.length,
        authors: collectAuthors(slice),
        authorInfos: collectAuthorInfos(slice),
      });
      groupStartIdx = i;
    }
  }

  for (let b = 0; b < buckets.length - 1; b++) {
    buckets[b]!.endSec = buckets[b + 1]!.startSec;
  }

  return {
    durationSec,
    totalCommits: commits.length,
    buckets,
  };
}

/** Returns the active bucket index for `elapsedSec` via binary search. */
export function getBucketIndexAtTime(schedule: TimelineSchedule, elapsedSec: number): number {
  const { buckets } = schedule;
  if (buckets.length <= 1) return 0;
  const t = Math.max(0, elapsedSec);

  let lo = 0;
  let hi = buckets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (buckets[mid]!.startSec <= t) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo;
}

/** Finds the bucket start time corresponding to a filtered commit index. */
export function getElapsedForCommitIndex(schedule: TimelineSchedule, commitIndex: number): number {
  const { buckets } = schedule;
  if (buckets.length === 0) return 0;
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i]!.commitIndex >= commitIndex) {
      return buckets[i]!.startSec;
    }
  }
  return buckets[buckets.length - 1]!.startSec;
}
