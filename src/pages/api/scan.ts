import type { NextApiRequest, NextApiResponse } from 'next';

type ScanResponse = Record<string, unknown> | { error: string };

/**
 * Dev-only endpoint that scans the current project (or ?path= in dev)
 * and returns Tree-compatible node data.
 * Will be replaced by the nodegarden CLI server in Fase 1.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<ScanResponse>) {
  try {
    const projectPath =
      typeof req.query['path'] === 'string' && process.env.NODE_ENV !== 'production'
        ? req.query['path']
        : process.cwd();

    const { scanProject } = await import('../../../scripts/scanProject.mjs');
    res.status(200).json(scanProject(projectPath));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
  }
}
