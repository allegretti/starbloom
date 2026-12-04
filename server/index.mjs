// node-grove server: serves the static UI (out/) and a /api/scan endpoint
// that scans the target project at runtime. Usable programmatically or via
// bin/node-grove.mjs.

import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { existsSync, readFileSync, realpathSync, statSync, watch } from 'node:fs';
import { join, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import open from 'open';
import { getScanDiagnostics, scanProject } from '../scripts/scanProject.mjs';
import { createScanDeltaTracker } from '../scripts/scanDelta.mjs';
import { createConcurrencyLimiter } from './concurrency.mjs';
import {
  FETCH_MESSAGES,
  GitError,
  fetchRemoteOnce,
  isGitRepo,
  isSafePath,
  isSafeRef,
  listBranches,
  readStatus,
  readTimeline,
  runGit,
  runGitBuffer,
} from './git.mjs';
import { isJsonRequest, isSameOriginRequest, isVideoUploadRequest } from './requestGuard.mjs';
import { getPackageInfo, isSafePackageName } from './packageInfo.mjs';
import { runProjectScript, isSafeScriptName } from './scriptRunner.mjs';
import { hasFfmpeg, getFfmpegInstallInfo } from './ffmpegWrapper.mjs';
import { createExportJob, getExportJob, getJobOutputPath, processVideoUpload } from './videoExport.mjs';
import { runAudit } from './audit.mjs';
import { runOutdated } from './outdated.mjs';
import { detectToolchain } from './toolchain.mjs';
import { runComplexityAnalysis } from './complexity/index.mjs';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT_DIR = join(packageRoot, 'out');
const PORT_START = 3042;
const PORT_MAX_TRIES = 20;
// Local dev tool that can trigger git commands: keep it off the network.
const HOST = '127.0.0.1';

/**
 * Finds the first free port starting at `start`.
 */
function findPort(start = PORT_START, host = HOST) {
  return new Promise((resolvePort, reject) => {
    let port = start;
    const tries = () => {
      const server = createServer();
      server.once('error', (err) => {
        server.close();
        if (err.code === 'EADDRINUSE' && port < start + PORT_MAX_TRIES) {
          port += 1;
          tries();
        } else {
          reject(err);
        }
      });
      server.once('listening', () => {
        const found = server.address().port;
        server.close(() => resolvePort(found));
      });
      server.listen(port, host);
    };
    tries();
  });
}

/**
 * Creates the node-grove Express app + HTTP server for a project directory.
 * Does not listen; call the returned server's listen() or use startGrove().
 *
 * @param {{ projectPath: string, outDir?: string }} options
 * @returns {{ app: import('express').Express, server: import('node:http').Server, rescan: () => Promise<object>, wss: WebSocketServer, fsWatch: FSWatcher | null }}
 */
export function createGroveServer({ projectPath, outDir = DEFAULT_OUT_DIR }) {
  const app = express();
  const absProjectPath = resolve(projectPath);

  let cachedScan = null;
  // Signatures of the last scanned refs so a playback step only ships the nodes
  // that changed instead of the whole (multi-megabyte) scan.
  const scanDelta = createScanDeltaTracker();
  // Expensive routes run at most two at a time per lane; the rest queue.
  const withConcurrencyLimit = createConcurrencyLimiter(2);
  let wss;
  const clients = new Set();
  const rescan = async () => {
    cachedScan = await scanProject(absProjectPath);
    // Broadcast new scan to all connected WebSocket clients
    const payload = JSON.stringify({ type: 'scan-updated', data: cachedScan });
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
    return cachedScan;
  };

  // Watch for file system changes in the project directory
  // When files change, trigger a rescan
  let fsWatch = null;
  let watchTimer = null;
  try {
    fsWatch = watch(absProjectPath, { recursive: true }, (eventType, filename) => {
      if (filename && (eventType === 'change' || eventType === 'rename')) {
        const rel = String(filename).replace(/\\/g, '/');
        if (
          rel === '.git' ||
          rel.startsWith('.git/') ||
          rel.includes('/.git/') ||
          rel === 'node_modules' ||
          rel.startsWith('node_modules/') ||
          rel.includes('/node_modules/')
        ) {
          return;
        }
        // Debounce: wait a bit before rescan to avoid too many triggers
        if (watchTimer) clearTimeout(watchTimer);
        watchTimer = setTimeout(() => {
          watchTimer = null;
          rescan().catch(() => {
            // A transient read error during a rescan must not crash the server.
          });
        }, 300);
      }
    });
  } catch (e) {
    // watch is not supported in all environments; ignore silently
    fsWatch = null;
  }

  // WebSocket server for live updates
  wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => {
      clients.delete(ws);
    });
  });

  app.get('/api/scan', async (_req, res) => {
    try {
      if (!cachedScan) await rescan();
      res.json(cachedScan);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
    }
  });

  app.post('/api/rescan', async (req, res) => {
    if (!isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    try {
      res.json(await rescan());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'rescan failed' });
    }
  });

  // GET /api/git/branches - list local and remote-tracking branches
  app.get('/api/git/branches', async (_req, res) => {
    try {
      res.json(await listBranches(absProjectPath));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, local: [], remote: [] });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to get branches', code });
      }
    }
  });

  // GET /api/git/status - configured remote and ahead/behind of HEAD
  app.get('/api/git/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.json(await readStatus(absProjectPath));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, remote: null, ahead: 0, behind: 0, available: false, user: null });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read repo status', code });
      }
    }
  });

  // POST /api/git/fetch?remote=<name> - fetch one remote
  app.post('/api/git/fetch', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: FETCH_MESSAGES.FORBIDDEN });
    }

    const remote = typeof req.query.remote === 'string' ? req.query.remote : '';
    try {
      const result = await fetchRemoteOnce(absProjectPath, { remote: remote || undefined });
      res.json({ ok: true, ...result });
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      const status =
        code === 'BUSY'
          ? 409
          : code === 'INVALID_REMOTE'
            ? 400
            : code === 'NOT_A_REPO'
              ? 400
              : code === 'NO_GIT'
                ? 503
                : 200;
      res.status(status).json({ ok: false, code, message: FETCH_MESSAGES[code] ?? 'fetch failed' });
    }
  });

  // GET /api/git/scan?ref=<ref> - scan the served project at a git ref
  app.get('/api/git/scan', async (req, res) => {
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    // scanProject passes the ref to `git ls-tree`/`git cat-file`, so a ref starting
    // with '-' would be read as an option (e.g. --output=<path> writes a file).
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      const data = await withConcurrencyLimit('scan', () => scanProject(absProjectPath, ref));
      scanDelta.remember(ref, data);
      res.json({
        scan: data,
        ref,
        projectPath: absProjectPath,
        diagnostics: getScanDiagnostics(data),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
    }
  });

  // GET /api/git/scan-diff?ref=<ref>&base=<baseRef>
  // Full scans are expensive to transfer (~2.7 MB for a 10k-node grove), so the
  // timeline asks for the delta between two commits and merges it client-side.
  // The response is `{ full: true, scan }` when the base ref is not cached.
  app.get('/api/git/scan-diff', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    const base = typeof req.query.base === 'string' ? req.query.base : '';

    if (!isSafeRef(ref) || !isSafeRef(base)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      const data = await withConcurrencyLimit('scan', () => scanProject(absProjectPath, ref));
      const delta = scanDelta.delta(base, ref, data);
      if (delta.full) {
        return res.json({
          full: true,
          ref,
          base,
          scan: data,
          projectPath: absProjectPath,
          diagnostics: getScanDiagnostics(data),
        });
      }
      res.json({
        full: false,
        ref,
        base,
        nodes: delta.nodes,
        removed: delta.removed,
        diagnostics: getScanDiagnostics(data),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan-diff failed' });
    }
  });

  // GET /api/git/log?ref=<ref> - recent commit log for a ref
  app.get('/api/git/log', async (req, res) => {
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      if (!(await isGitRepo(absProjectPath))) {
        return res.json([]);
      }
      const log = await runGit(absProjectPath, ['log', ref, '--oneline', '--format=%H|%an|%ad|%s', '-50']);
      const entries = log
        .split('\n')
        .filter((line) => line.trim())
        .map((entry) => {
          const [hash = '', author = '', date = '', ...rest] = entry.split('|');
          return { hash, shortHash: hash.substring(0, 7), author, date, message: rest.join('|') };
        });
      res.json(entries);
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to get log', code });
    }
  });

  // GET /api/git/timeline?ref=<ref>&limit=<n> - first-parent history, oldest first
  app.get('/api/git/timeline', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawRef = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    const ref = rawRef === 'WORKTREE' ? 'HEAD' : rawRef;
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      res.json(await readTimeline(absProjectPath, { ref, limit: Number(req.query.limit) || 200 }));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, commits: [], hasMore: false });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read timeline', code });
      }
    }
  });

  const IMAGE_MIMES = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    ico: 'image/x-icon',
    bmp: 'image/bmp',
    avif: 'image/avif',
  };

  // GET /api/git/show?path=<file>&ref=<ref> - file content from git
  app.get('/api/git/show', async (req, res) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '';
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';

    if (!isSafeRef(ref) || !isSafePath(path)) {
      return res.status(400).json({ error: 'invalid ref or path', code: 'INVALID_INPUT' });
    }

    const ext = path.split('.').pop()?.toLowerCase() ?? '';
    const mime = IMAGE_MIMES[ext];
    const isImage = Boolean(mime);

    try {
      if (ref === 'WORKTREE' || !(await isGitRepo(absProjectPath))) {
        const fullPath = resolve(absProjectPath, path);
        if (fullPath !== absProjectPath && !fullPath.startsWith(absProjectPath + sep)) {
          return res.status(400).json({ error: 'invalid path', code: 'INVALID_INPUT' });
        }
        const stat = statSync(fullPath);

        if (isImage) {
          if (ext === 'svg') {
            const content = readFileSync(fullPath, 'utf8');
            const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
            return res.json({
              content,
              path,
              ref,
              isImage: true,
              dataUrl,
              sizeBytes: stat.size,
              linesCount: content.split('\n').length,
            });
          }
          const buf = readFileSync(fullPath);
          const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
          return res.json({
            content: '',
            path,
            ref,
            isImage: true,
            dataUrl,
            sizeBytes: stat.size,
            linesCount: 0,
          });
        }

        const content = readFileSync(fullPath, 'utf8');
        return res.json({
          content,
          path,
          ref,
          isImage: false,
          sizeBytes: stat.size,
          linesCount: content.split('\n').length,
        });
      }

      if (isImage) {
        if (ext === 'svg') {
          const content = await runGit(absProjectPath, ['show', `${ref}:${path}`]);
          const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
          return res.json({
            content,
            path,
            ref,
            isImage: true,
            dataUrl,
            sizeBytes: Buffer.byteLength(content, 'utf8'),
            linesCount: content.split('\n').length,
          });
        }
        const buf = await runGitBuffer(absProjectPath, ['show', `${ref}:${path}`]);
        const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
        return res.json({
          content: '',
          path,
          ref,
          isImage: true,
          dataUrl,
          sizeBytes: buf.length,
          linesCount: 0,
        });
      }

      const content = await runGit(absProjectPath, ['show', `${ref}:${path}`]);
      res.json({
        content,
        path,
        ref,
        isImage: false,
        sizeBytes: Buffer.byteLength(content, 'utf8'),
        linesCount: content.split('\n').length,
      });
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read file', code });
    }
  });

  // POST /api/file/open - Open file in external editor (VS Code or default OS editor)
  app.post('/api/file/open', express.json(), (req, res) => {
    if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const path = typeof req.body?.path === 'string' ? req.body.path : '';
    if (!path || !isSafePath(path)) {
      return res.status(400).json({ error: 'Invalid or missing file path' });
    }
    const fullPath = resolve(absProjectPath, path);
    if (fullPath !== absProjectPath && !fullPath.startsWith(absProjectPath + sep)) {
      return res.status(400).json({ error: 'Path outside project' });
    }
    if (!existsSync(fullPath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    let realProjectPath;
    let realFullPath;
    try {
      realProjectPath = realpathSync(absProjectPath);
      realFullPath = realpathSync(fullPath);
    } catch {
      return res.status(404).json({ error: 'File not found' });
    }
    if (realFullPath !== realProjectPath && !realFullPath.startsWith(realProjectPath + sep)) {
      return res.status(400).json({ error: 'Path outside project' });
    }
    execFile('code', [realFullPath], async (err) => {
      if (err) {
        try {
          await open(realFullPath);
        } catch {
          // ignore
        }
      }
    });
    res.json({ ok: true, path, fullPath: realFullPath });
  });

  // GET /api/package/info?name=<name> - package metadata from node_modules/package.json
  app.get('/api/package/info', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    if (!name || !isSafePackageName(name)) {
      return res.status(400).json({ error: 'Invalid or missing package name' });
    }
    try {
      res.json(getPackageInfo(absProjectPath, name));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'failed to read package info' });
    }
  });

  // POST /api/scripts/run - execute a package.json script in the project shell
  app.post('/api/scripts/run', express.json(), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const script = typeof req.body?.script === 'string' ? req.body.script : '';
    if (!script || !isSafeScriptName(script)) {
      return res.status(400).json({ error: 'Invalid or missing script name' });
    }
    try {
      const result = await runProjectScript(absProjectPath, script);
      res.status(result.ok ? 200 : 422).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'failed to run script' });
    }
  });

  // GET /api/video/capabilities - video export formats and ffmpeg status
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

  // POST /api/video/export - upload recording buffer or create export job
  app.post(
    '/api/video/export',
    guardVideoUpload,
    express.raw({ type: '*/*', limit: '150mb' }),
    async (req, res) => {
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
    },
  );

  // GET /api/video/status?jobId=<id>
  app.get('/api/video/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
    const job = getExportJob(jobId);
    if (!job) return res.status(404).json({ error: 'job not found' });
    res.json({ ...job, downloadUrl: job.hasOutput ? `/api/video/download?jobId=${jobId}` : null });
  });

  // GET /api/video/download?jobId=<id>
  app.get('/api/video/download', (req, res) => {
    const jobId = typeof req.query.jobId === 'string' ? req.query.jobId : '';
    const outputPath = getJobOutputPath(jobId);
    if (!outputPath) return res.status(404).json({ error: 'video not found or still processing' });
    const isMp4 = outputPath.endsWith('.mp4');
    const filename = `node-grove-${jobId}.${isMp4 ? 'mp4' : 'webm'}`;
    res.download(outputPath, filename);
  });

  // GET /api/audit/report - security vulnerability report
  app.get('/api/audit/report', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fresh = req.query.fresh === 'true';
    const engine = typeof req.query.engine === 'string' ? req.query.engine : 'auto';
    try {
      const report = await withConcurrencyLimit('audit', () =>
        runAudit({ projectPath: absProjectPath, fresh, engine }),
      );
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audit execution failed' });
    }
  });

  // GET /api/package/outdated - outdated dependencies report
  app.get('/api/package/outdated', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fresh = req.query.fresh === 'true';
    try {
      const report = await withConcurrencyLimit('outdated', () =>
        runOutdated({ projectPath: absProjectPath, fresh }),
      );
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Outdated check failed' });
    }
  });

  // GET /api/env/toolchain - toolchain, package manager and binary diagnostics
  app.get('/api/env/toolchain', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fresh = req.query.fresh === 'true';
    try {
      const report = await withConcurrencyLimit('toolchain', () =>
        detectToolchain(absProjectPath, { fresh }),
      );
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Toolchain detection failed' });
    }
  });

  // GET /api/analysis/complexity - cognitive & cyclomatic complexity analysis with churn hotspots
  app.get('/api/analysis/complexity', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fresh = req.query.fresh === 'true';
    const threshold = parseInt(String(req.query.threshold || '15'), 10) || 15;
    try {
      const report = await withConcurrencyLimit('complexity', () =>
        runComplexityAnalysis({ projectPath: absProjectPath, threshold, fresh }),
      );
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Complexity analysis failed' });
    }
  });

  if (!existsSync(outDir)) {
    const err = new Error(
      `UI bundle not found at ${outDir}. For a global install this is a broken package; ` +
        'from the repo run `yarn export` first.',
    );
    err.code = 'ERR_UI_MISSING';
    throw err;
  }

  // `out/BUILD_VERSION` is written by `yarn export`. A mismatch means the UI
  // bundle and the server come from different package versions (typically a
  // global install updated without rebuilding), which mixes API contracts.
  const buildVersionFile = join(outDir, 'BUILD_VERSION');
  if (existsSync(buildVersionFile)) {
    const bundleVersion = readFileSync(buildVersionFile, 'utf8').trim();
    const serverVersion = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ).version;
    if (bundleVersion && bundleVersion !== serverVersion) {
      console.warn(
        `[node-grove] UI bundle is v${bundleVersion} but the server is v${serverVersion}. ` +
          'Run `yarn export` (from the repo) or reinstall the package.',
      );
    }
  }

  app.use(express.static(outDir, { extensions: ['html', ''] }));
  app.use((_req, res) => {
    const notFound = join(outDir, '404.html');
    if (existsSync(notFound)) {
      res.status(404).sendFile(notFound);
    } else {
      res.status(404).send('Not found');
    }
  });

  const server = createServer(app);

  server.on('upgrade', (request, socket, head) => {
    // Browsers send Origin on the WebSocket handshake. Reject a page from
    // another site before the socket is upgraded, so a malicious tab cannot
    // subscribe to (or drive) the live scan stream.
    if (!isSameOriginRequest(request.headers)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  server.on('close', () => {
    if (watchTimer) {
      clearTimeout(watchTimer);
      watchTimer = null;
    }
    try {
      fsWatch?.close();
    } catch {
      // Ignore watcher close errors
    }
    for (const client of clients) {
      try {
        client.terminate();
      } catch {
        // Ignore termination errors on close
      }
    }
    clients.clear();
    try {
      wss.close();
    } catch {
      // Ignore close errors
    }
  });

  return { app, server, rescan, wss, fsWatch, projectPath: absProjectPath, outDir };
}

/**
 * Creates and starts the server on a free port (from 3042).
 *
 * @param {{ projectPath: string, port?: number, outDir?: string }} options
 * @returns {Promise<{ url: string, port: number, server: import('node:http').Server, rescan: () => Promise<object>, wss: WebSocketServer, fsWatch: FSWatcher | null, projectPath: string, outDir: string }>}
 */
export async function startGrove({ projectPath, port, outDir }) {
  const grove = createGroveServer({ projectPath, outDir });
  const foundPort = port ?? (await findPort(PORT_START));

  return new Promise((resolvePromise, reject) => {
    grove.server.once('error', reject);
    grove.server.listen(foundPort, HOST, () => {
      // `port: 0` asks the OS for a free port; report the one it actually bound.
      const address = grove.server.address();
      const actualPort = typeof address === 'object' && address ? address.port : foundPort;
      resolvePromise({
        // HOST is 127.0.0.1; using the bound address avoids Node 18 resolving
        // `localhost` to ::1 and refusing the connection.
        url: `http://${HOST}:${actualPort}`,
        port: actualPort,
        server: grove.server,
        rescan: grove.rescan,
        wss: grove.wss,
        fsWatch: grove.fsWatch,
        projectPath: grove.projectPath,
        outDir: grove.outDir,
      });
    });
  });
}
