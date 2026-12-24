import { existsSync, mkdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasFfmpeg, getFfmpegPath } from '../../server/ffmpegWrapper.mjs';
import {
  cleanupOldJobs,
  createExportJob,
  deleteExportJob,
  getExportJob,
  processVideoUpload,
  resolveDownloadFilename,
  getJobOutputPath,
} from '../../server/videoExport.mjs';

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

    deleteExportJob(jobId);
    expect(getExportJob(jobId)).toBeNull();
    if (outPath) expect(existsSync(outPath)).toBe(false);
  });

  it('sweeps orphaned expired job_* directories from disk in cleanupOldJobs', () => {
    const exportsRoot = join(tmpdir(), 'starbloom-exports');
    const orphanDir = join(exportsRoot, `job_0_orphan_${Date.now()}`);
    mkdirSync(orphanDir, { recursive: true });
    const oldTime = new Date(Date.now() - 2 * 3600000);
    utimesSync(orphanDir, oldTime, oldTime);

    try {
      cleanupOldJobs(3600000);
      expect(existsSync(orphanDir)).toBe(false);
    } finally {
      rmSync(orphanDir, { recursive: true, force: true });
    }
  });

  it('sanitizes download filenames and enforces the real output extension', () => {
    expect(resolveDownloadFilename('envisaged-timeline-2026-12-24.mp4', 'job_123', 'mp4')).toBe(
      'envisaged-timeline-2026-12-24.mp4',
    );
    expect(resolveDownloadFilename('../../evil.exe', 'job_123', 'mp4')).toBe('evil.mp4');
    expect(resolveDownloadFilename('foo"\r\nbar.webm', 'job_123', 'mp4')).toBe('foo-bar.mp4');
    expect(resolveDownloadFilename('', 'job_123', 'webm')).toBe('starbloom-job_123.webm');
    expect(resolveDownloadFilename('   ', 'job_123', 'mp4')).toBe('starbloom-job_123.mp4');
  });
});
