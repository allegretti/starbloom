import type { NextApiRequest, NextApiResponse } from 'next';
import { isGitRepo, isSafeRef } from '../../../../server/git.mjs';
import { getScanDiagnostics, scanProject } from '../../../../scripts/scanProject.mjs';
import type { ScanDiagnostics } from '../../../../scripts/scanProject.mjs';
import { resolveProjectTitle } from '../../../../server/projectTitle.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';
import { scanDelta } from '@/lib/scanDeltaState';

export type ScanResponse =
  | {
      scan: Record<string, unknown>;
      ref: string;
      projectPath: string;
      projectTitle: string;
      diagnostics: ScanDiagnostics | null;
    }
  | ApiError;

/**
 * Shared scanner entry point for `/api/git/scan` and `/api/git/scan-diff`.
 * Delegates directly to `scripts/scanProject.mjs` so dev mode and the published
 * CLI Express server always produce identical node trees.
 */
export async function scanAtRef(
  projectPath: string,
  ref: string,
): Promise<{
  scan: Record<string, unknown>;
  ref: string;
  diagnostics: ScanDiagnostics | null;
}> {
  const isWorktree = ref === 'WORKTREE';
  const hasGit = !isWorktree && (await isGitRepo(projectPath));
  const effectiveRef = isWorktree || !hasGit ? 'WORKTREE' : ref;
  const scan = await scanProject(projectPath, effectiveRef);
  return { scan, ref: effectiveRef, diagnostics: getScanDiagnostics(scan) };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<ScanResponse>) {
  const ref = queryString(req.query['ref'], 'HEAD');
  if (!isSafeRef(ref)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }

  const projectPath = process.cwd();
  try {
    const { scan, ref: effectiveRef, diagnostics } = await scanAtRef(projectPath, ref);
    scanDelta.remember(effectiveRef, scan);
    return res.status(200).json({
      scan,
      ref: effectiveRef,
      projectPath,
      projectTitle: resolveProjectTitle(projectPath),
      diagnostics,
    });
  } catch (err) {
    const { status, body } = toApiError(err, 'scan failed');
    res.status(status).json(body);
  }
}
