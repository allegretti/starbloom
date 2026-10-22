import type { NextApiRequest, NextApiResponse } from 'next';
import { runProjectScript, isSafeScriptName } from '../../../../server/scriptRunner.mjs';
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

  const script = typeof req.body?.script === 'string' ? req.body.script : '';
  if (!script || !isSafeScriptName(script)) {
    return res.status(400).json({ error: 'Invalid or missing script name' });
  }

  try {
    const result = await runProjectScript(process.cwd(), script);
    res.status(result.ok ? 200 : 422).json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Execution failed' });
  }
}
