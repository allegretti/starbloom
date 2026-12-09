import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import {
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  getWarningComplexityThreshold,
  isComplexityDisabled,
} from '@/lib/complexityThreshold';

export const HALO_COLORS = {
  selectedWarning: '#ffe600', // Luminous Electric Gold / Yellow (strong contrast with amber/orange)
  selectedError: '#ff1744', // Radiant Neon Scarlet / Hot Red (strong contrast with brick red)
};

export type NodeDiagnosticLevel = 'error' | 'warning' | 'none';

export interface NodeDiagnosticSources {
  auditReport?: AuditReport | null;
  outdatedReport?: OutdatedReport | null;
  complexityReport?: ComplexityReport | null;
  removedIds?: Set<string> | string[];
  modifiedIds?: Set<string> | string[];
  /**
   * Whether high cognitive complexity should be treated as an error (red) or as
   * a warning (orange). Defaults to true.
   */
  treatHighComplexityAsError?: boolean;
}

/**
 * Determines whether a given node has an active error, warning, or clean status
 * based on security advisories, outdated package deprecations, code complexity hotspots,
 * and git diff changes.
 */
export function getNodeDiagnosticLevel(nodeId: string, sources: NodeDiagnosticSources): NodeDiagnosticLevel {
  const { auditReport, outdatedReport, complexityReport, removedIds, modifiedIds } = sources;

  // 1. Error checks
  // 1a. Security vulnerability: critical or high
  if (auditReport && auditReport.ok) {
    const directAdv = auditReport.packages[nodeId];
    const directDep = auditReport.directDependencies[nodeId];
    const sev = directAdv?.highestSeverity ?? directDep?.highestSeverity;
    if (sev === 'critical' || sev === 'high') {
      return 'error';
    }
  }

  // 1b. Outdated package: deprecated
  if (outdatedReport && outdatedReport.ok) {
    const pkg = outdatedReport.packages[nodeId];
    if (pkg && pkg.updateType === 'deprecated') {
      return 'error';
    }
  }

  // 1c. Code complexity: over threshold or high hotspot churn (only when the
  // user opted to treat high complexity as an error)
  if ((sources.treatHighComplexityAsError ?? true) && complexityReport && complexityReport.ok) {
    const threshold = getEffectiveComplexityThreshold(complexityReport);
    if (!isComplexityDisabled(threshold)) {
      const fileData = complexityReport.files[nodeId];
      if (fileData) {
        const hotspot = getHotspotThresholds(threshold);
        if (fileData.cognitiveMax >= threshold || fileData.hotspot >= hotspot.high) {
          return 'error';
        }
      }
    }
  }

  // 1d. Git diff: removed node
  if (removedIds) {
    const hasRemoved = removedIds instanceof Set ? removedIds.has(nodeId) : removedIds.includes(nodeId);
    if (hasRemoved) {
      return 'error';
    }
  }

  // 2. Warning checks
  // 2a. Security vulnerability: moderate, low, or info
  if (auditReport && auditReport.ok) {
    const directAdv = auditReport.packages[nodeId];
    const directDep = auditReport.directDependencies[nodeId];
    const sev = directAdv?.highestSeverity ?? directDep?.highestSeverity;
    if (sev === 'moderate' || sev === 'low' || sev === 'info') {
      return 'warning';
    }
  }

  // 2b. Outdated package: major, minor, or patch upgrade available
  if (outdatedReport && outdatedReport.ok) {
    const pkg = outdatedReport.packages[nodeId];
    if (pkg && (pkg.updateType === 'major' || pkg.updateType === 'minor' || pkg.updateType === 'patch')) {
      return 'warning';
    }
  }

  // 2c. Code complexity: medium complexity or moderate churn
  if (complexityReport && complexityReport.ok) {
    const threshold = getEffectiveComplexityThreshold(complexityReport);
    if (!isComplexityDisabled(threshold)) {
      const fileData = complexityReport.files[nodeId];
      if (fileData) {
        const warningThreshold = getWarningComplexityThreshold(threshold);
        const hotspot = getHotspotThresholds(threshold);
        if (fileData.cognitiveMax >= warningThreshold || fileData.hotspot >= hotspot.medium) {
          return 'warning';
        }
      }
    }
  }

  // 2d. Git diff: modified node
  if (modifiedIds) {
    const hasModified = modifiedIds instanceof Set ? modifiedIds.has(nodeId) : modifiedIds.includes(nodeId);
    if (hasModified) {
      return 'warning';
    }
  }

  return 'none';
}
