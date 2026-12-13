import type { NextApiRequest, NextApiResponse } from 'next';
import { getExportJob, saveFrame } from '../../../../server/videoExport.mjs';
import { isSameOriginRequest } from '../../../../server/requestGuard.mjs';
import { queryString, toApiError } from '@/lib/apiError';
import { PayloadTooLargeError, readStreamToBuffer } from '@/lib/rawBody';

export const config = {
  api: {
    bodyParser: false,
  },
};

export const MAX_FRAME_PNG_BYTES = 25 * 1024 * 1024;

export type FrameApiResponse = { ok: true; frameIndex: number } | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<FrameApiResponse>) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isSameOriginRequest(req.headers)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const contentType = String(req.headers['content-type'] ?? '')
    .toLowerCase()
    .split(';')[0]
    ?.trim();
  if (contentType !== 'image/png') {
    return res.status(415).json({ error: 'Unsupported media type' });
  }

  const jobId = queryString(req.query['jobId'], '');
  const rawIndex = Number(queryString(req.query['index'], '-1'));
  if (!jobId || !Number.isInteger(rawIndex) || rawIndex < 0) {
    return res.status(400).json({ error: 'Invalid jobId or frame index' });
  }

  if (!getExportJob(jobId)) {
    return res.status(404).json({ error: 'Export job not found' });
  }

  try {
    const buffer = await readStreamToBuffer(req, MAX_FRAME_PNG_BYTES);
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Empty PNG frame buffer' });
    }
    saveFrame(jobId, rawIndex, buffer);
    return res.status(200).json({ ok: true, frameIndex: rawIndex });
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return res.status(413).json({ error: err.message });
    }
    const { status, body } = toApiError(err, 'frame upload failed');
    return res.status(status).json(body);
  }
}
