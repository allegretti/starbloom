// Outdated dependencies detector and parser for Node Grove.
// Runs `npm outdated --json` via execFile and parses the output into
// structured package updates, categorized by major, minor, and patch releases.

import { execFile } from 'node:child_process';

/**
 * Classifies the update type between current and latest versions.
 * @param {string} current
 * @param {string} latest
 * @returns {'major' | 'minor' | 'patch'}
 */
export function classifyUpdate(current, latest) {
  if (!current || !latest) return 'patch';

  const cleanCurr = String(current).replace(/^[^0-9]*/, '');
  const cleanLat = String(latest).replace(/^[^0-9]*/, '');

  const currParts = cleanCurr.split('.').map((p) => parseInt(p, 10) || 0);
  const latParts = cleanLat.split('.').map((p) => parseInt(p, 10) || 0);

  const currMaj = currParts[0] ?? 0;
  const latMaj = latParts[0] ?? 0;
  if (latMaj > currMaj) return 'major';

  const currMin = currParts[1] ?? 0;
  const latMin = latParts[1] ?? 0;
  if (latMin > currMin) return 'minor';

  return 'patch';
}

/**
 * Parses raw JSON output from `npm outdated --json`.
 * @param {string} rawOutput
 * @returns {object} structured outdated report
 */
export function parseOutdatedOutput(rawOutput) {
  const summary = {
    major: 0,
    minor: 0,
    patch: 0,
    total: 0,
  };

  /** @type {Record<string, object>} */
  const packages = {};

  const trimmed = (rawOutput || '').trim();
  if (!trimmed) {
    return {
      ok: true,
      summary,
      packages,
      timestamp: Date.now(),
    };
  }

  let data;
  try {
    data = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `Failed to parse outdated output: ${err.message}`,
      summary,
      packages,
      timestamp: Date.now(),
    };
  }

  if (typeof data !== 'object' || data === null) {
    return {
      ok: true,
      summary,
      packages,
      timestamp: Date.now(),
    };
  }

  for (const [name, info] of Object.entries(data)) {
    if (!info || typeof info !== 'object') continue;

    const current = info.current || 'unknown';
    const wanted = info.wanted || current;
    const latest = info.latest || wanted;
    const updateType = classifyUpdate(current, latest);

    summary[updateType]++;
    summary.total++;

    packages[name] = {
      packageName: name,
      current,
      wanted,
      latest,
      updateType,
      dependent: info.dependent || undefined,
      location: info.location || undefined,
    };
  }

  return {
    ok: true,
    summary,
    packages,
    timestamp: Date.now(),
  };
}

// In-memory cache for outdated results (TTL: 5 minutes)
const OUTDATED_CACHE_TTL_MS = 5 * 60 * 1000;
/** @type {{ report: object, timestamp: number } | null} */
let cachedOutdated = null;

/**
 * Executes `npm outdated --json` in projectPath and returns structured report.
 * @param {object} options
 * @param {string} [options.projectPath]
 * @param {boolean} [options.fresh=false]
 * @param {number} [options.timeoutMs=30000]
 * @returns {Promise<object>}
 */
export async function runOutdated({ projectPath = process.cwd(), fresh = false, timeoutMs = 30000 } = {}) {
  const now = Date.now();
  if (!fresh && cachedOutdated && now - cachedOutdated.timestamp < OUTDATED_CACHE_TTL_MS) {
    return cachedOutdated.report;
  }

  return new Promise((resolve) => {
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

    execFile(
      npmBin,
      ['outdated', '--json'],
      {
        cwd: projectPath,
        timeout: timeoutMs,
        maxBuffer: 10 * 1024 * 1024,
        shell: process.platform === 'win32',
      },
      (error, stdout) => {
        // npm outdated exits with 1 when outdated packages are present; that is expected behavior
        if (error && error.code === 'ENOENT') {
          return resolve({
            ok: false,
            error: 'npm binary not found on system PATH',
            summary: { major: 0, minor: 0, patch: 0, total: 0 },
            packages: {},
            timestamp: now,
          });
        }

        if (error && error.killed) {
          return resolve({
            ok: false,
            error: `Outdated check timed out after ${timeoutMs}ms`,
            summary: { major: 0, minor: 0, patch: 0, total: 0 },
            packages: {},
            timestamp: now,
          });
        }

        try {
          const report = parseOutdatedOutput(stdout || '{}');
          cachedOutdated = { report, timestamp: now };
          resolve(report);
        } catch (parseErr) {
          resolve({
            ok: false,
            error: `Failed to parse outdated output: ${parseErr.message}`,
            summary: { major: 0, minor: 0, patch: 0, total: 0 },
            packages: {},
            timestamp: now,
          });
        }
      },
    );
  });
}

/**
 * Resets the in-memory outdated cache. Useful for unit testing.
 */
export function clearOutdatedCache() {
  cachedOutdated = null;
}

