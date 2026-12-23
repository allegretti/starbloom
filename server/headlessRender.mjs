import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, resolve } from 'node:path';
import WebSocket from 'ws';
import { getFfmpegInstallInfo, hasFfmpeg } from './ffmpegWrapper.mjs';
import { startStarBloom } from './index.mjs';
import { deleteExportJob, getJobOutputPath } from './videoExport.mjs';
import { normalizeVideoRenderSpec, registerRenderSpec, VIDEO_RESOLUTION_DIMENSIONS } from './videoSpec.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const OVERLAY_IMAGE_MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};
const MAX_OVERLAY_IMAGE_BYTES = 10 * 1024 * 1024;

/**
 * Resolves local file paths inside logo overlays (`overlays[].src`) into inline data URLs
 * so headless Chromium renders them identically without needing network or file:// access.
 */
export function resolveLocalOverlayImages(spec, baseDir) {
  if (!spec || !Array.isArray(spec.overlays) || spec.overlays.length === 0) return spec;
  const overlays = spec.overlays.map((overlay) => {
    if (!overlay || overlay.kind !== 'logo' || typeof overlay.src !== 'string' || !overlay.src.trim()) {
      return overlay;
    }
    const rawSrc = overlay.src.trim();
    if (/^(data:|https?:\/\/|\/img\/)/i.test(rawSrc)) {
      return overlay;
    }
    const resolvedPath = isAbsolute(rawSrc) ? rawSrc : resolve(baseDir, rawSrc);
    const ext = extname(resolvedPath).toLowerCase();
    const mime = OVERLAY_IMAGE_MIME_TYPES[ext];
    if (!mime) {
      throw new Error(
        `Unsupported overlay image extension "${ext || '(none)'}" for "${rawSrc}". Expected one of: ${Object.keys(OVERLAY_IMAGE_MIME_TYPES).join(', ')}.`,
      );
    }
    if (!existsSync(resolvedPath)) {
      throw new Error(`Overlay image file not found: "${resolvedPath}".`);
    }
    const stats = statSync(resolvedPath);
    if (!stats.isFile() || stats.size > MAX_OVERLAY_IMAGE_BYTES) {
      throw new Error(`Overlay image "${resolvedPath}" must be a file <= 10 MB.`);
    }
    const data = readFileSync(resolvedPath);
    return {
      ...overlay,
      src: `data:${mime};base64,${data.toString('base64')}`,
    };
  });
  return { ...spec, overlays };
}

/**
 * Discovers a local Chrome / Chromium binary for headless WebGL rendering.
 */
export function findChromeBinary(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);

  return candidates.find((candidate) => typeof candidate === 'string' && existsSync(candidate)) || null;
}

function findFreeDebugPort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolvePort(port)));
    });
  });
}

