import type { NextApiRequest, NextApiResponse } from 'next';
import { execSync } from 'node:child_process';

export type ShowResponse = {
  content: string;
};

export default function handler(req: NextApiRequest, res: NextApiResponse<ShowResponse>) {
  try {
    const { path = '', ref = 'HEAD' } = req.query;
    const content = execSync(`git -C ${process.cwd()} show ${ref}:${path}`, { encoding: 'utf8' });
    res.status(200).json({ content });
  } catch (err) {
    // @ts-ignore - error response type doesn't match ShowResponse but is intentional
    res.status(500).json({ error: err instanceof Error ? err.message : 'failed to read file' });
  }
}
