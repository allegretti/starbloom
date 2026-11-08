// osv-scanner output parser.
// Parses JSON emitted by `osv-scanner scan source --format json -L <lockfile>`.

import { maxSeverity, normalizeSeverity } from '../common.mjs';

/**
 * Parses JSON output from `osv-scanner`.
 * @param {string} rawOutput
 * @param {object} [options]
 * @param {Map<string, Set<string>>} [options.topLevelParents]
 * @returns {object} structured audit report
 */
export function parseOsvAudit(rawOutput, { topLevelParents = new Map() } = {}) {
  const summary = {
    info: 0,
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
    total: 0,
  };

  /** @type {Map<string, object>} */
  const packagesMap = new Map();
  /** @type {Map<string, { highestSeverity: string, count: number, vulnerablePackages: Set<string> }>} */
  const directDepsMap = new Map();

  let data;
  try {
    data = JSON.parse(rawOutput);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON from osv-scanner',
      summary,
      packages: {},
      directDependencies: {},
      timestamp: Date.now(),
    };
  }

  const results = Array.isArray(data.results) ? data.results : [];
  for (const res of results) {
    const pkgList = Array.isArray(res.packages) ? res.packages : [];
    for (const item of pkgList) {
      const pkg = item.package || {};
      const moduleName = pkg.name || 'unknown';
      const vulns = Array.isArray(item.vulnerabilities) ? item.vulnerabilities : [];

      for (const vuln of vulns) {
        const rawSev = vuln.database_specific?.severity || vuln.severity?.[0]?.score || 'moderate';
        const severity = normalizeSeverity(rawSev);
        const cves = Array.isArray(vuln.aliases) ? vuln.aliases : [];

        let pkgRecord = packagesMap.get(moduleName);
        if (!pkgRecord) {
          pkgRecord = {
            packageName: moduleName,
            highestSeverity: severity,
            advisories: [],
            topLevelParents: new Set(),
          };
          packagesMap.set(moduleName, pkgRecord);
        } else {
          pkgRecord.highestSeverity = maxSeverity(pkgRecord.highestSeverity, severity);
        }

        // Add parent relationships if known
        const parents = topLevelParents.get(moduleName);
        if (parents) {
          for (const p of parents) pkgRecord.topLevelParents.add(p);
        }

        pkgRecord.advisories.push({
          id: vuln.id || `${moduleName}-${vuln.summary}`,
          title: vuln.summary || vuln.id || 'Security Vulnerability',
          severity,
          cves,
          url: `https://osv.dev/vulnerability/${vuln.id}`,
          recommendation: '',
          vulnerableVersions: pkg.version ? `<=${pkg.version}` : '',
          patchedVersions: '',
          overview: vuln.details || '',
          paths: [],
        });

        const rootList = pkgRecord.topLevelParents.size > 0 ? Array.from(pkgRecord.topLevelParents) : [moduleName];
        for (const root of rootList) {
          let directDep = directDepsMap.get(root);
          if (!directDep) {
            directDep = { highestSeverity: severity, count: 0, vulnerablePackages: new Set() };
            directDepsMap.set(root, directDep);
          }
          directDep.highestSeverity = maxSeverity(directDep.highestSeverity, severity);
          directDep.count++;
          directDep.vulnerablePackages.add(moduleName);
        }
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

  return { ok: true, summary, packages, directDependencies, timestamp: Date.now() };
}
