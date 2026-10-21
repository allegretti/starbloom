import type { NextApiRequest, NextApiResponse } from 'next';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isSafeRef, runGit } from '../../../../server/git.mjs';
import { ApiError, isSafePath, queryString, toApiError } from '@/lib/apiError';

export type ShowResponse = { content: string } | ApiError;

export default async function handler(req: NextApiRequest, res: NextApiResponse<ShowResponse>) {
  const ref = queryString(req.query['ref'], 'HEAD');
  const path = queryString(req.query['path'], '');

  if (!isSafeRef(ref) || !isSafePath(path)) {
    return res.status(400).json({ error: 'invalid ref or path', code: 'INVALID_INPUT' });
  }

  try {
    if (ref === 'WORKTREE') {
      const projectPath = process.cwd();
      const fullPath = resolve(projectPath, path);
      if (!fullPath.startsWith(projectPath)) {
        return res.status(400).json({ error: 'invalid path', code: 'INVALID_INPUT' });
      }
      const content = readFileSync(fullPath, 'utf8');
      return res.status(200).json({ content });
    }
    const content = await runGit(process.cwd(), ['show', `${ref}:${path}`]);
    res.status(200).json({ content });
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to read file');
    res.status(status).json(body);
  }
}
