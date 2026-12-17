import React, { useMemo } from 'react';
import * as THREE from 'three';
import DiffHalos from '@/components/canvas/DiffHalos';
import type { AuditReport, AuditSeverity } from '@/lib/auditTypes';

export interface AuditHalosProps {
  auditReport?: AuditReport | null;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  enabled?: boolean;
  excludedIds?: Set<string>;
  visibleIds?: Set<string> | null;
}

export const SEVERITY_COLORS: Record<AuditSeverity, string> = {
  critical: '#ef4444',
  high: '#f97316',
  moderate: '#eab308',
  low: '#a855f7', // Violet: distinct from the selection blue accent
  info: '#a855f7',
};

/**
 * Instanced 3D vulnerability alert halos around packages with known CVEs.
 * Groups nodes by their highest severity level and renders color-coded glowing halos.
 */
export function AuditHalos({
  auditReport,
  positions,
  scales,
  isFrozen,
  enabled = true,
  excludedIds,
  visibleIds,
}: AuditHalosProps) {
  const { criticalIds, highIds, moderateIds, lowIds } = useMemo(() => {
    const critical: string[] = [];
    const high: string[] = [];
    const moderate: string[] = [];
    const low: string[] = [];

    if (!enabled || !auditReport || !auditReport.ok) {
      return { criticalIds: critical, highIds: high, moderateIds: moderate, lowIds: low };
    }

    // Match both direct package names and direct dependencies that pull in vulnerable packages
    positions.forEach((_, nodeId) => {
      if (visibleIds && !visibleIds.has(nodeId)) return;
      if (excludedIds?.has(nodeId)) return;
      // Direct package advisory
      const directAdv = auditReport.packages[nodeId];
      // Transitive advisory through this direct dependency
      const directDep = auditReport.directDependencies[nodeId];

      const severity: AuditSeverity | null = directAdv?.highestSeverity ?? directDep?.highestSeverity ?? null;

      if (!severity) return;

      switch (severity) {
        case 'critical':
          critical.push(nodeId);
          break;
        case 'high':
          high.push(nodeId);
          break;
        case 'moderate':
          moderate.push(nodeId);
          break;
        case 'low':
        case 'info':
          low.push(nodeId);
          break;
      }
    });

    return {
      criticalIds: critical,
      highIds: high,
      moderateIds: moderate,
      lowIds: low,
    };
  }, [enabled, auditReport, positions, excludedIds, visibleIds]);

  if (!enabled || !auditReport || !auditReport.ok) return null;

  return (
    <group name='audit-halos'>
      {criticalIds.length > 0 && (
        <DiffHalos
          ids={criticalIds}
          color={SEVERITY_COLORS['critical']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={true}
        />
      )}
      {highIds.length > 0 && (
        <DiffHalos
          ids={highIds}
          color={SEVERITY_COLORS['high']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={true}
        />
      )}
      {moderateIds.length > 0 && (
        <DiffHalos
          ids={moderateIds}
          color={SEVERITY_COLORS['moderate']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={false}
        />
      )}
      {lowIds.length > 0 && (
        <DiffHalos
          ids={lowIds}
          color={SEVERITY_COLORS['low']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={false}
        />
      )}
    </group>
  );
}

export default AuditHalos;
