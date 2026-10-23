import type { NextApiRequest, NextApiResponse } from 'next';
import { isSafeRef, readTimeline, type Timeline } from '../../../../server/git.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';

export type TimelineResponse = Timeline | ApiError;

/** GET /api/git/timeline?ref=&limit= — first-parent history of `ref`, oldest first. */
export default async function handler(req: NextApiRequest, res: NextApiResponse<TimelineResponse>) {
  // The working tree has no history of its own; its timeline is HEAD's.
  const rawRef = queryString(req.query['ref'], 'HEAD');
  const ref = rawRef === 'WORKTREE' ? 'HEAD' : rawRef;
  const limit = Number(queryString(req.query['limit'], '200'));

  if (!isSafeRef(ref)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }

  try {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(await readTimeline(process.cwd(), { ref, limit }));
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to read timeline');
    res.status(status).json(body);
  }
}
