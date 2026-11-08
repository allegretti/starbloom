// Unified lockfile reader and normalized dependency graph constructor.
// Supports npm, yarn (v1 & berry), pnpm, and bun lockfiles.

import fs from 'node:fs';
import path from 'node:path';
import { detectProjectPackageManager } from '../toolchain.mjs';
import { parseNpmLockfile } from './npm.mjs';
import { parseYarnClassicLockfile } from './yarnClassic.mjs';
import { parseYarnBerryLockfile } from './yarnBerry.mjs';
import { parsePnpmLockfile } from './pnpm.mjs';
import { parseBunLockfile } from './bun.mjs';

/**
 * Computes direct parent dependencies for each package in the graph.
 * @param {Map<string, { name: string, version: string, dependencies: string[] }>} packages
 * @param {Set<string>} directDeps
 * @returns {Map<string, Set<string>>} map of packageName -> Set of direct parent names
 */
export function computeTopLevelParents(packages, directDeps) {
  /** @type {Map<string, Set<string>>} */
  const topLevelParents = new Map();

  // Create name -> [packages with that name] index
  /** @type {Map<string, Array<{ name: string, version: string, dependencies: string[] }>>} */
  const nameToPkgs = new Map();
  for (const pkg of packages.values()) {
    const list = nameToPkgs.get(pkg.name) || [];
    list.push(pkg);
    nameToPkgs.set(pkg.name, list);
  }

  // BFS from each direct dependency
  for (const rootDep of directDeps) {
    const queue = [rootDep];
    const visited = new Set([rootDep]);

    while (queue.length > 0) {
      const currentName = queue.shift();
      if (!currentName) continue;

      const candidates = nameToPkgs.get(currentName) || [];
      for (const candidate of candidates) {
        for (const childName of candidate.dependencies) {
          if (!topLevelParents.has(childName)) {
            topLevelParents.set(childName, new Set());
          }
          topLevelParents.get(childName).add(rootDep);

          if (!visited.has(childName)) {
            visited.add(childName);
            queue.push(childName);
          }
        }
      }
    }
  }

  return topLevelParents;
}

/**
 * Reads and parses the project's lockfile, computing direct dependencies and parent relationships.
 * @param {string} projectPath
 * @returns {{ ok: boolean, error?: string, pm: string, lockfile: string | null, packages: Map<string, { name: string, version: string, dependencies: string[] }>, directDependencies: Set<string>, topLevelParents: Map<string, Set<string>> }}
 */
export function loadProjectLockGraph(projectPath = process.cwd()) {
  const pmInfo = detectProjectPackageManager(projectPath);

  // Read direct dependencies from package.json first
  const directDeps = new Set();
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const raw = fs.readFileSync(pkgPath, 'utf8');
      const pkg = JSON.parse(raw);
      for (const d of Object.keys(pkg.dependencies || {})) directDeps.add(d);
      for (const d of Object.keys(pkg.devDependencies || {})) directDeps.add(d);
      for (const d of Object.keys(pkg.optionalDependencies || {})) directDeps.add(d);
    } catch {
      // Continue with empty directDeps
    }
  }

  if (!pmInfo.lockfile) {
    return {
      ok: false,
      error: 'No lockfile found in project',
      pm: pmInfo.name,
      lockfile: null,
      packages: new Map(),
      directDependencies: directDeps,
      topLevelParents: new Map(),
    };
  }

  const lockfilePath = path.join(projectPath, pmInfo.lockfile);
  if (!fs.existsSync(lockfilePath)) {
    return {
      ok: false,
      error: `Lockfile ${pmInfo.lockfile} not found on disk`,
      pm: pmInfo.name,
      lockfile: pmInfo.lockfile,
      packages: new Map(),
      directDependencies: directDeps,
      topLevelParents: new Map(),
    };
  }

  // Handle binary bun.lockb
  if (pmInfo.lockfile === 'bun.lockb') {
    return {
      ok: false,
      error: 'Binary bun.lockb cannot be parsed offline. Upgrade to text-based bun.lock with `bun install`.',
      pm: 'bun',
      lockfile: 'bun.lockb',
      packages: new Map(),
      directDependencies: directDeps,
      topLevelParents: new Map(),
    };
  }

  let content;
  try {
    content = fs.readFileSync(lockfilePath, 'utf8');
  } catch (err) {
    return {
      ok: false,
      error: `Failed to read lockfile: ${err.message}`,
      pm: pmInfo.name,
      lockfile: pmInfo.lockfile,
      packages: new Map(),
      directDependencies: directDeps,
      topLevelParents: new Map(),
    };
  }

  let parsed = { directDeps: new Set(), packages: new Map() };

  if (pmInfo.lockfile === 'package-lock.json' || pmInfo.lockfile === 'npm-shrinkwrap.json') {
    parsed = parseNpmLockfile(content);
  } else if (pmInfo.lockfile === 'yarn.lock') {
    if (pmInfo.isBerry) {
      parsed = parseYarnBerryLockfile(content);
    } else {
      parsed = parseYarnClassicLockfile(content);
    }
  } else if (pmInfo.lockfile === 'pnpm-lock.yaml') {
    parsed = parsePnpmLockfile(content);
  } else if (pmInfo.lockfile === 'bun.lock') {
    parsed = parseBunLockfile(content);
  }

  // Merge direct dependencies
  for (const dep of parsed.directDeps) {
    directDeps.add(dep);
  }

  // Compute top-level parents
  const topLevelParents = computeTopLevelParents(parsed.packages, directDeps);

  return {
    ok: true,
    pm: pmInfo.name,
    lockfile: pmInfo.lockfile,
    packages: parsed.packages,
    directDependencies: directDeps,
    topLevelParents,
  };
}
