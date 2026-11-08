// Yarn Berry (v2+) audit output parser.
// Parses JSON / NDJSON emitted by `yarn npm audit --json`.

import { maxSeverity, normalizeSeverity } from '../common.mjs';
import { parseNpmAudit } from './npm.mjs';

/**
 * Parses output from `yarn npm audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseYarnBerryAudit(rawOutput) {
  const trimmed = (rawOutput || '').trim();
  if (!trimmed) {
    return {
      ok: true,
      summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
      packages: {},
      directDependencies: {},
      timestamp: Date.now(),
    };
  }

  // Try standard JSON parse (npm-style advisories format used by Yarn v3)
  try {
    const singleObj = JSON.parse(trimmed);
    if (singleObj.advisories || singleObj.vulnerabilities) {
      return parseNpmAudit(trimmed);
    }
  } catch {
    // NDJSON lines below
  }

  // NDJSON lines parser (Yarn v4 format)
  const summary = { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 };
  const packagesMap = new Map();
  const directDepsMap = new Map();

  const lines = trimmed.split('\n');
  for (const line of lines) {
    if (!line.trim()) continue;
    let item;
    try {
      item = JSON.parse(line.trim());
    } catch {
      continue;
    }

    // Yarn v4 emits advisory objects or { value, children }
    const adv = item.advisory || item.data?.advisory || (item.children?.advisory ? item.children.advisory : null);
    if (adv) {
      const moduleName = adv.module_name || adv.name || 'unknown';
      const severity = normalizeSeverity(adv.severity);
      const cves = Array.isArray(adv.cves) ? adv.cves : [];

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

      pkgRecord.advisories.push({
        id: adv.id || `${moduleName}-${adv.title}`,
        title: adv.title || 'Security Advisory',
        severity,
        cves,
        url: adv.url || '',
        recommendation: adv.recommendation || '',
        vulnerableVersions: adv.vulnerable_versions || '',
        patchedVersions: adv.patched_versions || '',
        overview: adv.overview || '',
        paths: [],
      });

      let directDep = directDepsMap.get(moduleName);
      if (!directDep) {
        directDep = { highestSeverity: severity, count: 0, vulnerablePackages: new Set() };
        directDepsMap.set(moduleName, directDep);
      }
      directDep.highestSeverity = maxSeverity(directDep.highestSeverity, severity);
      directDep.count++;
      directDep.vulnerablePackages.add(moduleName);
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