async function waitForDevTools(port, timeoutMs = 15000, signal) {
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < timeoutMs) {
    if (signal?.aborted) throw new Error('Video render aborted');
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal });
      if (res.ok) return await res.json();
    } catch (err) {
      if (signal?.aborted) throw new Error('Video render aborted');
      lastErr = err;
    }
    await sleep(250);
  }
  throw new Error(
    `Headless Chrome DevTools did not respond on port ${port}${lastErr instanceof Error ? ` (${lastErr.message})` : ''}`,
  );
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.crashed = false;
    this.closed = false;

    socket.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (entry.timer) clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)));
        else entry.resolve(msg.result);
        return;
      }
      if (msg.method === 'Inspector.targetCrashed') {
        this.crashed = true;
        this.rejectAllPending(new Error('Headless Chrome tab crashed'));
      }
    });

    socket.on('close', () => {
      this.closed = true;
      this.crashed = true;
      this.rejectAllPending(new Error('CDP WebSocket closed unexpectedly'));
    });

    socket.on('error', (err) => {
      this.closed = true;
      this.crashed = true;
      this.rejectAllPending(
        new Error(`CDP WebSocket error: ${err instanceof Error ? err.message : String(err)}`),
      );
    });
  }

  rejectAllPending(reason) {
    for (const entry of this.pending.values()) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.reject(reason);
    }
    this.pending.clear();
  }

  static async connect(wsUrl) {
    const socket = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      socket.once('open', res);
      socket.once('error', rej);
    });
    return new CdpClient(socket);
  }

  send(method, params = {}, timeoutMs = 15000) {
    if (this.closed || this.socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('CDP WebSocket is not open'));
    }
    return new Promise((res, rej) => {
      const id = (this.nextId += 1);
      const timer =
        timeoutMs > 0
          ? setTimeout(() => {
              if (!this.pending.has(id)) return;
              this.pending.delete(id);
              rej(new Error(`CDP command timed out: ${method}`));
            }, timeoutMs)
          : null;
      this.pending.set(id, { resolve: res, reject: rej, timer });
      try {
        this.socket.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        if (timer) clearTimeout(timer);
        this.pending.delete(id);
        rej(err);
      }
    });
  }

  async evaluate(expression, timeoutMs = 15000) {
    const result = await this.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
      },
      timeoutMs,
    );
    if (result?.exceptionDetails) return null;
    return result?.result?.value ?? null;
  }

  close() {
    this.closed = true;
    this.rejectAllPending(new Error('CDP client closed'));
    try {
      this.socket.close();
    } catch {
      // Ignore socket close failures
    }
  }
}

async function closeServerCleanly(starbloom) {
  if (!starbloom) return;
  try {
    starbloom.fsWatch?.close();
  } catch {
    // Ignore watcher close failures
  }
  try {
    starbloom.wss?.close();
  } catch {
    // Ignore ws close failures
  }
  await new Promise((res) => {
    try {
      starbloom.server.close(() => res());
    } catch {
      res();
    }
  });
}

/**
 * Renders a StarBloom video headlessly through Chrome DevTools Protocol + local server.
 */
