// node-grove server: serves the static UI (out/) and a /api/scan endpoint
// that scans the target project at runtime. Usable programmatically or via
// bin/nodegrove.mjs.

import express from 'express';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { scanProject } from '../scripts/scanProject.mjs';
import { FETCH_MESSAGES, GitError, fetchRemoteOnce, isSafePath, isSafeRef, listBranches, readStatus, runGit } from './git.mjs';
import { isJsonRequest, isSameOriginRequest } from './requestGuard.mjs';
import simpleGit from 'simple-git';
import { fileURLToPath as fileURLToPath_ } from 'node:url';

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
 * @returns {{ app: import('express').Express, server: import('node:http').Server, rescan: () => object }}
 */
export function createGroveServer({ projectPath, outDir = DEFAULT_OUT_DIR }) {
  const app = express();
  const absProjectPath = resolve(projectPath);

  let cachedScan = null;
  const rescan = () => {
    cachedScan = scanProject(absProjectPath);
    return cachedScan;
  };

  app.get('/api/scan', (_req, res) => {
    try {
      if (!cachedScan) rescan();
      res.json(cachedScan);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
    }
  });

  app.post('/api/rescan', (_req, res) => {
    try {
      res.json(rescan());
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
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to get branches', code });
    }
  });

  // GET /api/git/status - configured remote and ahead/behind of HEAD
  app.get('/api/git/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.json(await readStatus(absProjectPath));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read repo status', code });
    }
  });

  // POST /api/git/fetch?remote=<name>[&prune=1] - fetch one remote
  app.post('/api/git/fetch', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: FETCH_MESSAGES.FORBIDDEN });
    }

    const remote = typeof req.query.remote === 'string' ? req.query.remote : '';
    try {
      const result = await fetchRemoteOnce(absProjectPath, { remote: remote || undefined, prune: req.query.prune === '1' });
      res.json({ ok: true, ...result });
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      const status = code === 'BUSY' ? 409 : code === 'INVALID_REMOTE' ? 400 : code === 'NO_GIT' ? 503 : 200;
      res.status(status).json({ ok: false, code, message: FETCH_MESSAGES[code] ?? 'fetch failed' });
    }
  });

  // GET /api/git/scan?ref=<ref> - scan project at a specific git ref
  app.get('/api/git/scan', async (req, res) => {
    try {
      const ref = req.query.ref || 'HEAD';
      const projectPath = req.query.projectPath || absProjectPath;
      const data = await scanProject(projectPath, ref);
      res.json({ scan: data, ref, projectPath });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
    }
  });

  // GET /api/git/log - commit history
  app.get('/api/git/log', async (_req, res) => {
    try {
      const git = simpleGit(absProjectPath);
      const log = await git.raw(['log', '--oneline', '--format=%H|%an|%ad|%s', '-50']);
      const entries = log.split('\n').filter(l => l.trim()).map(entry => {
        const parts = entry.split('|');
        return {
          hash: parts[0],
          shortHash: parts[0].substring(0, 7),
          author: parts[1] || '',
          date: parts[2] || '',
          message: parts.slice(3).join('|') || '',
        };
      });
      res.json({ entries });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'failed to get log' });
    }
  });

  // GET /api/git/show?path=<file>&ref=<ref> - file content from git
  app.get('/api/git/show', async (req, res) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '';
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';

    if (!isSafeRef(ref) || !isSafePath(path)) {
      return res.status(400).json({ error: 'invalid ref or path', code: 'INVALID_INPUT' });
    }

    try {
      const content = await runGit(absProjectPath, ['show', `${ref}:${path}`]);
      res.json({ content, path, ref });
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read file', code });
    }
  });

  // GET /api/git/diff?from=<ref>&to=<ref> - structural diff between two refs
  app.get('/api/git/diff', async (req, res) => {
    try {
      const fromRef = req.query.from || 'HEAD';
      const toRef = req.query.to || 'HEAD';
      const git = simpleGit(absProjectPath);

      // Get file listings at both refs
      const fromFiles = await git.raw(['ls-tree', '-r', '--name-only', fromRef]);
      const toFiles = await git.raw(['ls-tree', '-r', '--name-only', toRef]);
      const fromSet = new Set(fromFiles.split('\n').filter(f => f.trim()));
      const toSet = new Set(toFiles.split('\n').filter(f => f.trim()));

      const added = [...toSet].filter(f => !fromSet.has(f));
      const removed = [...fromSet].filter(f => !toSet.has(f));

      // Read package.json from both refs to compare deps
      let fromPkg, toPkg;
      try { fromPkg = JSON.parse(await git.raw(['show', `${fromRef}:package.json`])); } catch (e) {}
      try { toPkg = JSON.parse(await git.raw(['show', `${toRef}:package.json`])); } catch (e) {}

      const depDiff = {};
      if (fromPkg && toPkg) {
        const fromDeps = new Set(Object.keys(fromPkg.dependencies || {}));
        const toDeps = new Set(Object.keys(toPkg.dependencies || {}));
        const common = [...fromDeps].filter(d => toDeps.has(d));
        for (const dep of common) {
          const fromVer = fromPkg.dependencies[dep] || 'unknown';
          const toVer = toPkg.dependencies[dep] || 'unknown';
          if (fromVer !== toVer) depDiff[dep] = { from: fromVer, to: toVer };
        }
        for (const dep of [...toDeps].filter(d => !fromDeps.has(d))) {
          depDiff[dep] = { from: 'none', to: toPkg.dependencies[dep] || 'unknown' };
        }
        for (const dep of [...fromDeps].filter(d => !toDeps.has(d))) {
          depDiff[dep] = { from: fromPkg.dependencies[dep] || 'unknown', to: 'none' };
        }
      }

      res.json({ 
        from: { ref: fromRef, files: fromSet.size, deps: fromPkg ? Object.keys(fromPkg.dependencies || {}).length : 0 },
        to: { ref: toRef, files: toSet.size, deps: toPkg ? Object.keys(toPkg.dependencies || {}).length : 0 },
        added, removed, depDiff 
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'failed to compute diff' });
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
  return { app, server, rescan, projectPath: absProjectPath, outDir };
}

/**
 * Creates and starts the server on a free port (from 3042).
 *
 * @param {{ projectPath: string, port?: number, outDir?: string }} options
 * @returns {Promise<{ url: string, port: number, server: import('node:http').Server, rescan: () => object }>}
 */
export async function startGrove({ projectPath, port, outDir }) {
  const grove = createGroveServer({ projectPath, outDir });
  const foundPort = port ?? (await findPort(PORT_START));

  return new Promise((resolvePromise, reject) => {
    grove.server.once('error', reject);
    grove.server.listen(foundPort, HOST, () => {
      resolvePromise({
        url: `http://localhost:${foundPort}`,
        port: foundPort,
        server: grove.server,
        rescan: grove.rescan,
        projectPath: grove.projectPath,
      });
    });
  });
}
