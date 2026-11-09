import React, { useMemo } from 'react';
import * as THREE from 'three';
import DiffHalos from '@/components/canvas/DiffHalos';
import type { ComplexityReport } from '@/lib/complexityTypes';

export interface ComplexityHalosProps {
  complexityReport?: ComplexityReport | null;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  enabled?: boolean;
  excludedIds?: Set<string>;
}

export const COMPLEXITY_COLORS = {
  high: '#f43f5e', // Red / Rose for high cognitive complexity & hotspots
  medium: '#f59e0b', // Amber for moderate complexity
  low: '#06b6d4', // Cyan for normal analyzed files
};

/**
 * Instanced 3D notification halos around files with significant cognitive complexity or churn hotspots.
 * Categorizes nodes into high, medium, and low complexity risks with GPU-instanced ring rendering.
 */
export function ComplexityHalos({
  complexityReport,
  positions,
  scales,
  isFrozen,
  enabled = true,
  excludedIds,
}: ComplexityHalosProps) {
  const { highIds, mediumIds, lowIds } = useMemo(() => {
    const high: string[] = [];
    const medium: string[] = [];
    const low: string[] = [];

    if (!enabled || !complexityReport || !complexityReport.ok) {
      return { highIds: high, mediumIds: medium, lowIds: low };
    }

    const threshold = complexityReport.threshold || 15;

    positions.forEach((_, nodeId) => {
      if (excludedIds?.has(nodeId)) return;
      // Find file by matching nodeId or filename
      const fileData = complexityReport.files[nodeId];
      if (!fileData) return;

      if (fileData.cognitiveMax >= threshold || fileData.hotspot >= 25) {
        high.push(nodeId);
      } else if (fileData.cognitiveMax >= Math.round(threshold / 2) || fileData.hotspot >= 10) {
        medium.push(nodeId);
      } else if (fileData.cognitiveSum > 0) {
        low.push(nodeId);
      }
    });

    return { highIds: high, mediumIds: medium, lowIds: low };
  }, [enabled, complexityReport, positions, excludedIds]);

  if (!enabled || !complexityReport || !complexityReport.ok) return null;

  return (
    <group name="complexity-halos">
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
      {lowIds.length > 0 && (
        <DiffHalos
          ids={lowIds}
          color={COMPLEXITY_COLORS.low}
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

