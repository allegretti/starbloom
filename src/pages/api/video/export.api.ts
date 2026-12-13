import type { NextApiRequest, NextApiResponse } from 'next';
import {
  createExportJob,
  getExportJob,
  processVideoUpload,
  type ExportJobStatus,
} from '../../../../server/videoExport.mjs';
import { queryString, toApiError } from '@/lib/apiError';
import { isSameOriginRequest, isVideoUploadRequest } from '../../../../server/requestGuard.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

export const MAX_VIDEO_UPLOAD_BYTES = 150 * 1024 * 1024;

export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Upload exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))}MB)`);
    this.name = 'PayloadTooLargeError';
  }
}

export async function readStreamToBuffer(
  stream: NodeJS.ReadableStream,
  maxBytes = MAX_VIDEO_UPLOAD_BYTES,
): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.byteLength;
    if (totalBytes > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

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
  const fps = Number(queryString(req.query['fps'], '60')) || 60;

  try {
    const jobId = createExportJob({ format, fps });

    if (mode !== 'frames') {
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
