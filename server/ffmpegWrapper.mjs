import { execFile, spawn as defaultSpawn } from 'node:child_process';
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
 * Resets the cached FFmpeg path (primarily for testing and post-install cache invalidation).
 */
export function resetFfmpegCache() {
  cachedFfmpegPath = null;
}

/**
 * Detects the recommended FFmpeg install info for the given platform.
 * @param {string} [platform=process.platform]
 * @returns {{ manager: string; command: string; args: string[]; label: string }}
 */
export function getFfmpegInstallInfo(platform = process.platform) {
  if (platform === 'darwin') {
    return {
      manager: 'brew',
      command: 'brew',
      args: ['install', 'ffmpeg'],
      label: 'brew install ffmpeg',
    };
  }
  if (platform === 'win32') {
    return {
      manager: 'winget',
      command: 'winget',
      args: ['install', 'Gyan.FFmpeg'],
      label: 'winget install Gyan.FFmpeg',
    };
  }

  // Linux detection
  if (existsSync('/usr/bin/dnf')) {
    return { manager: 'dnf', command: 'sudo', args: ['dnf', 'install', '-y', 'ffmpeg'], label: 'sudo dnf install -y ffmpeg' };
  }
  if (existsSync('/usr/bin/pacman')) {
    return { manager: 'pacman', command: 'sudo', args: ['pacman', '-S', '--noconfirm', 'ffmpeg'], label: 'sudo pacman -S ffmpeg' };
  }
  return { manager: 'apt', command: 'sudo', args: ['apt-get', 'install', '-y', 'ffmpeg'], label: 'sudo apt-get install ffmpeg' };
}

/**
 * Executes the package manager installer for FFmpeg.
 * @param {object} [options]
 * @param {string} [options.platform]
 * @param {import('node:child_process').StdioOptions} [options.stdio]
 * @param {Function} [options.spawnFn]
 * @returns {Promise<{ ok: boolean; code?: number; error?: string; label: string }>}
 */
export async function installFfmpeg({
  platform = process.platform,
  stdio = 'inherit',
  spawnFn = defaultSpawn,
} = {}) {
  const info = getFfmpegInstallInfo(platform);
  return new Promise((resolve) => {
    const child = spawnFn(info.command, info.args, { stdio });
    child.on('close', (code) => {
      cachedFfmpegPath = null;
      resolve({ ok: code === 0, code: code ?? 0, label: info.label });
    });
    child.on('error', (err) => {
      resolve({ ok: false, code: -1, error: err.message, label: info.label });
    });
  });
}

export const DEFAULT_FFMPEG_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_STDERR_TAIL = 8192;

/**
 * Runs FFmpeg via `spawn` with a bounded rolling stderr buffer so long renders
 * (thousands of progress lines) never hit `execFile`'s 1 MB maxBuffer limit.
 *
 * @param {string} ffmpegPath
 * @param {string[]} args
 * @param {object} [options]
 * @param {number} [options.timeout=DEFAULT_FFMPEG_TIMEOUT_MS] - Timeout in ms (0 disables timeout)
 * @param {Function} [options.spawnFn=defaultSpawn]
 * @param {string} [options.label='ffmpeg']
 * @param {Function} [options.onProgress] - Optional callback receiving `{ frame }` parsed from stderr
 * @returns {Promise<{ ok: boolean; durationMs: number }>}
 */
