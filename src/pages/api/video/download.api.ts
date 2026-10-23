import type { NextApiRequest, NextApiResponse } from 'next';
import { createReadStream, statSync } from 'node:fs';
import { getJobOutputPath } from '../../../../server/videoExport.mjs';
import { queryString } from '@/lib/apiError';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const jobId = queryString(req.query['jobId'], '');
  if (!jobId) {
    return res.status(400).json({ error: 'jobId is required' });
  }

  const outputPath = getJobOutputPath(jobId);
  if (!outputPath) {
    return res.status(404).json({ error: 'video not found or still processing' });
  }

  try {
    const stat = statSync(outputPath);
    const isMp4 = outputPath.endsWith('.mp4');
    const ext = isMp4 ? 'mp4' : 'webm';
    const contentType = isMp4 ? 'video/mp4' : 'video/webm';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename="node-grove-${jobId}.${ext}"`,
      'Cache-Control': 'no-store',
    });

    const stream = createReadStream(outputPath);
    stream.pipe(res);
  } catch (err) {
    res.status(500).json({ error: 'failed to stream video' });
  }
}
