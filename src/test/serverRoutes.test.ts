// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { WebSocket as WsClient } from 'ws';
import { createStarBloomServer, startStarBloom } from '../../server/index.mjs';

const hasGit = (() => {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

const git = (dir: string, ...args: string[]) =>
  execFileSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();

/**
 * Builds a throwaway Node project with one commit, plus a fake `out/` bundle so
 * `createStarBloomServer` does not throw ERR_UI_MISSING. Nothing here touches the
 * host repository or the real `out/` directory.
 */
function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'starbloom-routes-'));
  const projectPath = join(root, 'project');
  const outDir = join(root, 'out');

  mkdirSync(join(projectPath, 'src'), { recursive: true });
  mkdirSync(outDir, { recursive: true });

  writeFileSync(
    join(projectPath, 'package.json'),
    JSON.stringify(
      {
        name: 'fixture-app',
        version: '1.0.0',
        scripts: { build: 'echo build', test: 'echo test' },
        dependencies: { express: '^4.19.0' },
        devDependencies: { vitest: '^1.6.1' },
      },
      null,
      2,
    ),
  );
  writeFileSync(join(projectPath, 'src', 'index.ts'), 'export const value = 1;\n');

  writeFileSync(join(outDir, 'index.html'), '<!doctype html><html><body>starbloom-ui</body></html>');
  writeFileSync(join(outDir, '404.html'), '<!doctype html><html><body>not-found-page</body></html>');

  git(projectPath, 'init', '-q');
  git(projectPath, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  git(projectPath, 'config', 'user.name', 'Fixture');
  git(projectPath, 'config', 'user.email', 'fixture@example.com');
  git(projectPath, 'add', '-A');
  git(projectPath, 'commit', '-q', '-m', 'initial commit');

  return { root, projectPath, outDir };
}

