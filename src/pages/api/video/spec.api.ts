import type { NextApiRequest, NextApiResponse } from 'next';
import { getRenderSpec, registerRenderSpec, type VideoRenderSpec } from '../../../../server/videoSpec.mjs';
import { isJsonRequest, isSameOriginRequest } from '../../../../server/requestGuard.mjs';
import { queryString } from '@/lib/apiError';

export type SpecApiResponse = { specId: string; spec: VideoRenderSpec } | { error: string };

export default function handler(req: NextApiRequest, res: NextApiResponse<SpecApiResponse>) {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    const id = queryString(req.query['id'], '');
    if (!id) {
      return res.status(400).json({ error: 'Missing spec id' });
    }
    const spec = getRenderSpec(id);
    if (!spec) {
      return res.status(404).json({ error: 'Render spec not found' });
    }
    return res.status(200).json({ specId: id, spec });
  }

  if (req.method === 'POST') {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!isJsonRequest(req.headers)) {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const registered = registerRenderSpec(body);
      return res.status(200).json(registered);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid render spec' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