export async function renderVideoHeadless({
  projectPath,
  spec: rawSpec = {},
  outputPath,
  chromePath,
  timeoutMs = 300000,
  onProgress,
  outDir,
  signal,
}) {
  const startedAt = Date.now();
  const spec = normalizeVideoRenderSpec(rawSpec);
  const chrome = findChromeBinary(chromePath);
  if (!chrome) {
    throw new Error('Chrome/Chromium binary not found. Install Chrome or pass --chrome <path> (or CHROME_PATH).');
  }

  const ffmpegReady = await hasFfmpeg();
  if (!ffmpegReady) {
    const info = getFfmpegInstallInfo();
    throw new Error(
      `FFmpeg is required for deterministic headless video rendering. Install with "${info.label}" or run "starbloom --setup-ffmpeg".`,
    );
  }

  const absProjectPath = resolve(projectPath);
  const resolvedSpec = resolveLocalOverlayImages(spec, absProjectPath);
  const defaultName = `starbloom-${resolvedSpec.source}-${new Date().toISOString().slice(0, 10)}.${resolvedSpec.format}`;
  const resolvedOutput = resolve(outputPath || resolvedSpec.output || defaultName);
  const { width, height } = VIDEO_RESOLUTION_DIMENSIONS[resolvedSpec.resolution];

  const starbloom = await startStarBloom({ projectPath: absProjectPath, port: 0, outDir });
  const { specId } = registerRenderSpec(resolvedSpec);

  const debugPort = await findFreeDebugPort();
  const profileDir = mkdtempSync(join(tmpdir(), 'starbloom-chrome-'));
  let chromeProc = null;
  let cdp = null;
  let activeJobId = null;
  const onAbort = () => {
    cdp?.close();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const chromeArgs = [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      `--window-size=${width},${height}`,
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ];

    chromeProc = spawn(chrome, chromeArgs, { stdio: 'ignore' });
    await waitForDevTools(debugPort, Math.min(20000, timeoutMs), signal);

    const targetUrl = `${starbloom.url}/video?specId=${encodeURIComponent(specId)}&headless=1`;
    const newTargetRes = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(targetUrl)}`, {
      method: 'PUT',
    });
    if (!newTargetRes.ok) {
      throw new Error(`Failed to open headless Chrome target (${newTargetRes.status})`);
    }
    const targetInfo = await newTargetRes.json();
    if (!targetInfo?.webSocketDebuggerUrl) {
      throw new Error('Chrome DevTools did not return a page WebSocket URL');
    }

    cdp = await CdpClient.connect(targetInfo.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');

    // Wait until Video Studio finishes preparing Frame 0 & capabilities
    const deadline = startedAt + timeoutMs;
    let consecutiveReady = 0;
    while (Date.now() < deadline) {
      if (signal?.aborted) throw new Error('Video render aborted');
      if (cdp.crashed) throw new Error('Headless Chrome tab crashed during preparation');
      const state = await cdp.evaluate(
        'window.__starbloomVideoRender ? { status: window.__starbloomVideoRender.status, error: window.__starbloomVideoRender.error } : null',
      );
      if (state?.status === 'ready') {
        consecutiveReady += 1;
        if (consecutiveReady >= 2) break;
      } else {
        consecutiveReady = 0;
      }
      if (state?.status === 'error') {
        throw new Error(state.error || 'Video Studio entered error state while preparing');
      }
      await sleep(250);
    }

    const readyCheck = await cdp.evaluate('window.__starbloomVideoRender?.status');
    if (readyCheck !== 'ready') {
      throw new Error(`Timed out waiting for Video Studio readiness (status=${readyCheck ?? 'unmounted'})`);
    }

    // Trigger deterministic frame-exact rendering (suppresses browser file download dialog)
    await cdp.evaluate('(() => { void window.__starbloomVideoRender.start(); return true; })()');

    let finalState = null;
    let lastTotalFrames = null;
    do {
      if (signal?.aborted) throw new Error('Video render aborted');
      if (cdp.crashed) throw new Error('Headless Chrome tab crashed while rendering');
      const state = await cdp.evaluate(
        'window.__starbloomVideoRender ? { status: window.__starbloomVideoRender.status, progress: window.__starbloomVideoRender.progress, jobId: window.__starbloomVideoRender.jobId, error: window.__starbloomVideoRender.error } : null',
      );
      if (state) {
        if (state.jobId) {
          activeJobId = state.jobId;
        }
        if (state.progress?.totalFrames) {
          lastTotalFrames = state.progress.totalFrames;
        }
        if (onProgress && state.progress) {
          onProgress({
            status: state.status,
            frame: state.progress.frame,
            totalFrames: state.progress.totalFrames,
          });
        }
        if (state.status === 'done') {
          finalState = state;
          break;
        }
        if (state.status === 'error') {
          throw new Error(state.error || 'Video render failed inside headless browser');
        }
      }
      if (Date.now() >= deadline) break;
      await sleep(250);
    } while (true);

    if (!finalState?.jobId) {
      throw new Error('Timed out waiting for headless video render completion');
    }
    activeJobId = finalState.jobId;

    const jobOutput = getJobOutputPath(finalState.jobId);
    if (!jobOutput) {
      throw new Error(`Exported video file missing for job ${finalState.jobId}`);
    }

    mkdirSync(dirname(resolvedOutput), { recursive: true });
    copyFileSync(jobOutput, resolvedOutput);

    return {
      ok: true,
      outputPath: resolvedOutput,
      durationMs: Date.now() - startedAt,
      spec,
      frames: finalState.progress?.totalFrames ?? lastTotalFrames,
    };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    cdp?.close();
    if (chromeProc && chromeProc.exitCode === null && chromeProc.signalCode === null) {
      try {
        chromeProc.kill('SIGTERM');
        await sleep(300);
        if (chromeProc.exitCode === null && chromeProc.signalCode === null) {
          chromeProc.kill('SIGKILL');
        }
      } catch {
        // Ignore kill failures
      }
    }
    if (activeJobId) {
      deleteExportJob(activeJobId);
    }
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // Ignore profile cleanup failures
    }
    await closeServerCleanly(starbloom);
  }
}