describe.skipIf(!hasGit)('server routes (integration)', () => {
  let fixture: ReturnType<typeof makeFixture>;
  let starbloom: ReturnType<typeof createStarBloomServer>;
  let baseUrl = '';

  beforeAll(async () => {
    fixture = makeFixture();
    starbloom = createStarBloomServer({ projectPath: fixture.projectPath, outDir: fixture.outDir });
    await new Promise<void>((resolve) => starbloom.server.listen(0, '127.0.0.1', resolve));
    const address = starbloom.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    starbloom.fsWatch?.close();
    starbloom.wss.close();
    starbloom.server.closeAllConnections?.();
    await new Promise<void>((resolve) => starbloom.server.close(() => resolve()));
    // The file watcher debounces rescans by 300 ms; let a pending one finish
    // before deleting the fixture so it does not read half-removed files.
    await new Promise((resolve) => setTimeout(resolve, 350));
    rmSync(fixture.root, { recursive: true, force: true });
  });

  it('GET /api/scan returns the scanned project graph', async () => {
    const res = await fetch(`${baseUrl}/api/scan`);
    expect(res.status).toBe(200);
    const scan = (await res.json()) as Record<string, { kind: string; label: string }>;
    expect(Object.keys(scan)).toEqual(
      expect.arrayContaining(['root', 'package.json', 'deps', 'devDeps', 'npm-scripts']),
    );
    expect(scan['deps']?.kind).toBe('group');
  });

  it('POST /api/rescan rebuilds the scan', async () => {
    const res = await fetch(`${baseUrl}/api/rescan`, { method: 'POST' });
    expect(res.status).toBe(200);
    const scan = (await res.json()) as Record<string, unknown>;
    expect(scan['root']).toBeDefined();
  });

  it('GET /api/git/branches lists the local branch', async () => {
    const res = await fetch(`${baseUrl}/api/git/branches`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { local: string[]; remote: string[] };
    expect(body.local).toContain('main');
    expect(body.remote).toEqual([]);
  });

  it('GET /api/git/status reports no upstream instead of fake counts', async () => {
    const res = await fetch(`${baseUrl}/api/git/status`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { remote: unknown; available: boolean; ahead: number; behind: number };
    expect(body.remote).toBeNull();
    expect(body.available).toBe(false);
    expect(body.ahead).toBe(0);
    expect(body.behind).toBe(0);
  });

  it('GET /api/git/scan?ref=HEAD scans the ref', async () => {
    const res = await fetch(`${baseUrl}/api/git/scan?ref=HEAD`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { scan: Record<string, unknown>; ref: string; projectPath: string };
    expect(body.ref).toBe('HEAD');
    expect(body.projectPath).toBe(fixture.projectPath);
    expect(body.scan['root']).toBeDefined();
  });

  it('GET /api/git/scan rejects a ref that looks like an option', async () => {
    const res = await fetch(`${baseUrl}/api/git/scan?ref=${encodeURIComponent('--output=/tmp/pwn')}`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('INVALID_INPUT');
  });

  it('GET /api/git/show returns committed file content as JSON', async () => {
    const res = await fetch(`${baseUrl}/api/git/show?path=package.json&ref=HEAD`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { content: string; path: string; ref: string; isImage: boolean };
    expect(body.path).toBe('package.json');
    expect(body.ref).toBe('HEAD');
    expect(body.isImage).toBe(false);
    expect(body.content).toContain('"fixture-app"');
  });

  it('GET /api/git/show rejects an invalid ref', async () => {
    const res = await fetch(`${baseUrl}/api/git/show?path=package.json&ref=${encodeURIComponent('bad..ref')}`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('INVALID_INPUT');
  });

  it('GET /api/git/timeline returns the commit history', async () => {
    const res = await fetch(`${baseUrl}/api/git/timeline`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { commits: Array<{ message: string }>; hasMore: boolean };
    expect(body.commits).toHaveLength(1);
    expect(body.commits[0]?.message).toBe('initial commit');
    expect(body.hasMore).toBe(false);
  });

  it('GET /api/git/timeline accepts ISO since/until and rejects unsafe date values', async () => {
    const okRes = await fetch(`${baseUrl}/api/git/timeline?since=2020-01-01&until=2099-12-31`);
    expect(okRes.status).toBe(200);

    const emptyFuture = await fetch(`${baseUrl}/api/git/timeline?since=2099-01-01`);
    expect(emptyFuture.status).toBe(200);
    const emptyBody = (await emptyFuture.json()) as { commits: unknown[] };
    expect(emptyBody.commits).toHaveLength(0);

    const badRes = await fetch(`${baseUrl}/api/git/timeline?since=${encodeURIComponent('--exec=evil')}`);
    expect(badRes.status).toBe(400);
    const badBody = (await badRes.json()) as { code: string };
    expect(badBody.code).toBe('INVALID_INPUT');
  });

  it('GET /api/env/toolchain returns toolchain diagnostic report', async () => {
    const res = await fetch(`${baseUrl}/api/env/toolchain`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { project: { name: string }; binaries: Record<string, unknown> };
    expect(body.project).toBeDefined();
    expect(body.binaries).toBeDefined();
  });

  it('GET /api/analysis/complexity returns complexity report', async () => {
    const res = await fetch(`${baseUrl}/api/analysis/complexity`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; summary: { filesCount: number } };
    expect(body.ok).toBe(true);
    expect(body.summary).toBeDefined();
  });

  it('POST /api/git/fetch rejects a non-JSON request', async () => {
    const res = await fetch(`${baseUrl}/api/git/fetch`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'x',
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { ok: boolean; code: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('FORBIDDEN');
  });

  it('POST /api/git/fetch rejects cross-site requests', async () => {
    const res = await fetch(`${baseUrl}/api/git/fetch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' },
      body: '{}',
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('FORBIDDEN');
  });

  it('POST /api/git/fetch explains NO_REMOTE without a 500', async () => {
    const res = await fetch(`${baseUrl}/api/git/fetch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body: '{}',
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; code: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('NO_REMOTE');
  });

  it('POST /api/file/open rejects symlinks pointing outside the project root', async () => {
    const outsideDir = mkdtempSync(join(tmpdir(), 'starbloom-outside-'));
    const outsideFile = join(outsideDir, 'secret.txt');
    const linkPath = join(fixture.projectPath, 'escape-link.txt');
    writeFileSync(outsideFile, 'secret');
    symlinkSync(outsideFile, linkPath);
    try {
      const res = await fetch(`${baseUrl}/api/file/open`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: JSON.stringify({ path: 'escape-link.txt' }),
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe('Path outside project');
    } finally {
      rmSync(linkPath, { force: true });
      rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it('serves the static UI and the 404 fallback', async () => {
    const root = await fetch(`${baseUrl}/`);
    expect(root.status).toBe(200);
    expect(await root.text()).toContain('starbloom-ui');

    const missing = await fetch(`${baseUrl}/does-not-exist`);
    expect(missing.status).toBe(404);
    expect(await missing.text()).toContain('not-found-page');
  });

  it('accepts WebSocket upgrade connection on the server and broadcasts rescan', async () => {
    const wsUrl = baseUrl.replace(/^http:/, 'ws:');
    const ws = new WsClient(`${wsUrl}/`);

    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', (err: unknown) => reject(err));
    });

    expect(ws.readyState).toBe(WsClient.OPEN);

    // Test receiving broadcast on rescan
    const messagePromise = new Promise<string>((resolve) => {
      ws.once('message', (data: { toString(): string }) => resolve(data.toString()));
    });

    await fetch(`${baseUrl}/api/rescan`, { method: 'POST' });

    const message = await messagePromise;
    expect(message).toContain('scan-updated');

    ws.close();
  });

  it('rejects a WebSocket upgrade from another origin', async () => {
    const wsUrl = baseUrl.replace(/^http:/, 'ws:');
    const ws = new WsClient(`${wsUrl}/`, { headers: { origin: 'https://evil.example' } });

    const outcome = await new Promise<string>((resolve) => {
      ws.once('open', () => resolve('open'));
      ws.once('error', () => resolve('error'));
    });

    expect(outcome).toBe('error');
    ws.terminate();
  });

  it('rejects a video export from another origin before reading the body', async () => {
    const res = await fetch(`${baseUrl}/api/video/export`, {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'video/webm' },
      body: 'not-a-video',
    });

    expect(res.status).toBe(403);
  });

  it('rejects a video export with a non-video content type', async () => {
    const res = await fetch(`${baseUrl}/api/video/export`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'not-a-video',
    });

    expect(res.status).toBe(415);
  });

  it('registers and fetches a VideoRenderSpec via /api/video/spec with same-origin & json guards', async () => {
    const crossOrigin = await fetch(`${baseUrl}/api/video/spec`, {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ source: 'project' }),
    });
    expect(crossOrigin.status).toBe(403);

    const wrongType = await fetch(`${baseUrl}/api/video/spec`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'not-json',
    });
    expect(wrongType.status).toBe(415);

    const created = await fetch(`${baseUrl}/api/video/spec`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source: 'project', preset: 'dolly', resolution: '720p', huds: { tech: false } }),
    });
    expect(created.status).toBe(200);
    const { specId, spec } = (await created.json()) as { specId: string; spec: { source: string; preset: string } };
    expect(specId).toMatch(/^spec_/);
    expect(spec.source).toBe('project');
    expect(spec.preset).toBe('dolly');

    const loaded = await fetch(`${baseUrl}/api/video/spec?id=${encodeURIComponent(specId)}`);
    expect(loaded.status).toBe(200);
    const body = (await loaded.json()) as { specId: string; spec: { resolution: string; huds: { tech: boolean } } };
    expect(body.specId).toBe(specId);
    expect(body.spec.resolution).toBe('720p');
    expect(body.spec.huds.tech).toBe(false);
  });

  it('startStarBloom({ port: 0 }) reports the port bound by the OS', async () => {
    const started = await startStarBloom({ projectPath: fixture.projectPath, port: 0, outDir: fixture.outDir });
    try {
      expect(started.port).toBeGreaterThan(0);
      expect(started.url).toBe(`http://127.0.0.1:${started.port}`);
      const res = await fetch(`${started.url}/api/scan`);
      expect(res.status).toBe(200);
    } finally {
      started.fsWatch?.close();
      started.wss.close();
      await new Promise<void>((resolve) => started.server.close(() => resolve()));
    }
  });
});

describe('StarBloom routes on a non-git project directory', () => {
  let nonGitFixture: { root: string; projectPath: string; outDir: string };
  let started: Awaited<ReturnType<typeof startStarBloom>>;

  beforeAll(async () => {
    const root = mkdtempSync(join(tmpdir(), 'starbloom-nongit-'));
    const projectPath = join(root, 'project');
    const outDir = join(root, 'out');

    mkdirSync(join(projectPath, 'src'), { recursive: true });
    mkdirSync(outDir, { recursive: true });

    writeFileSync(
      join(projectPath, 'package.json'),
      JSON.stringify(
        {
          name: 'non-git-app',
          version: '1.0.0',
          scripts: { test: 'echo test' },
          dependencies: { lodash: '^4.17.21' },
        },
        null,
        2,
      ),
    );
    writeFileSync(join(projectPath, 'src', 'index.ts'), 'export const hello = "world";\n');
    writeFileSync(join(outDir, 'index.html'), '<!doctype html><html><body>starbloom-ui</body></html>');
    writeFileSync(join(outDir, '404.html'), '<!doctype html><html><body>not-found-page</body></html>');

    nonGitFixture = { root, projectPath, outDir };
    started = await startStarBloom({ projectPath, port: 0, outDir });
  });

  afterAll(async () => {
    started.fsWatch?.close();
    started.wss.close();
    started.server.closeAllConnections?.();
    await new Promise<void>((resolve) => started.server.close(() => resolve()));
    rmSync(nonGitFixture.root, { recursive: true, force: true });
  });

  it('GET /api/git/branches returns { isGit: false, local: [], remote: [] } with 200', async () => {
    const res = await fetch(`${started.url}/api/git/branches`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { isGit: boolean; local: string[]; remote: string[] };
    expect(body.isGit).toBe(false);
    expect(body.local).toEqual([]);
    expect(body.remote).toEqual([]);
  });

  it('GET /api/git/status returns { isGit: false, ... } with 200', async () => {
    const res = await fetch(`${started.url}/api/git/status`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { isGit: boolean; remote: unknown; available: boolean };
    expect(body.isGit).toBe(false);
    expect(body.remote).toBeNull();
    expect(body.available).toBe(false);
  });

  it('GET /api/git/timeline returns { isGit: false, commits: [], hasMore: false } with 200', async () => {
    const res = await fetch(`${started.url}/api/git/timeline`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { isGit: boolean; commits: unknown[]; hasMore: boolean };
    expect(body.isGit).toBe(false);
    expect(body.commits).toEqual([]);
    expect(body.hasMore).toBe(false);
  });

  it('GET /api/git/scan scans the project using filesystem fallback', async () => {
    const res = await fetch(`${started.url}/api/git/scan?ref=HEAD`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { scan: Record<string, unknown> };
    expect(body.scan['root']).toBeDefined();
    expect(body.scan['lodash']).toBeDefined();
  });

  it('GET /api/git/show reads committed file from filesystem fallback', async () => {
    const res = await fetch(`${started.url}/api/git/show?path=package.json&ref=HEAD`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { content: string };
    expect(body.content).toContain('"non-git-app"');
  });

  it('POST /api/git/fetch returns friendly NOT_A_REPO failure', async () => {
    const res = await fetch(`${started.url}/api/git/fetch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body: '{}',
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; code: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('NOT_A_REPO');
  });
});

describe.skipIf(!hasGit)('GET /api/git/scan-diff', () => {
  let fixture: ReturnType<typeof makeFixture>;
  let starbloom: ReturnType<typeof createStarBloomServer>;
  let baseUrl = '';
  let baseSha = '';
  let secondSha = '';
  let thirdSha = '';

  const commit = (message: string) => {
    git(fixture.projectPath, 'add', '-A');
    git(fixture.projectPath, 'commit', '-q', '-m', message);
    return git(fixture.projectPath, 'rev-parse', 'HEAD').trim();
  };

  beforeAll(async () => {
    fixture = makeFixture();
    baseSha = git(fixture.projectPath, 'rev-parse', 'HEAD').trim();

    writeFileSync(join(fixture.projectPath, 'src', 'index.ts'), 'export const value = 123456;\n');
    writeFileSync(join(fixture.projectPath, 'src', 'added.ts'), 'export const added = true;\n');
    secondSha = commit('second commit');

    rmSync(join(fixture.projectPath, 'src', 'added.ts'), { force: true });
    thirdSha = commit('third commit');

    starbloom = createStarBloomServer({ projectPath: fixture.projectPath, outDir: fixture.outDir });
    await new Promise<void>((resolve) => starbloom.server.listen(0, '127.0.0.1', resolve));
    const address = starbloom.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    starbloom.fsWatch?.close();
    starbloom.wss.close();
    starbloom.server.closeAllConnections?.();
    await new Promise<void>((resolve) => starbloom.server.close(() => resolve()));
    await new Promise((resolve) => setTimeout(resolve, 350));
    rmSync(fixture.root, { recursive: true, force: true });
  });

  it('ships a delta for a commit the server already scanned', async () => {
    // Seed the base ref the way the timeline does on its first frame.
    const seeded = await fetch(`${baseUrl}/api/git/scan?ref=${baseSha}`);
    expect(seeded.status).toBe(200);

    const res = await fetch(`${baseUrl}/api/git/scan-diff?ref=${secondSha}&base=${baseSha}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      full: boolean;
      nodes?: Record<string, unknown>;
      removed?: string[];
    };

    expect(body.full).toBe(false);
    expect(body.nodes?.['src/added.ts']).toBeDefined();
    expect(body.nodes?.['src/index.ts']).toBeDefined();
    // The commit did not touch these nodes, so they must not be re-sent.
    expect(body.nodes?.['package.json']).toBeUndefined();
    expect(body.nodes?.['README.md']).toBeUndefined();
    expect(body.removed).toEqual([]);
  });

  it('falls back to a full scan when the base ref was never scanned', async () => {
    // A fresh server has no signature for `baseSha`.
    const fresh = createStarBloomServer({ projectPath: fixture.projectPath, outDir: fixture.outDir });
    await new Promise<void>((resolve) => fresh.server.listen(0, '127.0.0.1', resolve));
    const address = fresh.server.address() as AddressInfo;
    const freshUrl = `http://127.0.0.1:${address.port}`;
    try {
      const res = await fetch(`${freshUrl}/api/git/scan-diff?ref=${secondSha}&base=${baseSha}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { full: boolean; scan?: Record<string, unknown> };
      expect(body.full).toBe(true);
      expect(body.scan?.['src/added.ts']).toBeDefined();
    } finally {
      fresh.fsWatch?.close();
      fresh.wss.close();
      await new Promise<void>((resolve) => fresh.server.close(() => resolve()));
    }
  });

  it('reports removed nodes', async () => {
    const res = await fetch(`${baseUrl}/api/git/scan-diff?ref=${thirdSha}&base=${secondSha}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { full: boolean; removed?: string[] };
    expect(body.full).toBe(false);
    expect(body.removed).toContain('src/added.ts');
  });

  it('rejects an invalid base ref', async () => {
    const res = await fetch(`${baseUrl}/api/git/scan-diff?ref=HEAD&base=${encodeURIComponent('--output=/tmp/pwn')}`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('INVALID_INPUT');
  });

  it('blocks symlink path traversal in GET /api/git/show?ref=WORKTREE', async () => {
    const secretPath = join(fixture.root, 'outside-secret.txt');
    const linkPath = join(fixture.projectPath, 'escape-link.txt');
    writeFileSync(secretPath, 'top-secret');
    let created = false;
    try {
      symlinkSync(secretPath, linkPath);
      created = true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== 'EPERM') throw err;
    }
    if (!created) return;

    try {
      const res = await fetch(`${baseUrl}/api/git/show?ref=WORKTREE&path=escape-link.txt`);
      expect(res.status).toBe(400);
      const body = (await res.json()) as { code?: string };
      expect(body.code).toBe('INVALID_INPUT');
    } finally {
      rmSync(linkPath, { force: true });
      rmSync(secretPath, { force: true });
    }
  });
});
