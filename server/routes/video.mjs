import express from 'express';
import { getFfmpegInstallInfo, hasFfmpeg } from '../ffmpegWrapper.mjs';
import { createExportJob, getExportJob, getJobOutputPath, processVideoUpload } from '../videoExport.mjs';

/** Registers `/api/video/*` export routes on the Express app. */
export function registerVideoRoutes(app, { isSameOriginRequest, isVideoUploadRequest }) {
  app.get('/api/video/capabilities', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ffmpeg = await hasFfmpeg();
    const installInfo = getFfmpegInstallInfo();
    res.json({
      hasFfmpeg: ffmpeg,
      formats: ffmpeg ? ['mp4', 'webm'] : ['webm'],
      platform: process.platform,
      installCommand: installInfo.label,
    });
  });

  // Reject a foreign origin before express.raw buffers up to 150 MB of body.
  const guardVideoUpload = (req, res, next) => {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!isVideoUploadRequest(req.headers)) {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    next();
  };

  app.post('/api/video/export', guardVideoUpload, express.raw({ type: '*/*', limit: '150mb' }), async (req, res) => {
    try {
      const format = typeof req.query.format === 'string' && req.query.format === 'webm' ? 'webm' : 'mp4';
      const fps = Number(req.query.fps) || 60;
      const jobId = createExportJob({ format, fps });

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        await processVideoUpload(jobId, req.body);
        const status = getExportJob(jobId);
        return res.json({ jobId, ...status, downloadUrl: `/api/video/download?jobId=${jobId}` });
      }

      res.json({ jobId, status: 'queued' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'video export failed' });
    }
  });

  app.get('/api/video/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
    const job = getExportJob(jobId);
    if (!job) return res.status(404).json({ error: 'job not found' });
    res.json({ ...job, downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null });
  });

  app.get('/api/video/download', (req, res) => {
    const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
    const outputPath = getJobOutputPath(jobId);
    if (!outputPath) return res.status(404).json({ error: 'video not found or still processing' });
    const isMp4 = outputPath.endsWith('.mp4');
    const filename = `node-grove-${jobId}.${isMp4 ? 'mp4' : 'webm'}`;
    res.download(outputPath, filename);
  });
}
