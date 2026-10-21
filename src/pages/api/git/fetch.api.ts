import type { NextApiRequest, NextApiResponse } from 'next';
import { FETCH_MESSAGES, GitError, fetchRemoteOnce } from '../../../../server/git.mjs';
import { isJsonRequest, isSameOriginRequest } from '../../../../server/requestGuard.mjs';
import { queryString } from '@/lib/apiError';

export type FetchResponse =
  { ok: true; remote: string; durationMs: number } | { ok: false; code: string; message: string };

function fail(res: NextApiResponse<FetchResponse>, status: number, code: string) {
  const message = FETCH_MESSAGES[code] ?? 'fetch failed';
  return res.status(status).json({ ok: false, code, message });
}

/**
 * Fetches one remote using the user's existing git credentials.
 *
 * `ok` in the body is authoritative: an unreachable remote or a rejected
 * credential is not an HTTP error, so those still answer 200 with ok:false.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<FetchResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'METHOD');
  }

  if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
    return fail(res, 403, 'FORBIDDEN');
  }

  const remote = queryString(req.query['remote'], '');
  const prune = req.query['prune'] === '1';

  try {
    const result = await fetchRemoteOnce(process.cwd(), { remote: remote || undefined, prune });
    res.status(200).json({ ok: true, ...result });
  } catch (err) {
    const code = err instanceof GitError ? err.code : 'GIT';
    const status = code === 'BUSY' ? 409 : code === 'INVALID_REMOTE' ? 400 : code === 'NO_GIT' ? 503 : 200;
    fail(res, status, code);
  }
}
