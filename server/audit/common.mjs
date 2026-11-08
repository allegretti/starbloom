// Common severity scoring and report normalization utilities for audit engines.

export const SEVERITY_ORDER = {
  critical: 5,
  high: 4,
  moderate: 3,
  low: 2,
  info: 1,
};

/**
 * Normalizes vendor severity names (e.g. medium -> moderate) and CVSS scores.
 * @param {string|number} raw
 * @returns {'critical'|'high'|'moderate'|'low'|'info'}
 */
export function normalizeSeverity(raw) {
  if (typeof raw === 'number') {
    if (raw >= 9.0) return 'critical';
    if (raw >= 7.0) return 'high';
    if (raw >= 4.0) return 'moderate';
    if (raw > 0) return 'low';
    return 'info';
  }
  const str = String(raw || '').toLowerCase().trim();
  if (str === 'medium') return 'moderate';
  if (str in SEVERITY_ORDER) return str;
  return 'low';
}

/**
 * Returns higher severity between two severity strings.
 * @param {string} a
 * @param {string} b
 * @returns {'critical'|'high'|'moderate'|'low'|'info'}
 */
export function maxSeverity(a, b) {
  const normA = normalizeSeverity(a);
  const normB = normalizeSeverity(b);
  const scoreA = SEVERITY_ORDER[normA] || 0;
  const scoreB = SEVERITY_ORDER[normB] || 0;
  return scoreA >= scoreB ? normA : normB;
}

/**
 * Creates an empty or failed audit report.
 * @param {string} [error]
 * @param {object} [engine]
 * @returns {object}
 */
export function emptyAuditReport(error, engine) {
  return {
    ok: !error,
    ...(error ? { error } : {}),
    summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 },
    packages: {},
    directDependencies: {},
    ...(engine ? { engine } : {}),
    timestamp: Date.now(),
  };
}
