import type { NextApiRequest, NextApiResponse } from 'next';
import { execSync } from 'node:child_process';

export type Commit = {
  hash: string;
  shortHash: string;
  author: string;
  date: string;
  message: string;
};

export default function handler(req: NextApiRequest, res: NextApiResponse<Commit[]>) {
  try {
    const { ref = 'HEAD' } = req.query;
    const log = execSync(`git -C ${process.cwd()} log ${ref} --oneline --format='%H|%an|%ad|%s' -50`, {
      encoding: 'utf8',
    });
    const entries = log
      .split('\n')
      .filter((l: string) => l.trim())
      .map((entry: string) => {
        const parts = entry.split('|');
        return {
          hash: parts[0] || '',
          shortHash: (parts[0] || '').substring(0, 7),
          author: parts[1] || '',
          date: parts[2] || '',
          message: parts.slice(3).join('|') || '',
        };
      });
    res.status(200).json(entries);
  } catch (err) {
    // @ts-ignore - error response type doesn't match Commit[] but is intentional
    res.status(500).json({ error: err instanceof Error ? err.message : 'failed to get log' });
  }
}
