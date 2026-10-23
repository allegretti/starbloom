import { describe, expect, it } from 'vitest';
import { hasFfmpeg, getFfmpegPath } from '../../server/ffmpegWrapper.mjs';
import {
  createExportJob,
  getExportJob,
  processVideoUpload,
  getJobOutputPath,
} from '../../server/videoExport.mjs';

describe('ffmpegWrapper', () => {
  it('detects ffmpeg on the machine', async () => {
    const available = await hasFfmpeg();
    expect(available).toBe(true);
    const path = await getFfmpegPath();
    expect(path).toContain('ffmpeg');
  });
});

describe('videoExport job orchestrator', () => {
  it('creates an export job and tracks its status', () => {
    const jobId = createExportJob({ format: 'mp4', fps: 60 });
    expect(jobId).toMatch(/^job_\d+_[0-9a-f]+$/);

    const status = getExportJob(jobId);
    expect(status).toBeDefined();
    expect(status?.id).toBe(jobId);
    expect(status?.status).toBe('queued');
    expect(status?.format).toBe('mp4');
  });

  it('handles video buffer upload and completes the job', async () => {
    const jobId = createExportJob({ format: 'webm', fps: 30 });
    const dummyWebmBuffer = Buffer.from('mock-webm-video-content');

    const result = await processVideoUpload(jobId, dummyWebmBuffer);
    expect(result.ok).toBe(true);

    const status = getExportJob(jobId);
    expect(status?.status).toBe('done');
    expect(status?.progress).toBe(100);

    const outPath = getJobOutputPath(jobId);
    expect(outPath).toContain(jobId);
  });
});
