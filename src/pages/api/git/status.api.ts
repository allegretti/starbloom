import type { NextApiRequest, NextApiResponse } from 'next';
import { GitStatus, readStatus } from '../../../../server/git.mjs';
import { ApiError, toApiError } from '@/lib/apiError';

export type StatusResponse = GitStatus | ApiError;

/**
 * What the header needs to describe the checkout: the remote (if any) and how
 * far HEAD is from its upstream. Reads stay local: no network call.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<StatusResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method not allowed', code: 'METHOD' });
  }

  try {
    res.status(200).json(await readStatus(process.cwd()));
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to read repo status');
    res.status(status).json(body);
  }
}
