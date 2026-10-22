import type { NextApiRequest, NextApiResponse } from 'next';
import { getPackageInfo, isSafePackageName } from '../../../../server/packageInfo.mjs';
import { queryString } from '@/lib/apiError';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const name = queryString(req.query['name'], '');
  if (!name || !isSafePackageName(name)) {
    return res.status(400).json({ error: 'Invalid or missing package name' });
  }

  try {
    const info = getPackageInfo(process.cwd(), name);
    res.status(200).json(info);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get package info' });
  }
}
