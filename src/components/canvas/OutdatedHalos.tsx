import React, { useMemo } from 'react';
import * as THREE from 'three';
import DiffHalos from '@/components/canvas/DiffHalos';
import type { OutdatedReport, UpdateType } from '@/lib/outdatedTypes';
import type { AuditReport } from '@/lib/auditTypes';

export interface OutdatedHalosProps {
  outdatedReport?: OutdatedReport | null;
  auditReport?: AuditReport | null;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  enabled?: boolean;
  excludedIds?: Set<string>;
  visibleIds?: Set<string> | null;
}

export const OUTDATED_COLORS: Record<UpdateType, string> = {
  deprecated: '#f43f5e', // Vivid Rose/Coral for deprecated packages
  major: '#f59e0b', // Vivid Amber for breaking/major upgrades
  minor: '#eab308', // Sunflower Yellow for feature upgrades
  patch: '#fde047', // Soft Light Yellow for bugfix/patch upgrades
};

/**
 * Instanced 3D notification halos around packages with newer versions available on npm.
 * Highlights major (pulsing amber), minor (yellow) and patch (light yellow) outdated dependencies.
 */
export function OutdatedHalos({
  outdatedReport,
  auditReport,
  positions,
  scales,
  isFrozen,
  enabled = true,
  excludedIds,
  visibleIds,
}: OutdatedHalosProps) {
  const { deprecatedIds, majorIds, minorIds, patchIds } = useMemo(() => {
    const deprecated: string[] = [];
    const major: string[] = [];
    const minor: string[] = [];
    const patch: string[] = [];

    if (!enabled || !outdatedReport || !outdatedReport.ok) {
      return { deprecatedIds: deprecated, majorIds: major, minorIds: minor, patchIds: patch };
    }

    positions.forEach((_, nodeId) => {
      if (visibleIds && !visibleIds.has(nodeId)) return;
      if (excludedIds?.has(nodeId)) return;
      // If a package has a critical or high security vulnerability, let the security halo take priority
      const auditSev =
        auditReport?.packages[nodeId]?.highestSeverity ?? auditReport?.directDependencies[nodeId]?.highestSeverity;
      if (auditSev === 'critical' || auditSev === 'high') return;

      const pkg = outdatedReport.packages[nodeId];
      if (!pkg) return;

      switch (pkg.updateType) {
        case 'deprecated':
          deprecated.push(nodeId);
          break;
        case 'major':
          major.push(nodeId);
          break;
        case 'minor':
          minor.push(nodeId);
          break;
        case 'patch':
          patch.push(nodeId);
          break;
      }
    });

    return { deprecatedIds: deprecated, majorIds: major, minorIds: minor, patchIds: patch };
  }, [enabled, outdatedReport, auditReport, positions, excludedIds, visibleIds]);

  if (!enabled || !outdatedReport || !outdatedReport.ok) return null;

  return (
    <group name='outdated-halos'>
      {deprecatedIds.length > 0 && (
        <DiffHalos
          ids={deprecatedIds}
          color={OUTDATED_COLORS['deprecated']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={true}
        />
      )}
      {majorIds.length > 0 && (
        <DiffHalos
          ids={majorIds}
          color={OUTDATED_COLORS['major']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={true}
        />
      )}
      {minorIds.length > 0 && (
        <DiffHalos
          ids={minorIds}
          color={OUTDATED_COLORS['minor']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={false}
        />
      )}
      {patchIds.length > 0 && (
        <DiffHalos
          ids={patchIds}
          color={OUTDATED_COLORS['patch']}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={false}
        />
      )}
    </group>
  );
}

export default OutdatedHalos;
