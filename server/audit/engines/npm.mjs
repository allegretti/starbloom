// npm audit (v7+) output parser.
// Parses JSON emitted by `npm audit --json`.

import { maxSeverity, normalizeSeverity } from '../common.mjs';

/**
 * Parses JSON output from `npm audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseNpmAudit(rawOutput) {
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
      error: 'Invalid JSON from npm audit',
      summary,
      packages: {},
      directDependencies: {},
      timestamp: Date.now(),
    };
  }

  // Handle npm v6 / pnpm style advisories fallback
  if (data.advisories && typeof data.advisories === 'object') {
    return parseAdvisoriesFormat(data);
  }

  const vulns = data.vulnerabilities || {};

  for (const [moduleName, info] of Object.entries(vulns)) {
    if (!info || typeof info !== 'object') continue;

    const severity = normalizeSeverity(info.severity);

    // Collect direct parents from nodes paths e.g. "node_modules/foo/node_modules/bar"
    const topLevelParents = new Set();
    const nodes = Array.isArray(info.nodes) ? info.nodes : [];
    for (const nodePath of nodes) {
      const parts = nodePath.split('node_modules/').filter(Boolean);
      if (parts.length > 0) {
        const segs = parts[0].split('/').filter(Boolean);
        const rootName = segs[0]?.startsWith('@') && segs.length >= 2 ? `${segs[0]}/${segs[1]}` : segs[0];
        if (rootName && rootName !== moduleName) {
          topLevelParents.add(rootName);
        }
      }
    }

    if (info.isDirect) {
      topLevelParents.add(moduleName);
    }

    // Extract advisories from `via`
    const advisories = [];
    const viaList = Array.isArray(info.via) ? info.via : [];
    for (const via of viaList) {
      if (typeof via === 'object' && via) {
        const advSeverity = normalizeSeverity(via.severity || severity);
        advisories.push({
          id: via.source || via.url || `${moduleName}-${via.title}`,
          title: via.title || `${moduleName} vulnerability`,
          severity: advSeverity,
          cves: Array.isArray(via.cwe) ? via.cwe : [],
          url: via.url || '',
          recommendation: '',
          vulnerableVersions: via.range || '',
          patchedVersions: '',
          overview: '',
          paths: nodes,
        });
      }
    }

    // If via was just strings (transitive cascade) without advisory objects
    if (advisories.length === 0) {
      advisories.push({
        id: `${moduleName}-transitive`,
        title: `Vulnerability introduced via dependencies`,
        severity,
        cves: [],
        url: '',
        recommendation: '',
        vulnerableVersions: info.range || '',
        patchedVersions: '',
        overview: '',
        paths: nodes,
      });
    }

    packagesMap.set(moduleName, {
      packageName: moduleName,
      highestSeverity: severity,
      advisories,
      topLevelParents,
    });

    // Map to direct dependencies
    const parentList = topLevelParents.size > 0 ? Array.from(topLevelParents) : [moduleName];
    for (const rootDep of parentList) {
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
      directDep.count += advisories.length;
      directDep.vulnerablePackages.add(moduleName);
    }
  }

  // Summary counts
  if (data.metadata?.vulnerabilities) {
    const metaVulns = data.metadata.vulnerabilities;
    summary.info = metaVulns.info || 0;
    summary.low = metaVulns.low || 0;
    summary.moderate = metaVulns.moderate || 0;
    summary.high = metaVulns.high || 0;
    summary.critical = metaVulns.critical || 0;
    summary.total = metaVulns.total || (summary.info + summary.low + summary.moderate + summary.high + summary.critical);
  } else {
    for (const pkg of packagesMap.values()) {
      for (const adv of pkg.advisories) {
        summary.total++;
        if (summary[adv.severity] !== undefined) {
          summary[adv.severity]++;
        }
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

  return {
    ok: true,
    summary,
    packages,
    directDependencies,
    timestamp: Date.now(),
  };
}

/**
 * Fallback parser for npm v6 / pnpm style advisory dictionaries.
 */
function parseAdvisoriesFormat(data) {
  const summary = {
    info: 0,
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
    total: 0,
  };
  const packagesMap = new Map();
  const directDepsMap = new Map();

  for (const adv of Object.values(data.advisories || {})) {
    if (!adv || typeof adv !== 'object') continue;
    const moduleName = adv.module_name || 'unknown';
    const severity = normalizeSeverity(adv.severity);
    const findings = Array.isArray(adv.findings) ? adv.findings : [];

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

    const allPaths = [];
    for (const f of findings) {
      for (const p of f.paths || []) {
        allPaths.push(p);
        const root = p.split('>')[0]?.trim();
        if (root && root !== moduleName) {
          pkgRecord.topLevelParents.add(root);
        }
      }
    }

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
      paths: allPaths,
    });

    const parents = pkgRecord.topLevelParents.size > 0 ? Array.from(pkgRecord.topLevelParents) : [moduleName];
    for (const root of parents) {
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
