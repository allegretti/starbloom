import express from 'express';
import { existsSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { execFile } from 'node:child_process';
import open from 'open';
import { isSafePath } from '../git.mjs';
import { getPackageInfo, isSafePackageName } from '../packageInfo.mjs';
import { isSafeScriptName, runProjectScript } from '../scriptRunner.mjs';

/** Registers workspace scan, file open, package metadata and script runner routes. */
export function registerWorkspaceRoutes(
  app,
  { absProjectPath, getCachedScan, rescan, isJsonRequest, isSameOriginRequest },
) {
  app.get('/api/scan', async (_req, res) => {
    try {
      const data = getCachedScan() ?? (await rescan());
      res.json(data);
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
}
