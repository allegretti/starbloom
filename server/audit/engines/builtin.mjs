// Built-in lockfile advisory auditor.
// Queries the npm advisory bulk API (https://registry.npmjs.org/-/npm/v1/security/advisories/bulk)
// using the project's lockfile graph without requiring any external CLI binary.

import { maxSeverity, normalizeSeverity } from '../common.mjs';
import { loadProjectLockGraph } from '../../lockfile/index.mjs';

const BULK_ADVISORY_URL = 'https://registry.npmjs.org/-/npm/v1/security/advisories/bulk';

/**
 * Runs audit using the built-in lockfile graph and npm bulk advisory API.
 * @param {string} projectPath
 * @param {object} [options]
 * @param {number} [options.timeoutMs=15000]
 * @returns {Promise<object>} structured audit report
 */
export async function runBuiltinAudit(projectPath = process.cwd(), { timeoutMs = 15000 } = {}) {
  const summary = {
    info: 0,
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
    total: 0,
  };

  const graph = loadProjectLockGraph(projectPath);
  if (graph.packages.size === 0) {
    return {
      ok: true,
      summary,
      packages: {},
      directDependencies: {},
      timestamp: Date.now(),
    };
  }

  // Build bulk query payload: { [name]: [version1, version2...] }
  /** @type {Record<string, string[]>} */
  const payload = {};
  for (const pkg of graph.packages.values()) {
    if (!payload[pkg.name]) {
      payload[pkg.name] = [];
    }
    if (!payload[pkg.name].includes(pkg.version)) {
      payload[pkg.name].push(pkg.version);
    }
  }

  let advisoryData;
  let timer;
  try {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), timeoutMs);

    const res = await fetch(BULK_ADVISORY_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `Advisory service responded with HTTP ${res.status}`,
        summary,
        packages: {},
        directDependencies: {},
        timestamp: Date.now(),
      };
    }

    advisoryData = await res.json();
  } catch (err) {
    return {
      ok: false,
      error: `Failed to query security advisory service: ${err.message}`,
      summary,
      packages: {},
      directDependencies: {},
      timestamp: Date.now(),
    };
  } finally {
    clearTimeout(timer);
  }

  /** @type {Map<string, object>} */
  const packagesMap = new Map();
  /** @type {Map<string, { highestSeverity: string, count: number, vulnerablePackages: Set<string> }>} */
  const directDepsMap = new Map();

  // Advisory response format: { [pkgName]: [ { id, title, severity, url, vulnerable_versions, cwes } ] }
  if (advisoryData && typeof advisoryData === 'object') {
    for (const [moduleName, advisories] of Object.entries(advisoryData)) {
      if (!Array.isArray(advisories) || advisories.length === 0) continue;

      let highestSeverity = 'low';
      const parsedAdvisories = [];

      for (const adv of advisories) {
        const severity = normalizeSeverity(adv.severity);
        highestSeverity = maxSeverity(highestSeverity, severity);

        parsedAdvisories.push({
          id: adv.id || `${moduleName}-${adv.title}`,
          title: adv.title || 'Security Advisory',
          severity,
          cves: Array.isArray(adv.cves) ? adv.cves : (Array.isArray(adv.cwes) ? adv.cwes : []),
          url: adv.url || '',
          recommendation: '',
          vulnerableVersions: adv.vulnerable_versions || '',
          patchedVersions: '',
          overview: '',
          paths: [],
        });
      }

      const parents = graph.topLevelParents.get(moduleName) || new Set();
      packagesMap.set(moduleName, {
        packageName: moduleName,
        highestSeverity,
        advisories: parsedAdvisories,
        topLevelParents: parents,
      });

      const rootList = parents.size > 0 ? Array.from(parents) : [moduleName];
      for (const root of rootList) {
        let directDep = directDepsMap.get(root);
        if (!directDep) {
          directDep = {
            highestSeverity,
            count: 0,
            vulnerablePackages: new Set(),
          };
          directDepsMap.set(root, directDep);
        }
        directDep.highestSeverity = maxSeverity(directDep.highestSeverity, highestSeverity);
        directDep.count += parsedAdvisories.length;
        directDep.vulnerablePackages.add(moduleName);
      }
    }
  }

  for (const pkg of packagesMap.values()) {
    for (const adv of pkg.advisories) {
      summary.total++;
      if (summary[adv.severity] !== undefined) summary[adv.severity]++;
    }
  }

  const packages = {};
  for (const [name, d] of packagesMap.entries()) {
    packages[name] = { ...d, topLevelParents: Array.from(d.topLevelParents) };
  }
  const directDependencies = {};
  for (const [name, d] of directDepsMap.entries()) {
    directDependencies[name] = { highestSeverity: d.highestSeverity, count: d.count, vulnerablePackages: Array.from(d.vulnerablePackages) };
  }

  return {
    ok: true,
    summary,
    packages,
    directDependencies,
    timestamp: Date.now(),
  };
}
