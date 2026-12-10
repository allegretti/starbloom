#!/usr/bin/env node
/**
 * Headless draw-call measurement for StarBloom.
 *
 * Drives a local Chrome through the DevTools Protocol (no Playwright/Puppeteer),
 * opens `?perf=1`, waits for the starbloom to settle and reports real
 * `gl.info.render.calls` from `window.__starbloomPerf`.
 *
 * Requirements:
 *   - the dev server must already be running (`yarn dev`);
 *   - Chrome/Chromium must be installed (or pass `--chrome <path>`).
 *
 * Usage:
 *   node scripts/measure-draw-calls.mjs http://localhost:3000/?perf=1
 *   node scripts/measure-draw-calls.mjs --ab http://localhost:3000/
 *   node scripts/measure-draw-calls.mjs --instancing=off http://localhost:3000/
 *   node scripts/measure-draw-calls.mjs http://localhost:3000/ --samples 8
 *
 * Options:
 *   --ab                 measure instancing on/off and print the delta
 *   --instancing=off     force the pre-instancing baseline (single arm)
 *   --samples <n>        samples to collect per arm (default 6)
 *   --wait-ms <n>        max time to wait for the tree to settle (default 120000)
 *   --debug-port <n>     Chrome DevTools port (default 9222)
 *   --chrome <path>      Chrome/Chromium binary (or set CHROME_PATH)
 *
 * It always injects the fixed measurement settings from docs/PERFORMANCE.md, so
 * both arms stay comparable. Exit code 0 means data was collected.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const DEFAULT_SETTINGS = {
  autoQuality: false,
  assemblyDelay: 0,
  assemblyBatchSize: 80,
  fastPhysics: true,
  labelMode: 'proximity',
  starCount: 1000,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseArgs(argv) {
  const options = {
    url: null,
    ab: false,
    instancingOff: false,
    samples: 6,
    waitMs: 120_000,
    debugPort: 9222,
    chromePath: process.env.CHROME_PATH || null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      const value = argv[i];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      return value;
    };

    if (arg === '--ab') options.ab = true;
    else if (arg === '--instancing=off') options.instancingOff = true;
    else if (arg === '--samples') options.samples = Number(next());
    else if (arg === '--wait-ms') options.waitMs = Number(next());
    else if (arg === '--debug-port') options.debugPort = Number(next());
    else if (arg === '--chrome') options.chromePath = next();
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    else if (!options.url) options.url = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }

  return options;
}

function fail(message) {
  console.error(`[measure] ${message}`);
  process.exit(1);
}

function resolveChrome(explicitPath) {
  const candidates = [
    explicitPath,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);

  const found = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    fail('Chrome not found. Install Chrome/Chromium or pass --chrome <path> (or set CHROME_PATH).');
  }
  return found;
}

function normalizeUrl(input, { instancingOff }) {
  const withProtocol = input.includes('://')
    ? input
    : `http://localhost:3000${input.startsWith('/') ? '' : '/'}${input}`;
  const url = new URL(withProtocol);

  if (!url.searchParams.has('perf')) url.searchParams.set('perf', '1');
  if (instancingOff) url.searchParams.set('instancing', 'off');
  else url.searchParams.delete('instancing');

  return url.toString();
}

async function waitForChrome(port, timeoutMs = 15_000) {
  const started = Date.now();
  let lastError = null;

  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(`http://localhost:${port}/json/version`);
      if (response.ok) return response.json();
    } catch (error) {
      lastError = error;
    }
    await sleep(400);
  }

  throw new Error(
    `Chrome DevTools did not answer on port ${port}${lastError ? ` (${lastError.message})` : ''}.`,
  );
}

/**
 * Refuse to touch a port we do not own. A previous DevTools session — or the
 * user's own Chrome — may be listening there; connecting to it would navigate
 * their browser and abandon it afterwards. A busy port is an error, never an
 * invitation.
 */
async function assertPortFree(port) {
  const listening = await new Promise((resolve) => {
    const socket = net.createConnection({ host: 'localhost', port });
    const finish = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(800);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });

  if (listening) {
    fail(
      `Port ${port} is already in use (your browser or another DevTools session). ` +
        'Close it or pick another port with --debug-port <n>.',
    );
  }
}

async function devtools(port, pathname, init) {
  const response = await fetch(`http://localhost:${port}${pathname}`, init);
  const text = await response.text();
  if (!response.ok) throw new Error(`${pathname} -> ${response.status} ${text}`);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Minimal CDP client over a single page target. */
class CdpSession {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.errors = [];
    this.crashed = false;

    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
        return;
      }
      if (message.method === 'Inspector.targetCrashed') this.crashed = true;
      if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(message.params?.exceptionDetails?.text ?? 'exception');
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params?.type === 'error') {
        const text = (message.params.args ?? [])
          .map((arg) => arg.value ?? arg.description ?? '')
          .join(' ');
        this.errors.push(text);
      }
    });
  }

  static async connect(webSocketUrl) {
    const socket = new WebSocket(webSocketUrl);
    await new Promise((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    return new CdpSession(socket);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = (this.nextId += 1);
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result?.exceptionDetails) return null;
    return result?.result?.value;
  }

  close() {
    this.socket.close();
  }
}

