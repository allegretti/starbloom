// Timeline contract shared by the DOM page and the canvas.
// The commit shape is owned by server/git.mjs (readTimeline), which both
// backends call, so the client re-exports it instead of redeclaring it.
export type { Timeline, TimelineCommit } from '../../server/git.mjs';
import type { TimelineCommit } from '../../server/git.mjs';
import type { TechConfig } from '@/config/techIcons';

export const AVATAR_UPCOMING_LOOKAHEAD = 10;

/** DOM → canvas: the commit the 3D tree should show. */
export interface TimelineCommitDetail {
  sha: string;
  authorName?: string;
  authorEmail?: string;
  /** All distinct authors represented in this timeline step/bucket. */
  authors?: Array<{ name: string; email?: string }>;
  /**
   * Commit that playback will show next. The canvas uses it to prefetch the
   * next scan while the current one is on screen, so stepping through history
   * is bounded by the playback cadence instead of the scan latency.
   */
  nextSha?: string;
  /** Distinct author names appearing within the next lookahead commits after `sha`. */
  upcomingAuthors?: string[];
  /** Minimum laser beam lifespan (seconds) so beams bridge until next commit - 1s. */
  minBeamDurationSec?: number;
  /**
   * Pre-window parent commit SHA used to seed a static pre-built baseline when
   * starting playback mid-history (avoiding the initial bloom animation).
   */
  baselineSha?: string | null;
  /** Resets the canvas diff baseline for a new filtered window. */
  resetHistory?: boolean;
  /** Clears the scene to an empty canvas (Frame 0 before the first commit). */
  emptyScene?: boolean;
  /** Renders `sha` statically pre-settled with zero diff halos/bloom/lasers. */
  staticSnapshot?: boolean;
}

/** Canvas → DOM: load state of the scan for `sha`. */
export interface TimelineScanDetail {
  sha: string;
  status: 'loading' | 'ready' | 'error';
  scan?: Record<string, TechConfig>;
}

export interface TimelineFilter {
  author?: string | null;
  excludedAuthors?: string[];
  query: string;
}

/** Client-side filter: the full history is already loaded. */
export function filterCommits(
  commits: TimelineCommit[],
  { author, excludedAuthors, query }: TimelineFilter,
): TimelineCommit[] {
  const q = query.trim().toLowerCase();
  const excludedSet = excludedAuthors && excludedAuthors.length > 0 ? new Set(excludedAuthors) : null;
  if (!author && !excludedSet && !q) return commits;
  return commits.filter(
    (c) =>
      (!author || c.authorName === author) &&
      (!excludedSet || !excludedSet.has(c.authorName)) &&
      (!q || c.message.toLowerCase().includes(q) || c.shortSha.startsWith(q) || c.authorName.toLowerCase().includes(q)),
  );
}

/** Authors by commit count, most active first. */
export function listAuthors(commits: TimelineCommit[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const c of commits) counts.set(c.authorName, (counts.get(c.authorName) ?? 0) + 1);
  const result: Array<{ name: string; count: number }> = [];
  counts.forEach((count, name) => {
    result.push({ name, count });
  });
  return result.sort((a, b) => b.count - a.count);
}
