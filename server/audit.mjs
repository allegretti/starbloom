// Security audit runner and parser for Node Grove.
// Runs `yarn audit --json` securely via execFile and parses the stream into
// structured package vulnerability summaries and direct-dependency risk mappings.

import { execFile } from 'node:child_process';

const SEVERITY_ORDER = {
  critical: 5,
  high: 4,
  moderate: 3,
  low: 2,
  info: 1,
};

/**
 * Returns higher severity between two severity strings.
 * @param {string} a
 * @param {string} b
 * @returns {string}
 */
export function maxSeverity(a, b) {
  const scoreA = SEVERITY_ORDER[a] || 0;
  const scoreB = SEVERITY_ORDER[b] || 0;
  return scoreA >= scoreB ? a : b;
}

/**
 * Parses raw newline-delimited JSON output from `yarn audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseAuditOutput(rawOutput) {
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

  const lines = rawOutput.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let item;
    try {
      item = JSON.parse(trimmed);
    } catch {
      // Ignore unparseable lines or notices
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
      const severity = adv.severity || 'low';
      const dependencyPath = res.path || '';

      // Determine the root (direct) dependency that introduced this module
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

      // Check if this advisory is already recorded for this package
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

      // Map to direct dependency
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

  // Convert maps to plain serializable objects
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

  // If summary total wasn't emitted by auditSummary, sum from advisories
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

// In-memory cache for audit results (TTL: 5 minutes)
const AUDIT_CACHE_TTL_MS = 5 * 60 * 1000;
/** @type {{ report: object, timestamp: number } | null} */
let cachedAudit = null;

/**
 * Executes `yarn audit --json` in projectPath and returns structured report.
 * @param {object} options
 * @param {string} options.projectPath
 * @param {boolean} [options.fresh=false]
 * @param {number} [options.timeoutMs=30000]
 * @returns {Promise<object>}
 */
export async function runAudit({ projectPath = process.cwd(), fresh = false, timeoutMs = 30000 } = {}) {
  const now = Date.now();
  if (!fresh && cachedAudit && now - cachedAudit.timestamp < AUDIT_CACHE_TTL_MS) {
    return cachedAudit.report;
  }

  return new Promise((resolve) => {
    const yarnBin = process.platform === 'win32' ? 'yarn.cmd' : 'yarn';

    execFile(
      yarnBin,
      ['audit', '--json'],
      {
        cwd: projectPath,
        timeout: timeoutMs,
        maxBuffer: 20 * 1024 * 1024, // 20MB buffer for large audits
        shell: process.platform === 'win32',
      },
      (error, stdout) => {
        // yarn audit exits with non-zero if vulnerabilities are found; that's expected
        if (error && error.code === 'ENOENT') {
          return resolve({
            ok: false,
            error: 'Yarn binary not found on system PATH',
            summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
            packages: {},
            directDependencies: {},
            timestamp: now,
          });
        }

        if (error && error.killed) {
          return resolve({
            ok: false,
            error: `Audit timed out after ${timeoutMs}ms`,
            summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
            packages: {},
            directDependencies: {},
            timestamp: now,
          });
        }

        try {
          const report = parseAuditOutput(stdout || '');
          cachedAudit = { report, timestamp: now };
          resolve(report);
        } catch (parseErr) {
          resolve({
            ok: false,
            error: `Failed to parse audit results: ${parseErr.message}`,
            summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
            packages: {},
            directDependencies: {},
            timestamp: now,
          });
        }
      },
    );
  });
}

/**
 * Resets the in-memory audit cache. Useful for unit testing.
 */
export function clearAuditCache() {
  cachedAudit = null;
}