async function measureArm({ port, url, samples, waitMs }) {
  const target = await devtools(port, '/json/new?about:blank', { method: 'PUT' });
  if (!target?.webSocketDebuggerUrl) throw new Error('Could not create a Chrome target');

  const session = await CdpSession.connect(target.webSocketDebuggerUrl);
  session.send('Runtime.enable').catch(() => undefined);
  session.send('Page.enable').catch(() => undefined);
  session.send('Inspector.enable').catch(() => undefined);

  try {
    await session.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { localStorage.setItem('starbloom:settings:v1', ${JSON.stringify(
        JSON.stringify(DEFAULT_SETTINGS),
      )}); } catch (error) {}`,
    });

    await session.send('Page.navigate', { url });

    const started = Date.now();
    let last = null;
    let lastNodes = -1;
    let stableCount = 0;
    const collected = [];

    while (Date.now() - started < waitMs && !session.crashed) {
      await sleep(1000);
      const raw = await session.evaluate('JSON.stringify(window.__starbloomPerf || null)');
      if (!raw || raw === 'null') continue;

      const snapshot = JSON.parse(raw);
      last = snapshot;

      if (snapshot.nodes === lastNodes) stableCount += 1;
      else {
        lastNodes = snapshot.nodes;
        stableCount = 0;
      }

      if (stableCount >= 3 || collected.length > 0) collected.push(snapshot);
      if (collected.length >= samples) break;
    }

    const webgl = await session.evaluate(
      `(function () {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!gl) return null;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      })()`,
    );

    return {
      ok: Boolean(last),
      url,
      webgl: webgl ?? null,
      samples: collected.length,
      snapshots: collected,
      last,
      crashed: session.crashed,
      errors: session.errors.slice(0, 5),
    };
  } finally {
    session.close();
    await devtools(port, `/json/close/${target.id}`).catch(() => undefined);
  }
}

function summarize(arm) {
  if (!arm.ok || !arm.last) return { ...arm, calls: null };
  const calls = arm.snapshots.map((snapshot) => snapshot.calls).sort((a, b) => a - b);
  const median = calls[Math.floor(calls.length / 2)];
  return {
    url: arm.url,
    webgl: arm.webgl,
    samples: arm.samples,
    calls: { min: calls[0], median, max: calls[calls.length - 1] },
    triangles: arm.last.triangles,
    meshes: arm.last.meshes,
    instancedMeshes: arm.last.instancedMeshes,
    iconGroups: arm.last.iconGroups,
    iconInstances: arm.last.iconInstances,
    nodes: arm.last.nodes,
    crashed: arm.crashed,
    errors: arm.errors,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help || !options.url) {
    console.log(
      [
        'Usage: node scripts/measure-draw-calls.mjs [options] <url>',
        '',
        '  --ab                 measure instancing on/off and print the delta',
        '  --instancing=off     force the pre-instancing baseline (single arm)',
        '  --samples <n>        samples per arm (default 6)',
        '  --wait-ms <n>        settle timeout in ms (default 120000)',
        '  --debug-port <n>     Chrome DevTools port (default 9222)',
        '  --chrome <path>      Chrome/Chromium binary (or CHROME_PATH)',
        '',
        'Example:',
        '  yarn dev',
        '  node scripts/measure-draw-calls.mjs --ab http://localhost:3000/',
      ].join('\n'),
    );
    process.exit(options.help ? 0 : 1);
  }

  const chromePath = resolveChrome(options.chromePath);
  await assertPortFree(options.debugPort);
  const profileDir = mkdtempSync(path.join(tmpdir(), 'starbloom-measure-'));
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      `--remote-debugging-port=${options.debugPort}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--window-size=1600,1000',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  const cleanup = () => {
    try {
      if (chrome.pid !== undefined && chrome.exitCode === null) chrome.kill('SIGKILL');
    } catch {
      // already gone
    }
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // best effort
    }
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('exit', cleanup);

  try {
    await waitForChrome(options.debugPort);
    await sleep(500);

    if (options.ab) {
      const baseUrl = normalizeUrl(options.url, { instancingOff: false });
      const baselineUrl = normalizeUrl(options.url, { instancingOff: true });

      console.log(`[measure] instancing ON  ${baseUrl}`);
      const on = summarize(
        await measureArm({ port: options.debugPort, url: baseUrl, samples: options.samples, waitMs: options.waitMs }),
      );
      console.log(`[measure] instancing OFF ${baselineUrl}`);
      const off = summarize(
        await measureArm({
          port: options.debugPort,
          url: baselineUrl,
          samples: options.samples,
          waitMs: options.waitMs,
        }),
      );

      const delta =
        on.calls && off.calls ? off.calls.median - on.calls.median : null;
      const percent =
        delta !== null && off.calls.median > 0 ? ((delta / off.calls.median) * 100).toFixed(1) : null;

      console.log(
        JSON.stringify(
          {
            on,
            off,
            delta: delta === null ? null : { calls: delta, percent: percent === null ? null : Number(percent) },
            trianglesIdentical: on.triangles !== null && on.triangles === off.triangles,
          },
          null,
          2,
        ),
      );

      if (!on.calls || !off.calls) process.exit(1);
      return;
    }

    const url = normalizeUrl(options.url, { instancingOff: options.instancingOff });
    console.log(`[measure] ${url}`);
    const arm = summarize(
      await measureArm({ port: options.debugPort, url, samples: options.samples, waitMs: options.waitMs }),
    );
    console.log(JSON.stringify(arm, null, 2));
    if (!arm.calls) process.exit(1);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    cleanup();
  }
}

await main();
