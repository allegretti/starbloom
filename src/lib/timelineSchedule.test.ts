import { describe, expect, it } from 'vitest';
import type { TimelineCommit } from '@/lib/timelineTypes';
import {
  buildTimelineSchedule,
  computeDefaultTimelineDuration,
  formatTimecode,
  getBucketIndexAtTime,
  getElapsedForCommitIndex,
  maskTimecodeInput,
  parseTimecode,
} from './timelineSchedule';

function makeCommit(idx: number, isoDate: string, authorName = 'Alice'): TimelineCommit {
  const hex = idx.toString(16).padStart(7, '0');
  return {
    sha: `${hex}${'0'.repeat(33)}`,
    shortSha: hex,
    authorName,
    authorEmail: `${authorName.toLowerCase()}@example.com`,
    date: isoDate,
    parents: idx > 0 ? [`${(idx - 1).toString(16).padStart(7, '0')}${'0'.repeat(33)}`] : [],
    message: `Commit ${idx}`,
  };
}

describe('timelineSchedule', () => {
  it('formats and parses positive/negative timecodes cleanly', () => {
    expect(formatTimecode(0)).toBe('0:00');
    expect(formatTimecode(300, { negative: true })).toBe('-5:00');
    expect(formatTimecode(0, { negative: true })).toBe('-0:00');
    expect(formatTimecode(3665)).toBe('1:01:05');

    expect(parseTimecode('5:00')).toBe(300);
    expect(parseTimecode('-5:00')).toBe(300);
    expect(parseTimecode('1:05:10', { max: 5000 })).toBe(3910);
    expect(parseTimecode('90s')).toBe(90);
    expect(parseTimecode('4m')).toBe(240);
    expect(parseTimecode('42')).toBe(42);
    expect(parseTimecode('abc')).toBeNull();
    expect(parseTimecode('1:99')).toBeNull();

    expect(maskTimecodeInput('5')).toBe('5');
    expect(maskTimecodeInput('50')).toBe('50');
    expect(maskTimecodeInput('500')).toBe('5:00');
    expect(maskTimecodeInput('1000')).toBe('10:00');
    expect(maskTimecodeInput('13000')).toBe('1:30:00');
    expect(maskTimecodeInput('123045')).toBe('12:30:45');
    expect(maskTimecodeInput('1:30:00abc')).toBe('1:30:00');
    expect(parseTimecode('1:30:00')).toBe(5400);
  });

  it('consolidates large commit histories into buckets matching target duration in even mode', () => {
    const commits = Array.from({ length: 1200 }, (_, i) =>
      makeCommit(i, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), i % 2 === 0 ? 'Alice' : 'Bob'),
    );

    const schedule = buildTimelineSchedule(commits, {
      durationSec: 300,
      pacing: 'even',
      idleSkip: true,
      idleSkipHours: 1,
      minBucketSec: 0.5,
    });

    expect(schedule.durationSec).toBe(300);
    expect(schedule.totalCommits).toBe(1200);
    expect(schedule.buckets.length).toBe(600);
    expect(schedule.buckets[0]!.startSec).toBe(0);
    expect(schedule.buckets[schedule.buckets.length - 1]!.endSec).toBeCloseTo(300, 3);
    expect(schedule.buckets[schedule.buckets.length - 1]!.commitIndex).toBe(1199);

    const sumCounts = schedule.buckets.reduce((acc, b) => acc + b.commitCount, 0);
    expect(sumCounts).toBe(1200);
  });

  it('preserves activity bursts/gaps in chronological mode and compresses gaps > threshold when idleSkip is enabled', () => {
    // Morning cluster (10:00, 10:05) -> 10h gap -> Evening cluster (20:05, 20:10)
    const commits = [
      makeCommit(0, '2026-06-01T10:00:00Z', 'Alice'),
      makeCommit(1, '2026-06-01T10:05:00Z', 'Alice'),
      makeCommit(2, '2026-06-01T20:05:00Z', 'Bob'),
      makeCommit(3, '2026-06-01T20:10:00Z', 'Bob'),
    ];

    const rawGapSchedule = buildTimelineSchedule(commits, {
      durationSec: 100,
      pacing: 'chronological',
      idleSkip: false,
      idleSkipHours: 1,
      minBucketSec: 0.2,
    });

    const skippedGapSchedule = buildTimelineSchedule(commits, {
      durationSec: 100,
      pacing: 'chronological',
      idleSkip: true,
      idleSkipHours: 1,
      minBucketSec: 0.2,
    });

    // Without idleSkip, the 10h gap dominates nearly 98% of the 100s timeline
    const rawMorningRatio = rawGapSchedule.buckets[1]!.endSec - rawGapSchedule.buckets[1]!.startSec;
    expect(rawMorningRatio).toBeGreaterThan(90);

    // With idleSkip (> 1h), the 10h gap is compressed so both clusters share meaningful screen time
    const skippedMorningSpan = skippedGapSchedule.buckets[0]!.endSec;
    const skippedGapSpan = skippedGapSchedule.buckets[1]!.endSec - skippedGapSchedule.buckets[1]!.startSec;
    expect(skippedGapSpan).toBeLessThan(rawMorningRatio);
    expect(skippedMorningSpan).toBeGreaterThan(20);
  });

  it('looks up bucket index by elapsed time and maps commit indices back to schedule time', () => {
    const commits = Array.from({ length: 10 }, (_, i) =>
      makeCommit(i, new Date(Date.UTC(2026, 0, 1 + i)).toISOString()),
    );
    const schedule = buildTimelineSchedule(commits, {
      durationSec: 100,
      pacing: 'even',
      idleSkip: true,
      idleSkipHours: 1,
    });

    expect(getBucketIndexAtTime(schedule, 0)).toBe(0);
    expect(getBucketIndexAtTime(schedule, 55)).toBe(5);
    expect(getBucketIndexAtTime(schedule, 150)).toBe(9);
    expect(getElapsedForCommitIndex(schedule, 4)).toBeCloseTo(40, 2);
  });

  it('scales default timeline duration sublinearly by commit count in 10s steps', () => {
    const counts = [1, 5, 10, 50, 100, 1000, 10000];
    const durations = counts.map((c) => computeDefaultTimelineDuration(c));

    for (const d of durations) {
      expect(d % 10).toBe(0);
      expect(d).toBeGreaterThanOrEqual(10);
      expect(d).toBeLessThanOrEqual(600);
    }

    expect(computeDefaultTimelineDuration(10)).toBe(20);
    expect(computeDefaultTimelineDuration(1000)).toBe(120);
    expect(computeDefaultTimelineDuration(10000)).toBe(330);

    for (let i = 1; i < durations.length; i++) {
      expect(durations[i]!).toBeGreaterThanOrEqual(durations[i - 1]!);
    }
  });

  it('preserves every distinct author and email in authorInfos across multi-commit buckets', () => {
    const commits = [
      makeCommit(0, '2026-06-01T10:00:00Z', 'Alice'),
      makeCommit(1, '2026-06-01T10:01:00Z', 'Bob'),
      makeCommit(2, '2026-06-01T10:02:00Z', 'Carol'),
      makeCommit(3, '2026-06-01T10:03:00Z', 'Alice'),
    ];

    const evenSchedule = buildTimelineSchedule(commits, {
      durationSec: 10,
      pacing: 'even',
      idleSkip: false,
      idleSkipHours: 1,
      minBucketSec: 10,
    });
    expect(evenSchedule.buckets).toHaveLength(1);
    expect(evenSchedule.buckets[0]!.authors).toEqual(['Alice', 'Bob', 'Carol']);
    expect(evenSchedule.buckets[0]!.authorInfos).toEqual([
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
      { name: 'Carol', email: 'carol@example.com' },
    ]);

    const chronoSchedule = buildTimelineSchedule(commits, {
      durationSec: 10,
      pacing: 'chronological',
      idleSkip: false,
      idleSkipHours: 1,
      minBucketSec: 10,
    });
    expect(chronoSchedule.buckets).toHaveLength(1);
    expect(chronoSchedule.buckets[0]!.authorInfos).toEqual([
      { name: 'Alice', email: 'alice@example.com' },
      { name: 'Bob', email: 'bob@example.com' },
      { name: 'Carol', email: 'carol@example.com' },
    ]);
  });
});
