import type { NextApiRequest, NextApiResponse } from 'next';
import { runGit } from '../../../../server/git.mjs';
import { toApiError } from '@/lib/apiError';

export type TimelineCommit = {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  authorEmail: string;
  date: string;
  parents: string[];
  isHead: boolean;
};

export type TimelineDateRange = {
  earliest: string;
  latest: string;
};

export type TimelineApiResponse =
  | {
      commits: TimelineCommit[];
      dateRange: TimelineDateRange;
      total: number;
      hasMore: boolean;
    }
  | {
      error: string;
      code: string;
    };

export function buildTimelineCommit(
  sha: string,
  shortSha: string,
  message: string,
  authorName: string,
  authorEmail: string,
  date: string,
  parents: string[],
): TimelineCommit {
  return {
    sha,
    shortSha,
    message,
    authorName,
    authorEmail,
    date,
    parents,
    isHead: parents.length === 0,
  };
}

export function parseGitDate(dateStr: string): Date {
  const trimmed = dateStr.trim();
  const date = new Date(trimmed);
  if (!isNaN(date.getTime())) {
    return date;
  }
  // Fallback: try common git date format "Mon DD HH:MM:SS YYYY +TTTT"
  const gitDateMatch = trimmed.match(/^(\w{3})\s+(\d{1,2})\s+(\d{2}:\d{2}:\d{2})\s+(\d{4})\s+([+-]\d{4})$/);
  if (gitDateMatch) {
    const monthMap: Record<string, number> = {
      jan: 0,
      feb: 1,
      mar: 2,
      apr: 3,
      may: 4,
      jun: 5,
      jul: 6,
      aug: 7,
      sep: 8,
      oct: 9,
      nov: 10,
      dec: 11,
    };
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const day = parseInt(gitDateMatch![2], 10);
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const year = parseInt(gitDateMatch![4], 10);
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const hour = parseInt(gitDateMatch![3].split(':')[0], 10);
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const minute = parseInt(gitDateMatch![3].split(':')[1], 10);
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const second = parseInt(gitDateMatch![3].split(':')[2], 10);
    // @ts-ignore - regex groups are guaranteed to exist after the match check
    const month = monthMap[gitDateMatch![1].toLowerCase()];
    if (month !== undefined) {
      return new Date(Date.UTC(year, month, day, hour, minute, second));
    }
  }
  return new Date();
}

/**
 * Runs `git log --all --format=%H%n%s%n%b%n%an%n%ae%n%ai%n%P`
 * with optional filters and returns parsed commits.
 */
export async function getTimelineCommits(
  projectPath: string,
  ref: string,
  since: string | undefined,
  until: string | undefined,
  author: string | undefined,
  limit = 100,
  offset = 0,
): Promise<{
  commits: TimelineCommit[];
  dateRange: {
    earliest: string;
    latest: string;
  };
  total: number;
  hasMore: boolean;
}> {
  // Build git log command
  const gitCmd: string[] = ['log', '--all', '--format=%H%n%s%n%b%n%an%n%ae%n%ai%n%P'];

  // Add date filters if provided
  if (since) {
    gitCmd.push('--since', since);
  }
  if (until) {
    gitCmd.push('--until', until);
  }
  if (author) {
    gitCmd.push('--author', author);
  }

  // Add limit and offset for pagination
  gitCmd.push(`--max-count=${limit + offset}`);
  if (offset > 0) {
    gitCmd.push(`--skip=${offset}`);
  }

  // Execute git log
  const result = await runGit(projectPath, gitCmd, { timeout: 30000 });

  // Parse the output - each commit takes 8 lines
  const rawLines = result.split('\n');
  const commits: TimelineCommit[] = [];

  // Git log format: %H%n%s%n%b%n%an%n%ae%n%ai%n%P
  // Each commit takes 8 lines: sha, (message part 1), (body), author name, author email, date, parents
  for (let i = 0; i + 7 < rawLines.length; i += 8) {
    const sha = rawLines[i]!.trim();
    if (!sha) continue;

    const shortSha = sha.substring(0, 7);
    const message = rawLines[i + 1]?.trim() || '';
    const authorName = rawLines[i + 3]?.trim() || '';
    const authorEmail = rawLines[i + 4]?.trim() || '';
    const dateStr = rawLines[i + 5]?.trim() || '';
    const parentsLine = rawLines[i + 6]?.trim() || '';

    const parentsArray: string[] = parentsLine
      .split(' ')
      .filter((p: string) => p.length > 0)
      .map((p: string) => p.substring(0, 40));

    const date = new Date(dateStr);

    commits.push(
      buildTimelineCommit(sha, shortSha, message, authorName, authorEmail, date.toISOString(), parentsArray),
    );
  }

  // Calculate date range
  let earliest: Date | null = null;
  let latest: Date | null = null;

  for (const commit of commits) {
    const d = new Date(commit.date);
    if (!earliest || d < earliest) earliest = d;
    if (!latest || d > latest) latest = d;
  }

  return {
    commits,
    dateRange: {
      earliest: earliest ? earliest.toISOString() : new Date().toISOString(),
      latest: latest ? latest.toISOString() : new Date().toISOString(),
    },
    total: commits.length,
    hasMore: commits.length >= limit,
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<TimelineApiResponse>) {
  try {
    // Extract query parameters
    const ref = (req.query?.['ref'] as string) || 'HEAD';
    const since = req.query?.['since'] as string | undefined;
    const until = req.query?.['until'] as string | undefined;
    const author = req.query?.['author'] as string | undefined;
    const limit = parseInt((req.query?.['limit'] as string) || '100', 10);
    const offset = parseInt((req.query?.['offset'] as string) || '0', 10);

    if (!ref) {
      return res.status(400).json({ error: 'ref is required', code: 'MISSING_REF' });
    }

    const projectPath = process.cwd();

    // Get timeline commits - parameters may be undefined, function handles it
    const timeline = await getTimelineCommits(projectPath, ref, since, until, author, limit, offset);

    return res.status(200).json(timeline as TimelineApiResponse);
  } catch (err) {
    const { status, body } = toApiError(err, 'timeline failed');
    return res.status(status).json(body);
  }
}
