import React, { useMemo } from 'react';
import * as THREE from 'three';
import DiffHalos from '@/components/canvas/DiffHalos';
import type { ComplexityReport } from '@/lib/complexityTypes';
import {
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  getWarningComplexityThreshold,
  isComplexityDisabled,
} from '@/lib/complexityThreshold';

export interface ComplexityHalosProps {
  complexityReport?: ComplexityReport | null;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  enabled?: boolean;
  excludedIds?: Set<string>;
  visibleIds?: Set<string> | null;
  /**
   * When false, high cognitive complexity is downgraded to a warning (orange)
   * instead of an error (red). Defaults to true.
   */
  treatHighComplexityAsError?: boolean;
}

export const COMPLEXITY_COLORS = {
  high: '#f43f5e', // Red / Rose for high cognitive complexity & hotspots
  medium: '#f59e0b', // Amber for moderate complexity
};

/**
 * Instanced 3D notification halos around files with significant cognitive complexity or churn hotspots.
 * Categorizes nodes into high and medium complexity risks with GPU-instanced ring rendering.
 * Low-complexity files get no ring at all so healthy files never carry a permanent halo.
 */
export function ComplexityHalos({
  complexityReport,
  positions,
  scales,
  isFrozen,
  enabled = true,
  excludedIds,
  visibleIds,
  treatHighComplexityAsError = true,
}: ComplexityHalosProps) {
  const { highIds, mediumIds } = useMemo(() => {
    const high: string[] = [];
    const medium: string[] = [];

    if (!enabled || !complexityReport || !complexityReport.ok) {
      return { highIds: high, mediumIds: medium };
    }

    const threshold = getEffectiveComplexityThreshold(complexityReport);
    if (isComplexityDisabled(threshold)) {
      return { highIds: high, mediumIds: medium };
    }
    const warningThreshold = getWarningComplexityThreshold(threshold);
    const hotspot = getHotspotThresholds(threshold);

    positions.forEach((_, nodeId) => {
      if (visibleIds && !visibleIds.has(nodeId)) return;
      if (excludedIds?.has(nodeId)) return;
      // Find file by matching nodeId or filename
      const fileData = complexityReport.files[nodeId];
      if (!fileData) return;

      if (treatHighComplexityAsError && (fileData.cognitiveMax >= threshold || fileData.hotspot >= hotspot.high)) {
        high.push(nodeId);
      } else if (fileData.cognitiveMax >= warningThreshold || fileData.hotspot >= hotspot.medium) {
        medium.push(nodeId);
      }
      // Low-complexity files intentionally get no halo: only warnings and
      // errors stay lit so healthy files are not permanently ringed.
    });

    return { highIds: high, mediumIds: medium };
  }, [enabled, complexityReport, positions, excludedIds, visibleIds, treatHighComplexityAsError]);

  if (!enabled || !complexityReport || !complexityReport.ok) return null;

  return (
    <group name='complexity-halos'>
      {highIds.length > 0 && (
        <DiffHalos
          ids={highIds}
          color={COMPLEXITY_COLORS.high}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={true}
        />
      )}
      {mediumIds.length > 0 && (
        <DiffHalos
          ids={mediumIds}
          color={COMPLEXITY_COLORS.medium}
          positions={positions}
          scales={scales}
          isFrozen={isFrozen}
          pulse={false}
        />
      )}
    </group>
  );
}

export default ComplexityHalos;
