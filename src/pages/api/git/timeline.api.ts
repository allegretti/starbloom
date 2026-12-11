import type { NextApiRequest, NextApiResponse } from 'next';
import { isSafeRef, isSafeTimelineDate, readTimeline, type Timeline } from '../../../../server/git.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';

export type TimelineResponse = Timeline | ApiError;

/** GET /api/git/timeline?ref=&limit=&since=&until= — first-parent history of `ref`, oldest first. */
export default async function handler(req: NextApiRequest, res: NextApiResponse<TimelineResponse>) {
  // The working tree has no history of its own; its timeline is HEAD's.
  const rawRef = queryString(req.query['ref'], 'HEAD');
  const ref = rawRef === 'WORKTREE' ? 'HEAD' : rawRef;
  const rawLimit = Number(queryString(req.query['limit'], '0'));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 0;
  const since = queryString(req.query['since'], '').trim() || undefined;
  const until = queryString(req.query['until'], '').trim() || undefined;

  if (!isSafeRef(ref)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }
  if ((since && !isSafeTimelineDate(since)) || (until && !isSafeTimelineDate(until))) {
    return res.status(400).json({ error: 'invalid date range', code: 'INVALID_INPUT' });
  }

  try {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(await readTimeline(process.cwd(), { ref, limit, since, until }));
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to read timeline');
    res.status(status).json(body);
  }
}
