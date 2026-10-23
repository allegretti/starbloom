import type { NextApiRequest, NextApiResponse } from 'next';
import { getExportJob, type ExportJobStatus } from '../../../../server/videoExport.mjs';
import { queryString } from '@/lib/apiError';

export type VideoStatusResponse =
  | (ExportJobStatus & { downloadUrl: string | null })
  | { error: string };

export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<VideoStatusResponse>,
) {
  const jobId = queryString(req.query['jobId'], '');
  if (!jobId) {
    return res.status(400).json({ error: 'jobId is required' });
  }

  const job = getExportJob(jobId);
  if (!job) {
    return res.status(404).json({ error: 'job not found' });
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ...job,
    downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null,
  });
}
