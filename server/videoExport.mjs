import { existsSync, mkdirSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { hasFfmpeg, convertToMp4, assembleFrames } from './ffmpegWrapper.mjs';

const EXPORTS_ROOT = join(tmpdir(), 'starbloom-exports');

// Persist registry across Next.js dev-mode per-route webpack bundles
const jobs = globalThis.__starbloomVideoJobs ?? (globalThis.__starbloomVideoJobs = new Map());

function ensureRoot() {
  if (!existsSync(EXPORTS_ROOT)) {
    mkdirSync(EXPORTS_ROOT, { recursive: true });
  }
}

/**
 * Creates a new video export job.
 * @param {object} options
 * @param {'mp4' | 'webm'} [options.format='mp4']
 * @param {number} [options.fps=60]
 * @returns {string} jobId
 */
export function createExportJob({ format = 'mp4', fps = 60 } = {}) {
  cleanupOldJobs();
  ensureRoot();
  const id = `job_${Date.now()}_${randomBytes(4).toString('hex')}`;
  const dir = join(EXPORTS_ROOT, id);
  mkdirSync(dir, { recursive: true });

  const job = {
    id,
    dir,
    format,
    fps,
    status: 'queued', // queued | processing | done | error
    progress: 0,
    outputPath: null,
    error: null,
    createdAt: Date.now(),
  };

  jobs.set(id, job);
  return id;
}

/**
 * Gets the current status of an export job.
 * @param {string} id
 * @returns {object | null}
 */
export function getExportJob(id) {
  const job = jobs.get(id);
  if (!job) return null;
  return {
    id: job.id,
    status: job.status,
    format: job.format,
    progress: job.progress,
    hasOutput: Boolean(job.outputPath && existsSync(job.outputPath)),
    error: job.error,
    createdAt: job.createdAt,
  };
}

/**
 * Gets the absolute output path of a completed job.
 * @param {string} id
 * @returns {string | null}
 */
export function getJobOutputPath(id) {
  const job = jobs.get(id);
  if (!job || job.status !== 'done' || !job.outputPath) return null;
  if (!existsSync(job.outputPath)) return null;
  return job.outputPath;
}

/**
 * Processes an uploaded video buffer (e.g. WebM from MediaRecorder), converts to MP4 if needed,
 * and marks the job done.
 *
 * @param {string} id
 * @param {Buffer} buffer
 * @returns {Promise<{ ok: boolean; outputPath: string }>}
 */
export async function processVideoUpload(id, buffer) {
  const job = jobs.get(id);
  if (!job) throw new Error(`Job ${id} not found`);

  job.status = 'processing';
  job.progress = 20;

  try {
    const inputExt = 'webm';
    const inputPath = join(job.dir, `input.${inputExt}`);
    writeFileSync(inputPath, buffer);

    job.progress = 40;

    const ffmpegAvailable = await hasFfmpeg();

    if (job.format === 'mp4' && ffmpegAvailable) {
      const outputPath = join(job.dir, 'output.mp4');
      await convertToMp4(inputPath, outputPath, { fps: job.fps });
      job.outputPath = outputPath;
    } else {
      // Keep input WebM if mp4 conversion not requested or ffmpeg not present
      job.outputPath = inputPath;
      job.format = 'webm';
    }

    job.status = 'done';
    job.progress = 100;
    return { ok: true, outputPath: job.outputPath };
  } catch (err) {
    job.status = 'error';
    job.error = err instanceof Error ? err.message : 'Video processing failed';
    throw err;
  }
}

/**
 * Saves a single PNG frame for frame-by-frame assembly.
 * @param {string} id
 * @param {number} frameIndex
 * @param {Buffer} buffer
 */
export function saveFrame(id, frameIndex, buffer) {
  const job = jobs.get(id);
  if (!job) throw new Error(`Job ${id} not found`);

  const padded = String(frameIndex).padStart(5, '0');
  const framePath = join(job.dir, `frame-${padded}.png`);
  writeFileSync(framePath, buffer);
}

/**
 * Finalizes frame assembly into MP4 or WebM video.
 * @param {string} id
 * @param {number} totalFrames
 * @returns {Promise<{ ok: boolean; outputPath: string }>}
 */
export async function finalizeFrameAssembly(id, totalFrames) {
  const job = jobs.get(id);
  if (!job) throw new Error(`Job ${id} not found`);

  job.status = 'processing';
  job.progress = 50;

  try {
    const pattern = join(job.dir, 'frame-%05d.png');
    const ext = job.format === 'webm' ? 'webm' : 'mp4';
    const outputPath = join(job.dir, `output.${ext}`);

    await assembleFrames(pattern, outputPath, {
      fps: job.fps,
      format: job.format,
      onProgress: ({ frame }) => {
        if (totalFrames > 0 && Number.isFinite(frame)) {
          const ratio = Math.max(0, Math.min(1, frame / totalFrames));
          job.progress = Math.min(99, 50 + Math.round(ratio * 50));
        }
      },
    });

    job.outputPath = outputPath;
    job.status = 'done';
    job.progress = 100;

    return { ok: true, outputPath };
  } catch (err) {
    job.status = 'error';
    job.error = err instanceof Error ? err.message : 'Frame assembly failed';
    throw err;
  }
}

/**
 * Deletes an export job directory from disk and removes it from memory.
 * @param {string} id
 */
export function deleteExportJob(id) {
  if (!id) return;
  const job = jobs.get(id);
  const dir = job?.dir ?? join(EXPORTS_ROOT, id);
  try {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
  jobs.delete(id);
}

/**
 * Cleans up jobs older than maxAgeMs (default: 1 hour), including orphaned job_* dirs on disk.
 */
export function cleanupOldJobs(maxAgeMs = 3600000) {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (job.status === 'processing') continue;
    if (now - job.createdAt > maxAgeMs) {
      try {
        if (existsSync(job.dir)) rmSync(job.dir, { recursive: true, force: true });
      } catch {
        // ignore cleanup error
      }
      jobs.delete(id);
    }
  }

  if (!existsSync(EXPORTS_ROOT)) return;
  try {
    for (const entry of readdirSync(EXPORTS_ROOT)) {
      if (!entry.startsWith('job_') || jobs.has(entry)) continue;
      const dir = join(EXPORTS_ROOT, entry);
      try {
        const stat = statSync(dir);
        if (stat.isDirectory() && now - stat.mtimeMs > maxAgeMs) {
          rmSync(dir, { recursive: true, force: true });
        }
      } catch {
        // ignore per-directory cleanup error
      }
    }
  } catch {
    // ignore root read error
  }
}

/**
 * Sanitizes an optional client-requested download filename and always enforces
 * the real output extension (`mp4` or `webm`).
 */
export function resolveDownloadFilename(requestedName, jobId, ext) {
  const safeExt = ext === 'mp4' ? 'mp4' : 'webm';
  if (typeof requestedName === 'string' && requestedName.trim().length > 0) {
    const basename = requestedName.trim().replace(/^.*[/\\]/, '');
    const stem = basename
      .replace(/\.[a-zA-Z0-9]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/g, '');
    if (stem.length > 0) return `${stem}.${safeExt}`;
  }
  return `starbloom-${jobId}.${safeExt}`;
}
