import type { NextApiRequest, NextApiResponse } from 'next';
import { listBranches } from '../../../../server/git.mjs';
import { ApiError, toApiError } from '@/lib/apiError';

export type BranchesResponse = { local: string[]; remote: string[] } | ApiError;

export default async function handler(_req: NextApiRequest, res: NextApiResponse<BranchesResponse>) {
  try {
    res.status(200).json(await listBranches(process.cwd()));
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to get branches');
    res.status(status).json(body);
  }
}
