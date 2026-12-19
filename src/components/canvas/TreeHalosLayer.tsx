import * as THREE from 'three';
import { memo, useMemo } from 'react';
import type { DiffLayer } from '@/components/dom/DiffSelector';
import type { AuditReport } from '@/lib/auditTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { getNodeDiagnosticLevel, HALO_COLORS, type NodeDiagnosticSources } from '@/lib/haloColors';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import { AuditHalos } from './AuditHalos';
import { ComplexityHalos } from './ComplexityHalos';
import { DiffHalos } from './DiffHalos';
import { OutdatedHalos } from './OutdatedHalos';

export interface TreeHalosLayerProps {
  positions: Map<string, THREE.Vector3>;
  nodeScales: Map<string, number>;
  isFrozen: () => boolean;
  timelineMode: boolean;
  showDiffHalos: boolean;
  diffLayer: DiffLayer;
  enteredAddedIds: string[];
  exitingVisibleIds: string[];
  modifiedIds: string[];
  timelineHaloLifespan: { holdSeconds: number; fadeSeconds: number } | undefined;
  selectedId: string | null;
  hoveredNodeId: string | null;
  accentColor: string;
  diagnosticSources: NodeDiagnosticSources;
  excludedHaloIds: Set<string>;
  visibleIds?: Set<string> | null;
  auditReport: AuditReport | null;
  outdatedReport: OutdatedReport | null;
  complexityReport: ComplexityReport | null;
  showAuditHalos?: boolean;
  showOutdatedHalos?: boolean;
  showComplexityHalos?: boolean;
  treatHighComplexityAsError: boolean | undefined;
}

function SelectionOrHoverHalo({
  nodeId,
  variant,
  positions,
  nodeScales,
  isFrozen,
  accentColor,
  diagnosticSources,
}: {
  nodeId: string;
  variant: 'selected' | 'hovered';
  positions: Map<string, THREE.Vector3>;
  nodeScales: Map<string, number>;
  isFrozen: () => boolean;
  accentColor: string;
  diagnosticSources: NodeDiagnosticSources;
}) {
  const pos = positions.get(nodeId);
  if (!pos) return null;

  const status = getNodeDiagnosticLevel(nodeId, diagnosticSources);
  const haloColor =
    status === 'error'
      ? HALO_COLORS.selectedError
      : status === 'warning'
        ? HALO_COLORS.selectedWarning
        : accentColor || '#38bdf8';

  if (variant === 'selected') {
    return (
      <>
        <DiffHalos
          ids={[nodeId]}
          color={haloColor}
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
          pulse
        />
        <pointLight
          position={[pos.x, pos.y + 3.5, pos.z + 2.5]}
          color={haloColor}
          intensity={1.5}
          distance={24}
          decay={2}
        />
      </>
    );
  }

  const isWarningOrError = status !== 'none';
  return (
    <DiffHalos
      ids={[nodeId]}
      color={haloColor}
      positions={positions}
      scales={nodeScales}
      isFrozen={isFrozen}
      pulse={isWarningOrError}
      opacity={isWarningOrError ? 0.9 : 0.45}
    />
  );
}

/**
 * Renders diff halos, selection/hover highlight halos, and security/outdated/complexity alert rings.
 */
export const TreeHalosLayer = memo(function TreeHalosLayer({
  positions,
  nodeScales,
  isFrozen,
  timelineMode,
  showDiffHalos,
  diffLayer,
  enteredAddedIds,
  exitingVisibleIds,
  modifiedIds,
  timelineHaloLifespan,
  selectedId,
  hoveredNodeId,
  accentColor,
  diagnosticSources,
  excludedHaloIds,
  visibleIds,
  auditReport,
  outdatedReport,
  complexityReport,
  showAuditHalos = true,
  showOutdatedHalos = true,
  showComplexityHalos = true,
  treatHighComplexityAsError,
}: TreeHalosLayerProps) {
  const filteredAdded = useMemo(
    () => enteredAddedIds.filter((id) => !excludedHaloIds.has(id)),
    [enteredAddedIds, excludedHaloIds],
  );
  const filteredRemoved = useMemo(
    () => exitingVisibleIds.filter((id) => !excludedHaloIds.has(id)),
    [exitingVisibleIds, excludedHaloIds],
  );
  const filteredModified = useMemo(
    () => modifiedIds.filter((id) => !excludedHaloIds.has(id)),
    [modifiedIds, excludedHaloIds],
  );

  return (
    <>
      {showDiffHalos &&
        (timelineMode || enteredAddedIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'added') && (
          <DiffHalos
            ids={filteredAdded}
            color='#34d399'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {showDiffHalos &&
        (timelineMode || exitingVisibleIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'removed') && (
          <DiffHalos
            ids={filteredRemoved}
            color='#f87171'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {showDiffHalos &&
        (timelineMode || modifiedIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'modified') && (
          <DiffHalos
            ids={filteredModified}
            color='#fbbf24'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {selectedId && (
        <SelectionOrHoverHalo
          nodeId={selectedId}
          variant='selected'
          positions={positions}
          nodeScales={nodeScales}
          isFrozen={isFrozen}
          accentColor={accentColor}
          diagnosticSources={diagnosticSources}
        />
      )}

      {hoveredNodeId && hoveredNodeId !== selectedId && (
        <SelectionOrHoverHalo
          nodeId={hoveredNodeId}
          variant='hovered'
          positions={positions}
          nodeScales={nodeScales}
          isFrozen={isFrozen}
          accentColor={accentColor}
          diagnosticSources={diagnosticSources}
        />
      )}

      <AuditHalos
        auditReport={auditReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={showAuditHalos}
        excludedIds={excludedHaloIds}
        visibleIds={visibleIds}
      />

      <OutdatedHalos
        outdatedReport={outdatedReport}
        auditReport={auditReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={showOutdatedHalos}
        excludedIds={excludedHaloIds}
        visibleIds={visibleIds}
      />

      <ComplexityHalos
        complexityReport={complexityReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={showComplexityHalos}
        excludedIds={excludedHaloIds}
        visibleIds={visibleIds}
        treatHighComplexityAsError={treatHighComplexityAsError}
      />
    </>
  );
});
