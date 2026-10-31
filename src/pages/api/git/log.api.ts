import type { NextApiRequest, NextApiResponse } from 'next';
import { isGitRepo, isSafeRef, runGit } from '../../../../server/git.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';

export type Commit = {
  hash: string;
  shortHash: string;
  author: string;
  date: string;
  message: string;
};

export type LogResponse = Commit[] | ApiError;

export default async function handler(req: NextApiRequest, res: NextApiResponse<LogResponse>) {
  const ref = queryString(req.query['ref'], 'HEAD');

  if (!isSafeRef(ref)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }

  try {
    if (!(await isGitRepo(process.cwd()))) {
      return res.status(200).json([]);
    }
    const log = await runGit(process.cwd(), ['log', ref, '--oneline', '--format=%H|%an|%ad|%s', '-50']);
    const entries = log
      .split('\n')
      .filter((line) => line.trim())
      .map((entry) => {
        const [hash = '', author = '', date = '', ...rest] = entry.split('|');
        return { hash, shortHash: hash.substring(0, 7), author, date, message: rest.join('|') };
      });
    res.status(200).json(entries);
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to get log');
    res.status(status).json(body);
  }
}
