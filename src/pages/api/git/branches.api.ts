import type { NextApiRequest, NextApiResponse } from 'next';
import { execSync } from 'node:child_process';

export type BranchesResponse = {
  local: string[];
  remote: string[];
};

export default function handler(req: NextApiRequest, res: NextApiResponse<BranchesResponse>) {
  try {
    const output = execSync('git -C ' + process.cwd() + ' branch -a', { encoding: 'utf8' });
    const lines = output.split('\n').filter((l: string) => l.trim());
    const local: string[] = [];
    const remote: string[] = [];
    for (const line of lines) {
      if (line.startsWith('* ')) {
        local.push(line.substring(2));
      } else if (line.startsWith('remotes/')) {
        remote.push(line.replace('remotes/', ''));
      }
    }
    res.status(200).json({ local, remote });
  } catch (err) {
    // @ts-ignore - error property not in BranchesResponse type
    res.status(500).json({ error: err instanceof Error ? err.message : 'failed to get branches' });
  }
}
