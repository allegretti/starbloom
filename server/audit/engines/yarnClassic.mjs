// Yarn Classic (v1) audit output parser.
// Parses newline-delimited JSON emitted by `yarn audit --json`.

import { maxSeverity, normalizeSeverity } from '../common.mjs';

/**
 * Parses raw newline-delimited JSON output from `yarn audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseYarnClassicAudit(rawOutput) {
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

  const lines = (rawOutput || '').split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let item;
    try {
      item = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (item.type === 'auditSummary' && item.data?.vulnerabilities) {
      const vulns = item.data.vulnerabilities;
      summary.info = vulns.info || 0;
      summary.low = vulns.low || 0;
      summary.moderate = vulns.moderate || 0;
      summary.high = vulns.high || 0;
      summary.critical = vulns.critical || 0;
      summary.total = summary.info + summary.low + summary.moderate + summary.high + summary.critical;
    } else if (item.type === 'auditAdvisory' && item.data?.advisory) {
      const adv = item.data.advisory;
      const res = item.data.resolution || {};
      const moduleName = adv.module_name || 'unknown';
      const severity = normalizeSeverity(adv.severity);
      const dependencyPath = res.path || '';

      const pathParts = dependencyPath ? dependencyPath.split('>') : [];
      const rootDep = pathParts.length > 0 ? pathParts[0] : moduleName;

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

      if (rootDep && rootDep !== moduleName) {
        pkgRecord.topLevelParents.add(rootDep);
      }

      const exists = pkgRecord.advisories.some((a) => a.id === adv.id);
      if (!exists) {
        pkgRecord.advisories.push({
          id: adv.id,
          title: adv.title || 'Security Advisory',
          severity,
          cves: Array.isArray(adv.cves) ? adv.cves : [],
          url: adv.url || '',
          recommendation: adv.recommendation || '',
          vulnerableVersions: adv.vulnerable_versions || '',
          patchedVersions: adv.patched_versions || '',
          overview: adv.overview || '',
          paths: dependencyPath ? [dependencyPath] : [],
        });
      }

      if (rootDep) {
        let directDep = directDepsMap.get(rootDep);
        if (!directDep) {
          directDep = {
            highestSeverity: severity,
            count: 0,
            vulnerablePackages: new Set(),
          };
          directDepsMap.set(rootDep, directDep);
        }
        directDep.highestSeverity = maxSeverity(directDep.highestSeverity, severity);
        directDep.count++;
        directDep.vulnerablePackages.add(moduleName);
      }
    }
  }

  const packages = {};
  for (const [name, data] of packagesMap.entries()) {
    packages[name] = {
      ...data,
      topLevelParents: Array.from(data.topLevelParents),
    };
  }

  const directDependencies = {};
  for (const [name, data] of directDepsMap.entries()) {
    directDependencies[name] = {
      highestSeverity: data.highestSeverity,
      count: data.count,
      vulnerablePackages: Array.from(data.vulnerablePackages),
    };
  }

  if (summary.total === 0) {
    for (const pkg of Object.values(packages)) {
      for (const adv of pkg.advisories) {
        summary.total++;
        if (summary[adv.severity] !== undefined) {
          summary[adv.severity]++;
        }
      }
    }
  }

  return {
    ok: true,
    summary,
    packages,
    directDependencies,
    timestamp: Date.now(),
  };
}
