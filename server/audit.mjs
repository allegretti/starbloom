// Security audit runner and orchestrator for Node Grove.
// Detects installed package managers and toolchain, running the most appropriate
// security audit engine (native PM -> osv-scanner -> built-in bulk advisory) with fallback.

import { execFile } from 'node:child_process';
import path from 'node:path';
import { maxSeverity, normalizeSeverity, emptyAuditReport } from './audit/common.mjs';
import { parseYarnClassicAudit } from './audit/engines/yarnClassic.mjs';
import { parseNpmAudit } from './audit/engines/npm.mjs';
import { parseYarnBerryAudit } from './audit/engines/yarnBerry.mjs';
import { parsePnpmAudit } from './audit/engines/pnpm.mjs';
import { parseBunAudit } from './audit/engines/bun.mjs';
import { parseOsvAudit } from './audit/engines/osv.mjs';
import { runBuiltinAudit } from './audit/engines/builtin.mjs';
import { detectProjectPackageManager, detectToolchain } from './toolchain.mjs';
import { loadProjectLockGraph } from './lockfile/index.mjs';

export { maxSeverity, normalizeSeverity };

/**
 * Legacy export for backwards compatibility with existing tests.
 * Parses raw newline-delimited JSON output from `yarn audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseAuditOutput(rawOutput) {
  return parseYarnClassicAudit(rawOutput);
}

// In-memory cache for audit results (TTL: 5 minutes), keyed by projectPath:engine
const AUDIT_CACHE_TTL_MS = 5 * 60 * 1000;
/** @type {Map<string, { report: object, timestamp: number }>} */
const auditCache = new Map();

/**
 * Executes a child process securely and returns stdout.
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 * @param {number} timeoutMs
 * @returns {Promise<{ ok: boolean, stdout: string, error?: string }>}
 */
const CMD_WRAPPED_BINS = new Set(['npm', 'yarn', 'pnpm', 'npx']);

function spawnAuditProcess(command, args, cwd, timeoutMs) {
  return new Promise((resolve) => {
    const useCmd = process.platform === 'win32' && CMD_WRAPPED_BINS.has(command);
    const bin = useCmd && !command.endsWith('.cmd') ? `${command}.cmd` : command;

    execFile(
      bin,
      args,
      {
        cwd,
        timeout: timeoutMs,
        maxBuffer: 30 * 1024 * 1024, // 30MB buffer
        shell: useCmd,
      },
      (error, stdout) => {
        // Many audit tools exit with 1 or non-zero when vulnerabilities are found; that is expected output.
        if (error && error.code === 'ENOENT') {
          return resolve({ ok: false, stdout: '', error: `${command} binary not found on system PATH` });
        }
        if (error && error.killed) {
          return resolve({ ok: false, stdout: '', error: `Audit timed out after ${timeoutMs}ms` });
        }
        resolve({ ok: true, stdout: stdout || '' });
      },
    );
  });
}

/**
 * Executes security audit in projectPath and returns structured report.
 * @param {object} [options]
 * @param {string} [options.projectPath]
 * @param {boolean} [options.fresh=false]
 * @param {'auto'|'npm'|'yarn'|'pnpm'|'bun'|'osv'|'builtin'} [options.engine='auto']
 * @param {number} [options.timeoutMs=30000]
 * @returns {Promise<object>}
 */
