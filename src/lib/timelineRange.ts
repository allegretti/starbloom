import type { TimelineCommit } from '@/lib/timelineTypes';

export type TimelineRangePreset = 'all' | '24h' | '7d' | '30d' | 'custom';

export interface TimelineRangeState {
  preset: TimelineRangePreset;
  since: string | null;
  until: string | null;
  startSha: string | null;
  endSha: string | null;
}

export const EMPTY_TIMELINE_RANGE: TimelineRangeState = {
  preset: 'all',
  since: null,
  until: null,
  startSha: null,
  endSha: null,
};

export function hasActiveTimelineRange(range: TimelineRangeState): boolean {
  return Boolean(range.preset !== 'all' || range.since || range.until || range.startSha || range.endSha);
}

const PRESET_HOURS: Record<Exclude<TimelineRangePreset, 'all' | 'custom'>, number> = {
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
};

export function createPresetRange(preset: TimelineRangePreset, nowMs = Date.now()): TimelineRangeState {
  if (preset === 'all') return { ...EMPTY_TIMELINE_RANGE };
  if (preset === 'custom') {
    return {
      preset: 'custom',
      since: null,
      until: null,
      startSha: null,
      endSha: null,
    };
  }
  const hours = PRESET_HOURS[preset];
  const since = new Date(nowMs - hours * 3600 * 1000).toISOString();
  return {
    preset,
    since,
    until: null,
    startSha: null,
    endSha: null,
  };
}

function parseBoundMs(raw: string | null, endOfDay: boolean): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    candidate = `${trimmed}${endOfDay ? 'T23:59:59.999' : 'T00:00:00.000'}`;
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    candidate = `${trimmed}${endOfDay ? ':59.999' : ':00.000'}`;
  }
  const parsed = Date.parse(candidate);
  return Number.isFinite(parsed) ? parsed : null;
}

export function sliceCommitsByRange(commits: TimelineCommit[], range: TimelineRangeState): TimelineCommit[] {
  if (commits.length === 0) return commits;

  const sinceMs = parseBoundMs(range.since, false);
  const untilMs = parseBoundMs(range.until, true);

  let result = commits;
  if (sinceMs !== null || untilMs !== null) {
    result = commits.filter((c) => {
      const t = Date.parse(c.date);
      if (!Number.isFinite(t)) return true;
      if (sinceMs !== null && t < sinceMs) return false;
      if (untilMs !== null && t > untilMs) return false;
      return true;
    });
  }

  if (result.length === 0) return result;

  let startIdx = 0;
  let endIdx = result.length - 1;

  if (range.startSha) {
    const found = result.findIndex((c) => c.sha === range.startSha);
    if (found >= 0) startIdx = found;
  }
  if (range.endSha) {
    const found = result.findIndex((c) => c.sha === range.endSha);
    if (found >= 0) endIdx = found;
  }

  if (startIdx > endIdx) {
    const lo = Math.min(startIdx, endIdx);
    const hi = Math.max(startIdx, endIdx);
    return result.slice(lo, hi + 1);
  }

  if (startIdx === 0 && endIdx === result.length - 1) {
    return result;
  }

  return result.slice(startIdx, endIdx + 1);
}
