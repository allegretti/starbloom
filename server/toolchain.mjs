// Toolchain detection engine for Node Grove.
// Probes project package manager declarations, lockfiles, and installed system binaries.

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Cache for probed system binaries to avoid repeated process spawns.
 * @type {Map<string, { version: string | null, available: boolean, checkedAt: number }>}
 */
const binaryCache = new Map();
const BINARY_CACHE_TTL_MS = 60 * 1000;

const CMD_WRAPPED_BINS = new Set(['npm', 'yarn', 'pnpm', 'npx']);

/**
 * Probes a CLI binary on the host machine to check availability and version.
 * @param {string} binaryName
 * @param {object} [options]
 * @param {number} [options.timeoutMs=3000]
 * @param {boolean} [options.fresh=false]
 * @returns {Promise<{ available: boolean, version: string | null }>}
 */
export async function probeBinary(binaryName, { timeoutMs = 3000, fresh = false } = {}) {
  const cached = binaryCache.get(binaryName);
  const now = Date.now();
  if (!fresh && cached && now - cached.checkedAt < BINARY_CACHE_TTL_MS) {
    return { available: cached.available, version: cached.version };
  }

  const useCmd = process.platform === 'win32' && CMD_WRAPPED_BINS.has(binaryName);
  const bin = useCmd && !binaryName.endsWith('.cmd') ? `${binaryName}.cmd` : binaryName;

  return new Promise((resolve) => {
    execFile(
      bin,
      ['--version'],
      {
        timeout: timeoutMs,
        shell: useCmd,
      },
      (error, stdout) => {
        if (error) {
          const result = { available: false, version: null, checkedAt: now };
          binaryCache.set(binaryName, result);
          return resolve({ available: false, version: null });
        }

        const raw = String(stdout || '').trim();
        // Parse semver or first line from output
        const match = raw.match(/\bv?(\d+\.\d+\.\d+[^\s]*)/);
        const version = match ? match[1] : (raw.split('\n')[0]?.trim() || null);
        const result = { available: true, version, checkedAt: now };
        binaryCache.set(binaryName, result);
        resolve({ available: true, version });
      },
    );
  });
}

/**
 * Detects the package manager used by the project at projectPath.
 * Checks package.json packageManager, lockfiles, and conventions.
 * @param {string} projectPath
 * @returns {{ name: 'npm' | 'yarn' | 'pnpm' | 'bun' | 'unknown', version: string | null, isBerry: boolean, lockfile: string | null, source: 'packageManager' | 'lockfile' | 'fallback' }}
 */
export function detectProjectPackageManager(projectPath = process.cwd()) {
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const raw = fs.readFileSync(pkgPath, 'utf8');
      const pkg = JSON.parse(raw);
      if (typeof pkg.packageManager === 'string' && pkg.packageManager.trim()) {
        const parts = pkg.packageManager.trim().split('@');
        const name = parts[0]?.toLowerCase();
        const version = parts[1] || null;
        if (name === 'npm' || name === 'yarn' || name === 'pnpm' || name === 'bun') {
          const isBerry = name === 'yarn' && Boolean(version && !version.startsWith('1.'));
          // Check associated lockfile if exists
          let lockfile = null;
          if (name === 'yarn' && fs.existsSync(path.join(projectPath, 'yarn.lock'))) lockfile = 'yarn.lock';
          else if (name === 'pnpm' && fs.existsSync(path.join(projectPath, 'pnpm-lock.yaml'))) lockfile = 'pnpm-lock.yaml';
          else if (name === 'bun' && (fs.existsSync(path.join(projectPath, 'bun.lock')) || fs.existsSync(path.join(projectPath, 'bun.lockb')))) {
            lockfile = fs.existsSync(path.join(projectPath, 'bun.lock')) ? 'bun.lock' : 'bun.lockb';
          } else if (name === 'npm' && fs.existsSync(path.join(projectPath, 'package-lock.json'))) lockfile = 'package-lock.json';

          return {
            name,
            version,
            isBerry,
            lockfile,
            source: 'packageManager',
          };
        }
      }
    } catch {
      // Ignore JSON parse errors and continue to lockfile check
    }
  }

  // Lockfile check in order of specificity
  const bunLock = path.join(projectPath, 'bun.lock');
  const bunLockb = path.join(projectPath, 'bun.lockb');
  if (fs.existsSync(bunLock)) {
    return { name: 'bun', version: null, isBerry: false, lockfile: 'bun.lock', source: 'lockfile' };
  }
  if (fs.existsSync(bunLockb)) {
    return { name: 'bun', version: null, isBerry: false, lockfile: 'bun.lockb', source: 'lockfile' };
  }

  const pnpmLock = path.join(projectPath, 'pnpm-lock.yaml');
  if (fs.existsSync(pnpmLock)) {
    return { name: 'pnpm', version: null, isBerry: false, lockfile: 'pnpm-lock.yaml', source: 'lockfile' };
  }

  const yarnLock = path.join(projectPath, 'yarn.lock');
  if (fs.existsSync(yarnLock)) {
    let isBerry = false;
    try {
      const header = fs.readFileSync(yarnLock, 'utf8').slice(0, 500);
      isBerry = header.includes('__metadata') || header.includes('yarnPath:');
    } catch {
      // Default to classic if unreadable
    }
    return { name: 'yarn', version: null, isBerry, lockfile: 'yarn.lock', source: 'lockfile' };
  }

  const npmLock = path.join(projectPath, 'package-lock.json');
  if (fs.existsSync(npmLock)) {
    return { name: 'npm', version: null, isBerry: false, lockfile: 'package-lock.json', source: 'lockfile' };
  }

  const shrinkwrap = path.join(projectPath, 'npm-shrinkwrap.json');
  if (fs.existsSync(shrinkwrap)) {
    return { name: 'npm', version: null, isBerry: false, lockfile: 'npm-shrinkwrap.json', source: 'lockfile' };
  }

  return { name: 'unknown', version: null, isBerry: false, lockfile: null, source: 'fallback' };
}

/**
 * Complete environment toolchain inspection: detected project PM + probed system binaries.
 * @param {string} projectPath
 * @param {object} [options]
 * @param {boolean} [options.fresh=false]
 * @returns {Promise<object>}
 */
export async function detectToolchain(projectPath = process.cwd(), { fresh = false } = {}) {
  const project = detectProjectPackageManager(projectPath);

  const binariesToProbe = ['npm', 'yarn', 'pnpm', 'bun', 'osv-scanner'];
  const binaryResults = await Promise.all(
    binariesToProbe.map(async (name) => {
      const info = await probeBinary(name, { fresh });
      return [name, info];
    }),
  );

  const binaries = Object.fromEntries(binaryResults);

  return {
    project,
    binaries,
    timestamp: Date.now(),
  };
}

/**
 * Resets probe cache. Useful for unit tests.
 */
export function clearBinaryCache() {
  binaryCache.clear();
}
