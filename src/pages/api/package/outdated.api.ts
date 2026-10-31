import type { NextApiRequest, NextApiResponse } from 'next';
import { runOutdated } from '../../../../server/outdated.mjs';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import { queryString } from '@/lib/apiError';

export type OutdatedApiResponse = OutdatedReport | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<OutdatedApiResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const fresh = queryString(req.query['fresh'], 'false') === 'true';

  try {
    const report = await runOutdated({ projectPath: process.cwd(), fresh });
    return res.status(200).json(report);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Outdated check failed' });
  }
}

