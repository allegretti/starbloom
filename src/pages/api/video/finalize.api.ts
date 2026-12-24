import type { NextApiRequest, NextApiResponse } from 'next';
import { finalizeFrameAssembly, getExportJob, type ExportJobStatus } from '../../../../server/videoExport.mjs';
import { isSameOriginRequest } from '../../../../server/requestGuard.mjs';
import { queryString, toApiError } from '@/lib/apiError';

export type FinalizeApiResponse = (ExportJobStatus & { jobId: string; downloadUrl: string | null }) | { error: string };

export default async function handler(req: NextApiRequest, res: NextApiResponse<FinalizeApiResponse>) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isSameOriginRequest(req.headers)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const jobId = queryString(req.query['jobId'], '');
  const totalFrames = Number(queryString(req.query['totalFrames'], '0')) || 0;
  if (!jobId) {
    return res.status(400).json({ error: 'Missing jobId' });
  }

  const existing = getExportJob(jobId);
  if (!existing) {
    return res.status(404).json({ error: 'Export job not found' });
  }

  try {
    if (existing.status === 'done' && existing.hasOutput) {
      return res.status(200).json({
        jobId,
        ...existing,
        downloadUrl: `/api/video/download?jobId=${jobId}`,
      });
    }
    if (existing.status !== 'processing') {
      void finalizeFrameAssembly(jobId, totalFrames).catch(() => {});
    }
    const job = getExportJob(jobId);
    if (!job) {
      return res.status(500).json({ error: 'Export job lost after finalization' });
    }
    return res.status(202).json({
      jobId,
      ...job,
      downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null,
    });
  } catch (err) {
    const { status, body } = toApiError(err, 'video finalization failed');
    return res.status(status).json(body);
  }
}