export function runFfmpeg(
  ffmpegPath,
  args,
  { timeout = DEFAULT_FFMPEG_TIMEOUT_MS, spawnFn = defaultSpawn, label = 'ffmpeg', onProgress } = {},
) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawnFn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderrTail = '';
    let settled = false;
    let timedOut = false;
    let timer = null;
    let killTimer = null;

    const clearTimers = () => {
      if (timer) clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      timer = null;
      killTimer = null;
    };

    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      clearTimers();
      reject(err);
    };

    const finishResolve = () => {
      if (settled) return;
      settled = true;
      clearTimers();
      resolve({ ok: true, durationMs: Date.now() - start });
    };

    if (child.stderr && typeof child.stderr.on === 'function') {
      child.stderr.on('data', (chunk) => {
        const text = String(chunk);
        stderrTail += text;
        if (stderrTail.length > MAX_STDERR_TAIL) {
          stderrTail = stderrTail.slice(-MAX_STDERR_TAIL);
        }
        if (typeof onProgress === 'function') {
          const matches = text.match(/frame=\s*(\d+)/g);
          const last = matches?.[matches.length - 1];
          if (last) {
            const frameMatch = last.match(/(\d+)/);
            if (frameMatch?.[1]) {
              onProgress({ frame: Number(frameMatch[1]) });
            }
          }
        }
      });
    }

    if (timeout > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill?.('SIGTERM');
        } catch {
          // ignore kill error
        }
        killTimer = setTimeout(() => {
          try {
            child.kill?.('SIGKILL');
          } catch {
            // ignore kill error
          }
        }, 5000);
        if (killTimer.unref) killTimer.unref();
      }, timeout);
      if (timer.unref) timer.unref();
    }

    child.on('error', (err) => {
      finishReject(new Error(`${label} failed to start: ${err instanceof Error ? err.message : String(err)}`));
    });

    child.on('close', (code, signal) => {
      if (code === 0 && !timedOut) {
        finishResolve();
        return;
      }
      if (timedOut) {
        const secs = Math.round(timeout / 1000);
        const tail = stderrTail.trim().slice(-400);
        finishReject(new Error(`${label} timed out after ${secs}s${tail ? `: ${tail}` : ''}`));
        return;
      }
      const tail = stderrTail.trim().slice(-400);
      const reason = signal ? `signal ${signal}` : `exit code ${code}`;
      finishReject(new Error(`${label} failed (${reason})${tail ? `: ${tail}` : ''}`));
    });
  });
}

/**
 * Converts a video file (e.g. WebM) to high-compatibility MP4 (H.264 / AAC / YUV420p).
 *
 * @param {string} inputPath - Path to input video file
 * @param {string} outputPath - Path to output MP4 file
 * @param {object} [options]
 * @param {number} [options.fps=60] - Target frame rate
 * @param {number} [options.timeout=DEFAULT_FFMPEG_TIMEOUT_MS] - Timeout in ms
 * @param {Function} [options.spawnFn]
 * @returns {Promise<{ ok: boolean; durationMs: number; error?: string }>}
 */
export async function convertToMp4(inputPath, outputPath, { fps = 60, timeout = DEFAULT_FFMPEG_TIMEOUT_MS, spawnFn } = {}) {
  const ffmpeg = await getFfmpegPath();
  if (!ffmpeg) {
    throw new Error('ffmpeg is not installed on the system');
  }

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

  return runFfmpeg(ffmpeg, args, { timeout, spawnFn, label: 'ffmpeg conversion' });
}

/**
 * Assembles a folder of numbered PNG frames into an MP4 or WebM video.
 *
 * @param {string} framesPattern - Pattern like '/tmp/job-123/frame-%05d.png'
 * @param {string} outputPath - Path to output video
 * @param {object} [options]
 * @param {number} [options.fps=60]
 * @param {'mp4' | 'webm'} [options.format='mp4']
 * @param {number} [options.timeout=DEFAULT_FFMPEG_TIMEOUT_MS]
 * @param {Function} [options.spawnFn]
 * @param {Function} [options.onProgress]
 * @returns {Promise<{ ok: boolean; durationMs: number }>}
 */
export async function assembleFrames(
  framesPattern,
  outputPath,
  { fps = 60, format = 'mp4', timeout = DEFAULT_FFMPEG_TIMEOUT_MS, spawnFn, onProgress } = {},
) {
  const ffmpeg = await getFfmpegPath();
  if (!ffmpeg) {
    throw new Error('ffmpeg is not installed on the system');
  }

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

  return runFfmpeg(ffmpeg, args, { timeout, spawnFn, label: 'ffmpeg assemble', onProgress });
}
