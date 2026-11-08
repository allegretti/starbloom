import type { NextApiRequest, NextApiResponse } from 'next';
import { runComplexityAnalysis } from '../../../../server/complexity/index.mjs';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { queryString } from '@/lib/apiError';

export type ComplexityApiResponse = ComplexityReport | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<ComplexityApiResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const fresh = queryString(req.query['fresh'], 'false') === 'true';
  const threshold = parseInt(queryString(req.query['threshold'], '15'), 10) || 15;

  try {
    const report = await runComplexityAnalysis({ projectPath: process.cwd(), threshold, fresh });
    return res.status(200).json(report);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Complexity analysis failed' });
  }
}
