import type { NextApiRequest, NextApiResponse } from 'next';
import { isSafeRef } from '../../../../server/git.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';
import { scanDelta } from '@/lib/scanDeltaState';
import { scanAtRef } from './scan.api';

/**
 * Delta between two commits, used by the timeline replay.
 *
 * A full scan of a large repository is a few megabytes of JSON; walking history
 * one commit at a time used to ship all of it on every step. This route returns
 * only the nodes that changed since `base`.
 *
 * The response is `{ full: true, scan }` (and the client replaces its copy) when
 * the base commit was never scanned by this process, or when `ref`/`base` point
 * at different repositories. Otherwise it is `{ full: false, nodes, removed }`
 * and the client merges the delta into the scan it already holds.
 */
export type ScanDiffResponse =
  | {
      full: true;
      ref: string;
      base: string;
      scan: Record<string, any>;
      projectPath: string;
    }
  | {
      full: false;
      ref: string;
      base: string;
      nodes: Record<string, any>;
      removed: string[];
    }
  | ApiError;

export default async function handler(req: NextApiRequest, res: NextApiResponse<ScanDiffResponse>) {
  const ref = queryString(req.query['ref'], '');
  const base = queryString(req.query['base'], '');
  if (!isSafeRef(ref) || !isSafeRef(base)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }

  const projectPath = process.cwd();
  try {
    const { scan, ref: effectiveRef } = await scanAtRef(projectPath, ref);
    const delta = scanDelta.delta(base, effectiveRef, scan);

    if (delta.full) {
      return res.status(200).json({ full: true, ref: effectiveRef, base, scan, projectPath });
    }

    res.status(200).json({
      full: false,
      ref: effectiveRef,
      base,
      nodes: delta.nodes,
      removed: delta.removed,
    });
  } catch (err) {
    const { status, body } = toApiError(err, 'scan-diff failed');
    res.status(status).json(body);
  }
}
