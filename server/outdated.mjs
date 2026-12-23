// Outdated & Deprecated dependencies detector for StarBloom.
// Queries registry metadata for direct project dependencies (like Dependabot),
// detecting outdated releases, deprecations, and abandoned packages without CLI dependencies.

import fs from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import { loadProjectLockGraph } from './lockfile/index.mjs';
import { fetchPackageMetadata } from './registryClient.mjs';

const TWO_YEARS_MS = 24 * 30 * 24 * 60 * 60 * 1000;

/** Best-effort semver parse: accepts `1.2.3`, `v1.2.3`, `^1.2.3`, `>=2 <3`. */
function toSemver(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return semver.valid(trimmed) ?? semver.valid(semver.coerce(trimmed));
}

/**
 * Classifies the update type between current and latest versions.
 * @param {string} current
 * @param {string} latest
 * @param {boolean} [isDeprecated=false]
 * @returns {'major' | 'minor' | 'patch' | 'deprecated'}
 */
export function classifyUpdate(current, latest, isDeprecated = false) {
  if (isDeprecated) return 'deprecated';

  const from = toSemver(current);
  const to = toSemver(latest);
  if (!from || !to) return 'patch';

  // A downgrade (or an equal version with different formatting) is not a major
  // upgrade just because semver.diff reports the distance in reverse.
  if (semver.gte(from, to)) return 'patch';

  const diff = semver.diff(from, to);
  if (diff === 'major' || diff === 'minor') return diff;
  if (diff === 'premajor') return 'major';
  if (diff === 'preminor') return 'minor';
  return 'patch';
}

/**
 * Parses raw JSON output from `npm outdated --json` (kept for test compatibility).
 * @param {string} rawOutput
 * @returns {object} structured outdated report
 */