export async function runAudit({
  projectPath = process.cwd(),
  fresh = false,
  engine = 'auto',
  timeoutMs = 30000,
} = {}) {
  const cacheKey = `${projectPath}:${engine}`;
  const now = Date.now();
  const cached = auditCache.get(cacheKey);
  if (!fresh && cached && now - cached.timestamp < AUDIT_CACHE_TTL_MS) {
    return cached.report;
  }

  const toolchain = await detectToolchain(projectPath);
  const pmInfo = toolchain.project;
  const binaries = toolchain.binaries;
  const skippedEngines = [];

  let chosenEngine = engine;
  if (chosenEngine === 'auto') {
    if (pmInfo.name === 'yarn' && binaries['yarn']?.available) {
      chosenEngine = pmInfo.isBerry ? 'yarnBerry' : 'yarnClassic';
    } else if (pmInfo.name === 'pnpm' && binaries['pnpm']?.available) {
      chosenEngine = 'pnpm';
    } else if (pmInfo.name === 'bun' && binaries['bun']?.available) {
      chosenEngine = 'bun';
    } else if (pmInfo.name === 'npm' && binaries['npm']?.available) {
      chosenEngine = 'npm';
    } else if (binaries['osv-scanner']?.available && pmInfo.lockfile) {
      chosenEngine = 'osv';
    } else {
      chosenEngine = 'builtin';
    }
  }

  let report = null;

  // Execute chosen engine with fallback to builtin
  if (chosenEngine === 'yarnClassic' || chosenEngine === 'yarn') {
    const res = await spawnAuditProcess('yarn', ['audit', '--json'], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      report = parseYarnClassicAudit(res.stdout);
      report.engine = { name: 'yarn', version: binaries['yarn']?.version, reason: 'Yarn Classic native audit' };
    } else {
      skippedEngines.push({ name: 'yarn', reason: res.error || 'Execution failed' });
    }
  } else if (chosenEngine === 'yarnBerry') {
    const res = await spawnAuditProcess('yarn', ['npm', 'audit', '--json', '--all', '--recursive'], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      report = parseYarnBerryAudit(res.stdout);
      report.engine = { name: 'yarn-berry', version: binaries['yarn']?.version, reason: 'Yarn Berry native audit' };
    } else {
      skippedEngines.push({ name: 'yarnBerry', reason: res.error || 'Execution failed' });
    }
  } else if (chosenEngine === 'pnpm') {
    const res = await spawnAuditProcess('pnpm', ['audit', '--json'], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      report = parsePnpmAudit(res.stdout);
      report.engine = { name: 'pnpm', version: binaries['pnpm']?.version, reason: 'pnpm native audit' };
    } else {
      skippedEngines.push({ name: 'pnpm', reason: res.error || 'Execution failed' });
    }
  } else if (chosenEngine === 'bun') {
    const res = await spawnAuditProcess('bun', ['audit', '--json'], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      report = parseBunAudit(res.stdout);
      report.engine = { name: 'bun', version: binaries['bun']?.version, reason: 'bun native audit' };
    } else {
      skippedEngines.push({ name: 'bun', reason: res.error || 'Execution failed' });
    }
  } else if (chosenEngine === 'npm') {
    const res = await spawnAuditProcess('npm', ['audit', '--json'], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      report = parseNpmAudit(res.stdout);
      report.engine = { name: 'npm', version: binaries['npm']?.version, reason: 'npm native audit' };
    } else {
      skippedEngines.push({ name: 'npm', reason: res.error || 'Execution failed' });
    }
  } else if (chosenEngine === 'osv') {
    const lockfilePath = pmInfo.lockfile ? path.join(projectPath, pmInfo.lockfile) : '';
    const res = await spawnAuditProcess('osv-scanner', ['scan', 'source', '--format', 'json', '-L', lockfilePath], projectPath, timeoutMs);
    if (res.ok && res.stdout) {
      const lockGraph = loadProjectLockGraph(projectPath);
      report = parseOsvAudit(res.stdout, { topLevelParents: lockGraph.topLevelParents });
      report.engine = { name: 'osv-scanner', version: binaries['osv-scanner']?.version, reason: 'Google OSV scanner' };
    } else {
      skippedEngines.push({ name: 'osv-scanner', reason: res.error || 'Execution failed' });
    }
  }

  // Fallback to built-in lockfile auditor if native engine was skipped or failed
  if (!report) {
    report = await runBuiltinAudit(projectPath, { timeoutMs });
    report.engine = { name: 'builtin', reason: 'Built-in lockfile registry auditor' };
  }

  if (skippedEngines.length > 0) {
    report.skippedEngines = skippedEngines;
  }

  auditCache.set(cacheKey, { report, timestamp: now });
  return report;
}

/**
 * Resets the in-memory audit cache. Useful for unit testing.
 */
export function clearAuditCache() {
  auditCache.clear();
}
