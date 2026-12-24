import express from 'express';
import { getFfmpegInstallInfo, hasFfmpeg } from '../ffmpegWrapper.mjs';
import {
  createExportJob,
  finalizeFrameAssembly,
  getExportJob,
  getJobOutputPath,
  processVideoUpload,
  resolveDownloadFilename,
  saveFrame,
} from '../videoExport.mjs';
import { getRenderSpec, registerRenderSpec } from '../videoSpec.mjs';

/** Registers `/api/video/*` export routes on the Express app. */
export function registerVideoRoutes(
  app,
  {
    isSameOriginRequest,
    isVideoUploadRequest,
    isJsonRequest = (headers) => String(headers['content-type'] ?? '').toLowerCase().startsWith('application/json'),
  },
) {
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
    if (req.query.mode !== 'frames' && !isVideoUploadRequest(req.headers)) {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    next();
  };

  app.post('/api/video/export', guardVideoUpload, express.raw({ type: '*/*', limit: '150mb' }), async (req, res) => {
    try {
      const format = typeof req.query.format === 'string' && req.query.format === 'webm' ? 'webm' : 'mp4';
      const rawFps = Number(req.query.fps);
      const fps = Number.isFinite(rawFps) && rawFps >= 1 && rawFps <= 120 ? Math.round(rawFps) : 60;
      const mode = typeof req.query.mode === 'string' ? req.query.mode : '';
      const jobId = createExportJob({ format, fps });

      if (mode === 'frames') {
        const status = getExportJob(jobId);
        return res.json({ jobId, ...status, downloadUrl: null });
      }

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        await processVideoUpload(jobId, req.body);
        const status = getExportJob(jobId);
        return res.json({ jobId, ...status, downloadUrl: `/api/video/download?jobId=${jobId}` });
      }

      const status = getExportJob(jobId);
      res.json({ jobId, ...status, downloadUrl: null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'video export failed' });
    }
  });

  const guardPngFrameUpload = (req, res, next) => {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const contentType = String(req.headers['content-type'] ?? '')
      .toLowerCase()
      .split(';')[0]
      .trim();
    if (contentType !== 'image/png') {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    next();
  };

  app.post('/api/video/frame', guardPngFrameUpload, express.raw({ type: 'image/png', limit: '25mb' }), (req, res) => {
    try {
      const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
      const index = Number(req.query.index);
      if (!jobId || !Number.isInteger(index) || index < 0) {
        return res.status(400).json({ error: 'Invalid jobId or frame index' });
      }
      if (!getExportJob(jobId)) {
        return res.status(404).json({ error: 'job not found' });
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'Empty PNG frame buffer' });
      }
      saveFrame(jobId, index, req.body);
      res.json({ ok: true, frameIndex: index });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'frame upload failed' });
    }
  });

  app.post('/api/video/finalize', (req, res) => {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
      const totalFrames = Number(req.query.totalFrames) || 0;
      if (!jobId) {
        return res.status(400).json({ error: 'Missing jobId' });
      }
      const existing = getExportJob(jobId);
      if (!existing) {
        return res.status(404).json({ error: 'job not found' });
      }
      if (existing.status === 'done' && existing.hasOutput) {
        return res.json({ jobId, ...existing, downloadUrl: `/api/video/download?jobId=${jobId}` });
      }
      if (existing.status !== 'processing') {
        void finalizeFrameAssembly(jobId, totalFrames).catch(() => {});
      }
      const status = getExportJob(jobId);
      return res
        .status(202)
        .json({ jobId, ...status, downloadUrl: status?.hasOutput ? `/api/video/download?jobId=${jobId}` : null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'video finalization failed' });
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
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename : '';
    const filename = resolveDownloadFilename(requestedName, jobId, isMp4 ? 'mp4' : 'webm');
    res.download(outputPath, filename);
  });

  app.get('/api/video/spec', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return res.status(400).json({ error: 'Missing spec id' });
    const spec = getRenderSpec(id);
    if (!spec) return res.status(404).json({ error: 'Render spec not found' });
    res.json({ specId: id, spec });
  });

  app.post('/api/video/spec', express.json({ limit: '5mb' }), (req, res) => {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!isJsonRequest(req.headers)) {
      return res.status(415).json({ error: 'Unsupported media type' });
    }
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      res.json(registerRenderSpec(body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid render spec' });
    }
  });
}