export function parseOutdatedOutput(rawOutput) {
  const summary = {
    major: 0,
    minor: 0,
    patch: 0,
    deprecated: 0,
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

    if (summary[updateType] !== undefined) {
      summary[updateType]++;
    }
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

// In-memory cache for outdated results (TTL: 5 minutes), keyed by absolute projectPath
const OUTDATED_CACHE_TTL_MS = 5 * 60 * 1000;
/** @type {Map<string, { report: object, timestamp: number }>} */
const outdatedCache = new Map();

/**
 * Resolves the installed version for a direct dependency without accidentally
 * picking an older transitive copy from the lockfile graph.
 * @param {string} name
 * @param {string} declaredRange
 * @param {{ packages: Map<string, { name?: string, version?: string }> }} lockGraph
 * @param {string} [projectPath]
 * @returns {string}
 */
export function resolveInstalledVersion(name, declaredRange, lockGraph, projectPath) {
  if (projectPath) {
    try {
      const modPkgPath = path.join(projectPath, 'node_modules', ...name.split('/'), 'package.json');
      if (fs.existsSync(modPkgPath)) {
        const modPkg = JSON.parse(fs.readFileSync(modPkgPath, 'utf8'));
        const ver = typeof modPkg?.version === 'string' ? semver.valid(modPkg.version) : null;
        if (ver && (declaredRange === '*' || semver.satisfies(ver, declaredRange, { includePrerelease: true }))) {
          return ver;
        }
      }
    } catch {
      // Ignore unreadable node_modules metadata and fall back to lockfile resolution.
    }
  }

  /** @type {string[]} */
  const versions = [];
  if (lockGraph?.packages) {
    for (const pkg of lockGraph.packages.values()) {
      if (pkg?.name === name && typeof pkg.version === 'string' && pkg.version) {
        versions.push(pkg.version);
      }
    }
  }

  if (versions.length > 0) {
    try {
      const satisfied = semver.maxSatisfying(versions, declaredRange, { includePrerelease: true });
      if (satisfied) return satisfied;
    } catch {
      // Invalid semver range; fall back to highest version below.
    }

    const validVersions = versions.filter((v) => semver.valid(v)).sort(semver.rcompare);
    if (validVersions.length > 0) return validVersions[0];
    return versions[0];
  }

  return declaredRange.replace(/^[^0-9]*/, '') || '0.0.0';
}

/**
 * Runs registry-based outdated and deprecated checks on project direct dependencies.
 * @param {object} [options]
 * @param {string} [options.projectPath]
 * @param {boolean} [options.fresh=false]
 * @param {number} [options.concurrency=8]
 * @returns {Promise<object>}
 */
export async function runOutdated({
  projectPath = process.cwd(),
  fresh = false,
  concurrency = 8,
} = {}) {
  const cacheKey = path.resolve(projectPath);
  const now = Date.now();
  const cached = outdatedCache.get(cacheKey);
  if (!fresh && cached && now - cached.timestamp < OUTDATED_CACHE_TTL_MS) {
    return cached.report;
  }

  const summary = {
    major: 0,
    minor: 0,
    patch: 0,
    deprecated: 0,
    stale: 0,
    total: 0,
  };

  /** @type {Record<string, object>} */
  const packages = {};

  const pkgJsonPath = path.join(projectPath, 'package.json');
  if (!fs.existsSync(pkgJsonPath)) {
    return {
      ok: true,
      summary,
      packages,
      timestamp: now,
    };
  }

  let pkgJson;
  try {
    pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
  } catch (err) {
    return {
      ok: false,
      error: `Failed to parse package.json: ${err.message}`,
      summary,
      packages,
      timestamp: now,
    };
  }

  // Focus only on direct dependencies as specified
  const directDeps = {
    ...(pkgJson.dependencies || {}),
    ...(pkgJson.devDependencies || {}),
  };

  const directNames = Object.keys(directDeps);
  if (directNames.length === 0) {
    const report = { ok: true, summary, packages, timestamp: now };
    outdatedCache.set(cacheKey, { report, timestamp: now });
    return report;
  }

  // Load lockfile graph to resolve installed direct dependency versions
  const lockGraph = loadProjectLockGraph(projectPath);

  // Fetch metadata in parallel batches
  const results = [];
  for (let i = 0; i < directNames.length; i += concurrency) {
    const chunk = directNames.slice(i, i + concurrency);
    const chunkPromises = chunk.map(async (name) => {
      const declaredRange = directDeps[name] || '*';
      const current = resolveInstalledVersion(name, declaredRange, lockGraph, projectPath);
      const meta = await fetchPackageMetadata(name, { projectPath, fresh });
      return { name, declaredRange, current, meta };
    });
    const chunkResults = await Promise.all(chunkPromises);
    results.push(...chunkResults);
  }

  for (const item of results) {
    const { name, declaredRange, current, meta } = item;
    if (!meta.ok || !meta.data) continue;

    const packument = meta.data;
    const latest = packument['dist-tags']?.latest || current;
    const versionsObj = packument.versions || {};
    const versionList = Object.keys(versionsObj);

    // Calculate wanted satisfying declared range
    let wanted = current;
    try {
      wanted = semver.maxSatisfying(versionList, declaredRange) || latest || current;
    } catch {
      wanted = latest;
    }

    // Deprecation check: check installed version or latest
    const installedDeprecation = versionsObj[current]?.deprecated;
    const latestDeprecation = versionsObj[latest]?.deprecated;
    const deprecationReason = installedDeprecation || latestDeprecation || undefined;
    const isDeprecated = Boolean(deprecationReason);

    // Stale check (> 24 months without update)
    let isStale = false;
    if (packument.time?.modified) {
      const modifiedTime = new Date(packument.time.modified).getTime();
      if (!isNaN(modifiedTime) && now - modifiedTime > TWO_YEARS_MS) {
        isStale = true;
      }
    }

    const hasUpdate = current !== latest;

    if (hasUpdate || isDeprecated || isStale) {
      const updateType = classifyUpdate(current, latest, isDeprecated);

      if (summary[updateType] !== undefined) {
        summary[updateType]++;
      }
      if (isStale) {
        summary.stale++;
      }
      summary.total++;

      packages[name] = {
        packageName: name,
        current,
        wanted,
        latest,
        updateType,
        isDeprecated,
        deprecationReason,
        isStale,
      };
    }
  }

  const report = {
    ok: true,
    summary,
    packages,
    timestamp: now,
  };

  outdatedCache.set(cacheKey, { report, timestamp: now });
  return report;
}

/**
 * Resets the in-memory outdated cache. Useful for unit testing.
 */
export function clearOutdatedCache() {
  outdatedCache.clear();
}
