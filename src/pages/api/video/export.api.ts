import type { NextApiRequest, NextApiResponse } from 'next';
import {
  createExportJob,
  getExportJob,
  processVideoUpload,
  type ExportJobStatus,
} from '../../../../server/videoExport.mjs';
import { queryString, toApiError } from '@/lib/apiError';
import { MAX_VIDEO_UPLOAD_BYTES, PayloadTooLargeError, readStreamToBuffer } from '@/lib/rawBody';
import { isSameOriginRequest, isVideoUploadRequest } from '../../../../server/requestGuard.mjs';

export { MAX_VIDEO_UPLOAD_BYTES, PayloadTooLargeError, readStreamToBuffer };

export const config = {
  api: {
    bodyParser: false,
  },
};

export type ExportApiResponse = (ExportJobStatus & { jobId?: string; downloadUrl: string | null }) | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<ExportApiResponse>) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isSameOriginRequest(req.headers)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const mode = queryString(req.query['mode'], '');
  if (mode !== 'frames' && !isVideoUploadRequest(req.headers)) {
    return res.status(415).json({ error: 'Unsupported media type' });
  }

  const rawFormat = queryString(req.query['format'], 'mp4');
  const format = rawFormat === 'webm' ? 'webm' : 'mp4';
  const rawFps = Number(queryString(req.query['fps'], '60'));
  const fps = Number.isFinite(rawFps) && rawFps >= 1 && rawFps <= 120 ? Math.round(rawFps) : 60;

  try {
    const jobId = createExportJob({ format, fps });

    if (mode === 'frames') {
      await readStreamToBuffer(req, 64 * 1024);
    } else {
      const buffer = await readStreamToBuffer(req);
      if (buffer.length > 0) {
        await processVideoUpload(jobId, buffer);
      }
    }

    const job = getExportJob(jobId);
    if (!job) {
      return res.status(500).json({ error: 'Failed to create export job' });
    }

    res.status(200).json({
      jobId,
      ...job,
      downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null,
    });
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return res.status(413).json({ error: err.message });
    }
    const { status, body } = toApiError(err, 'video export failed');
    res.status(status).json(body);
  }
}
