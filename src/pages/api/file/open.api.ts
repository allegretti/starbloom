import type { NextApiRequest, NextApiResponse } from 'next';
import { resolve, sep } from 'node:path';
import { existsSync, realpathSync } from 'node:fs';
import { execFile } from 'node:child_process';
import open from 'open';
import { isSafePath } from '../../../../server/git.mjs';
import { isJsonRequest, isSameOriginRequest } from '../../../../server/requestGuard.mjs';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const path = typeof req.body?.path === 'string' ? req.body.path : '';
  if (!path || !isSafePath(path)) {
    return res.status(400).json({ error: 'Invalid or missing file path' });
  }

  const projectPath = process.cwd();
  const fullPath = resolve(projectPath, path);
  if (fullPath !== projectPath && !fullPath.startsWith(projectPath + sep)) {
    return res.status(400).json({ error: 'Path outside project' });
  }

  if (!existsSync(fullPath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  let realProjectPath: string;
  let realFullPath: string;
  try {
    realProjectPath = realpathSync(projectPath);
    realFullPath = realpathSync(fullPath);
  } catch {
    return res.status(404).json({ error: 'File not found' });
  }
  if (realFullPath !== realProjectPath && !realFullPath.startsWith(realProjectPath + sep)) {
    return res.status(400).json({ error: 'Path outside project' });
  }

  try {
    // Attempt opening in VS Code or Cursor first; fallback to system default editor via open()
    execFile('code', [realFullPath], async (err) => {
      if (err) {
        try {
          await open(realFullPath);
        } catch {
          // ignore
        }
      }
    });
    return res.status(200).json({ ok: true, path, fullPath: realFullPath });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to open file' });
  }
}
