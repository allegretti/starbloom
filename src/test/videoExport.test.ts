import { describe, expect, it } from 'vitest';
import { hasFfmpeg, getFfmpegPath } from '../../server/ffmpegWrapper.mjs';
import { createExportJob, getExportJob, processVideoUpload, getJobOutputPath } from '../../server/videoExport.mjs';

describe('ffmpegWrapper', () => {
  it('reports ffmpeg availability consistently', async () => {
    // CI runners do not ship ffmpeg; assert the contract instead of requiring it.
    const available = await hasFfmpeg();
    const path = await getFfmpegPath();
    if (available) {
      expect(path).toContain('ffmpeg');
    } else {
      expect(path).toBeNull();
    }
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
