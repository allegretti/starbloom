// node-garden server: serves the static UI (out/) and a /api/scan endpoint
// that scans the target project at runtime. Usable programmatically or via
// bin/nodegarden.mjs.

import express from 'express';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { scanProject } from '../scripts/scanProject.mjs';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT_DIR = join(packageRoot, 'out');
const PORT_START = 3042;
const PORT_MAX_TRIES = 20;

/**
 * Finds the first free port starting at `start`.
 */
function findPort(start = PORT_START, host = '0.0.0.0') {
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
 * Creates the node-garden Express app + HTTP server for a project directory.
 * Does not listen; call the returned server's listen() or use startGarden().
 *
 * @param {{ projectPath: string, outDir?: string }} options
 * @returns {{ app: import('express').Express, server: import('node:http').Server, rescan: () => object }}
 */
export function createGardenServer({ projectPath, outDir = DEFAULT_OUT_DIR }) {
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
export async function startGarden({ projectPath, port, outDir }) {
  const garden = createGardenServer({ projectPath, outDir });
  const foundPort = port ?? (await findPort(PORT_START));

  return new Promise((resolvePromise, reject) => {
    garden.server.once('error', reject);
    garden.server.listen(foundPort, () => {
      resolvePromise({
        url: `http://localhost:${foundPort}`,
        port: foundPort,
        server: garden.server,
        rescan: garden.rescan,
        projectPath: garden.projectPath,
      });
    });
  });
}
