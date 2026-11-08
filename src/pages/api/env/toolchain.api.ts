import type { NextApiRequest, NextApiResponse } from 'next';
import { detectToolchain } from '../../../../server/toolchain.mjs';
import type { ToolchainReport } from '../../../../server/toolchain.mjs';
import { queryString } from '@/lib/apiError';

export type ToolchainApiResponse = ToolchainReport | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<ToolchainApiResponse>) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const fresh = queryString(req.query['fresh'], 'false') === 'true';

  try {
    const report = await detectToolchain(process.cwd(), { fresh });
    return res.status(200).json(report);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Toolchain detection failed' });
  }
}
