// starbloom server: serves the static UI (out/) and local /api/* routes
// that scan the target project at runtime. Usable programmatically or via
// bin/starbloom.mjs.

import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { existsSync, readFileSync, watch } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { scanProject } from '../scripts/scanProject.mjs';
import { createScanDeltaTracker } from '../scripts/scanDelta.mjs';
import { createConcurrencyLimiter } from './concurrency.mjs';
import { isJsonRequest, isSameOriginRequest, isVideoUploadRequest } from './requestGuard.mjs';
import { registerGitRoutes } from './routes/git.mjs';
import { registerWorkspaceRoutes } from './routes/workspace.mjs';
import { registerVideoRoutes } from './routes/video.mjs';
import { registerDiagnosticsRoutes } from './routes/diagnostics.mjs';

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

function isIgnoredWatchPath(filename) {
  const rel = String(filename).replace(/\\/g, '/');
  return (
    rel === '.git' ||
    rel.startsWith('.git/') ||
    rel.includes('/.git/') ||
    rel === 'node_modules' ||
    rel.startsWith('node_modules/') ||
    rel.includes('/node_modules/')
  );
}

function createProjectWatcher(absProjectPath, onChange) {
  let watchTimer = null;
  let fsWatch = null;
  try {
    fsWatch = watch(absProjectPath, { recursive: true }, (eventType, filename) => {
      if (!filename || (eventType !== 'change' && eventType !== 'rename')) return;
      if (isIgnoredWatchPath(filename)) return;
      if (watchTimer) clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        watchTimer = null;
        onChange();
      }, 300);
    });
  } catch {
    fsWatch = null;
  }

  if (fsWatch) {
    fsWatch.on('error', () => {
      // OS watch errors (e.g. EPERM on Windows, ENOSPC on Linux) must not crash the server.
    });
  }

  return {
    fsWatch,
    stop() {
      if (watchTimer) {
        clearTimeout(watchTimer);
        watchTimer = null;
      }
      try {
        fsWatch?.close();
      } catch {
        // Ignore watcher close errors
      }
    },
  };
}

function assertUiBundleReady(outDir) {
  if (!existsSync(outDir)) {
    const err = new Error(
      `UI bundle not found at ${outDir}. For a global install this is a broken package; ` +
        'from the repo run `yarn export` first.',
    );
    err.code = 'ERR_UI_MISSING';
    throw err;
  }

  // `out/BUILD_VERSION` is written by `yarn export`. A mismatch means the UI
  // bundle and the server come from different package versions.
  const buildVersionFile = join(outDir, 'BUILD_VERSION');
  if (!existsSync(buildVersionFile)) return;
  const bundleVersion = readFileSync(buildVersionFile, 'utf8').trim();
  const serverVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  if (bundleVersion && bundleVersion !== serverVersion) {
    console.warn(
      `[starbloom] UI bundle is v${bundleVersion} but the server is v${serverVersion}. ` +
        'Run `yarn export` (from the repo) or reinstall the package.',
    );
  }
}

/**
 * Creates the starbloom Express app + HTTP server for a project directory.
 * Does not listen; call the returned server's listen() or use startStarBloom().
 *
 * @param {{ projectPath: string, outDir?: string }} options
 * @returns {{ app: import('express').Express, server: import('node:http').Server, rescan: () => Promise<object>, wss: WebSocketServer, fsWatch: import('node:fs').FSWatcher | null, projectPath: string, outDir: string }}
 */
export function createStarBloomServer({ projectPath, outDir = DEFAULT_OUT_DIR }) {
  const app = express();
  const absProjectPath = resolve(projectPath);

  let cachedScan = null;
  const scanDelta = createScanDeltaTracker();
  const withConcurrencyLimit = createConcurrencyLimiter(2);
  const clients = new Set();

  const rescan = async () => {
    cachedScan = await scanProject(absProjectPath);
    const payload = JSON.stringify({ type: 'scan-updated', data: cachedScan });
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
    return cachedScan;
  };

  const watcher = createProjectWatcher(absProjectPath, () => {
    rescan().catch(() => {
      // A transient read error during a rescan must not crash the server.
    });
  });

  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
  });

  registerWorkspaceRoutes(app, {
    absProjectPath,
    getCachedScan: () => cachedScan,
    rescan,
    isJsonRequest,
    isSameOriginRequest,
  });
  registerGitRoutes(app, {
    absProjectPath,
    scanDelta,
    withConcurrencyLimit,
    isJsonRequest,
    isSameOriginRequest,
  });
  registerVideoRoutes(app, {
    isSameOriginRequest,
    isVideoUploadRequest,
    isJsonRequest,
  });
  registerDiagnosticsRoutes(app, {
    absProjectPath,
    withConcurrencyLimit,
  });

  assertUiBundleReady(outDir);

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
    // another site before the socket is upgraded.
    if (!isSameOriginRequest(request.headers)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  server.on('close', () => {
    watcher.stop();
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

  return {
    app,
    server,
    rescan,
    wss,
    fsWatch: watcher.fsWatch,
    stopWatcher: watcher.stop,
    projectPath: absProjectPath,
    outDir,
  };
}

/**
 * Creates and starts the server on a free port (from 3042).
 *
 * @param {{ projectPath: string, port?: number, outDir?: string }} options
 * @returns {Promise<{ url: string, port: number, server: import('node:http').Server, rescan: () => Promise<object>, wss: WebSocketServer, fsWatch: import('node:fs').FSWatcher | null, projectPath: string, outDir: string }>}
 */
export async function startStarBloom({ projectPath, port, outDir }) {
  const starbloom = createStarBloomServer({ projectPath, outDir });
  const disposeResources = () => {
    try {
      starbloom.stopWatcher?.();
    } catch {
      // Ignore watcher close errors
    }
    try {
      starbloom.wss?.close();
    } catch {
      // Ignore ws close errors
    }
  };

  let foundPort;
  try {
    foundPort = port ?? (await findPort(PORT_START));
  } catch (err) {
    disposeResources();
    throw err;
  }

  return new Promise((resolvePromise, reject) => {
    starbloom.server.once('error', (err) => {
      disposeResources();
      reject(err);
    });
    starbloom.server.listen(foundPort, HOST, () => {
      const address = starbloom.server.address();
      const actualPort = typeof address === 'object' && address ? address.port : foundPort;
      resolvePromise({
        url: `http://${HOST}:${actualPort}`,
        port: actualPort,
        server: starbloom.server,
        rescan: starbloom.rescan,
        wss: starbloom.wss,
        fsWatch: starbloom.fsWatch,
        projectPath: starbloom.projectPath,
        outDir: starbloom.outDir,
      });
    });
  });
}
