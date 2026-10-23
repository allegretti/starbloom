import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';

const KNOWN_PATHS = [
  'ffmpeg',
  '/opt/homebrew/bin/ffmpeg',
  '/usr/local/bin/ffmpeg',
  '/usr/bin/ffmpeg',
];

let cachedFfmpegPath = null;

/**
 * Discovers the ffmpeg executable on the system.
 * @returns {Promise<string | null>}
 */
export async function getFfmpegPath() {
  if (cachedFfmpegPath) return cachedFfmpegPath;

  for (const path of KNOWN_PATHS) {
    if (path.startsWith('/') && !existsSync(path)) continue;
    try {
      const ok = await new Promise((resolve) => {
        execFile(path, ['-version'], { timeout: 3000 }, (err) => {
          resolve(!err);
        });
      });
      if (ok) {
        cachedFfmpegPath = path;
        return path;
      }
    } catch {
      // ignore and try next
    }
  }

  return null;
}

/**
 * Checks whether ffmpeg is available.
 * @returns {Promise<boolean>}
 */
export async function hasFfmpeg() {
  const p = await getFfmpegPath();
  return Boolean(p);
}

/**
 * Converts a video file (e.g. WebM) to high-compatibility MP4 (H.264 / AAC / YUV420p).
 *
 * @param {string} inputPath - Path to input video file
 * @param {string} outputPath - Path to output MP4 file
 * @param {object} [options]
 * @param {number} [options.fps=60] - Target frame rate
 * @param {number} [options.timeout=60000] - Timeout in ms
 * @returns {Promise<{ ok: boolean; durationMs: number; error?: string }>}
 */
export async function convertToMp4(inputPath, outputPath, { fps = 60, timeout = 60000 } = {}) {
  const ffmpeg = await getFfmpegPath();
  if (!ffmpeg) {
    throw new Error('ffmpeg is not installed on the system');
  }

  const start = Date.now();
  const args = [
    '-y',
    '-i',
    inputPath,
    '-r',
    String(fps),
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  return new Promise((resolve, reject) => {
    execFile(ffmpeg, args, { timeout }, (err, _stdout, stderr) => {
      if (err) {
        const msg = String(stderr || err.message);
        return reject(new Error(`ffmpeg conversion failed: ${msg.slice(-300)}`));
      }
      resolve({ ok: true, durationMs: Date.now() - start });
    });
  });
}

/**
 * Assembles a folder of numbered PNG frames into an MP4 or WebM video.
 *
 * @param {string} framesPattern - Pattern like '/tmp/job-123/frame-%05d.png'
 * @param {string} outputPath - Path to output video
 * @param {object} [options]
 * @param {number} [options.fps=60]
 * @param {'mp4' | 'webm'} [options.format='mp4']
 * @returns {Promise<{ ok: boolean; durationMs: number }>}
 */
export async function assembleFrames(
  framesPattern,
  outputPath,
  { fps = 60, format = 'mp4', timeout = 120000 } = {},
) {
  const ffmpeg = await getFfmpegPath();
  if (!ffmpeg) {
    throw new Error('ffmpeg is not installed on the system');
  }

  const start = Date.now();
  const args = ['-y', '-framerate', String(fps), '-i', framesPattern];

  if (format === 'mp4') {
    args.push(
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '19',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    );
  } else {
    args.push('-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0');
  }

  args.push(outputPath);

  return new Promise((resolve, reject) => {
    execFile(ffmpeg, args, { timeout }, (err, _stdout, stderr) => {
      if (err) {
        const msg = String(stderr || err.message);
        return reject(new Error(`ffmpeg assemble failed: ${msg.slice(-300)}`));
      }
      resolve({ ok: true, durationMs: Date.now() - start });
    });
  });
}
