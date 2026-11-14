import type { NextApiRequest, NextApiResponse } from 'next';
import {
  createExportJob,
  getExportJob,
  processVideoUpload,
  type ExportJobStatus,
} from '../../../../server/videoExport.mjs';
import { queryString, toApiError } from '@/lib/apiError';
import { isSameOriginRequest } from '../../../../server/requestGuard.mjs';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function readStreamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks as any);
}

export type ExportApiResponse = (ExportJobStatus & { downloadUrl: string | null }) | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<ExportApiResponse>) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isSameOriginRequest(req.headers)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const rawFormat = queryString(req.query['format'], 'mp4');
  const format = rawFormat === 'webm' ? 'webm' : 'mp4';
  const fps = Number(queryString(req.query['fps'], '60')) || 60;

  try {
    const jobId = createExportJob({ format, fps });
    const buffer = await readStreamToBuffer(req);

    if (buffer.length > 0) {
      await processVideoUpload(jobId, buffer);
    }

    const job = getExportJob(jobId);
    if (!job) {
      return res.status(500).json({ error: 'Failed to create export job' });
    }

    res.status(200).json({
      ...job,
      downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null,
    });
  } catch (err) {
    const { status, body } = toApiError(err, 'video export failed');
    res.status(status).json(body);
  }
}
