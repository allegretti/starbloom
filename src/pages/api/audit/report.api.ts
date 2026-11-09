import type { NextApiRequest, NextApiResponse } from 'next';
import { runAudit } from '../../../../server/audit.mjs';
import type { AuditReport } from '@/lib/auditTypes';
import { queryString } from '@/lib/apiError';

export type AuditApiResponse = AuditReport | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<AuditApiResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const fresh = queryString(req.query['fresh'], 'false') === 'true';
  const engine = queryString(req.query['engine'], 'auto') as
    'auto' | 'npm' | 'yarn' | 'pnpm' | 'bun' | 'osv' | 'builtin';

  try {
    const report = await runAudit({ projectPath: process.cwd(), fresh, engine });
    return res.status(200).json(report);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Audit execution failed' });
  }
}
