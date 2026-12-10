import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { TechConfig } from '@/config/techIcons';
import type { DiffFilterDetail, DiffIsolateDetail, DiffLayer } from '@/components/dom/DiffSelector';
import { buildArchitectureLinks } from '@/lib/architectureMesh';
import { resolveHarmonicColors } from '@/lib/colorHarmony';
import { diffScans } from '@/lib/gitDiff';
import { useStarBloomEvent } from '@/lib/starbloomEvents';
import { calculateSizeBounds } from '@/lib/nodeSize';
import { buildLinks, buildParentMap, getDiffKeptIds } from '@/lib/treeGraph';
import type { AuthorInfo, TargetAction } from './UserParticles';
import { useDiffPlayback } from './useDiffPlayback';

const EMPTY_IDS: string[] = [];
const SYNTHETIC_GROUPS = new Set(['root', 'deps', 'devDeps', 'npm-scripts', 'configs']);

export interface TreeDiffData {
  baseRef: string;
  base: Record<string, TechConfig>;
}

export interface UseTreeDiffStateOptions {
  data: Record<string, TechConfig>;
  diff: TreeDiffData | null;
  author?: AuthorInfo | null;
  targetNodeIds?: string[];
  targetActions?: TargetAction[];
  speed: number;
  timelineMode: boolean;
  showArchitectureMesh: boolean;
  harmonicPalette: boolean | undefined;
  diffStaggerMs: number;
  diffTransitionDuration: number;
  timelineBeamDuration: number;
  unfreezeRef: MutableRefObject<() => void>;
}

/**
 * Computes diff sets, merged graph topology (base ghost nodes, links, parents,
 * harmonic colors, node size bounds), timeline target actions, and diff playback state.
 */
export function useTreeDiffState({
  data,
  diff,
  author,
  targetNodeIds,
  targetActions,
  speed,
  timelineMode,
  showArchitectureMesh,
  harmonicPalette,
  diffStaggerMs,
  diffTransitionDuration,
  timelineBeamDuration,
  unfreezeRef,
}: UseTreeDiffStateOptions) {
  const diffResult = useMemo(() => (diff ? diffScans(diff.base, data, diff.baseRef) : null), [diff, data]);
  const addedIds = useMemo(() => (diffResult ? Array.from(diffResult.added) : EMPTY_IDS), [diffResult]);
  const removedIds = useMemo(() => (diffResult ? Array.from(diffResult.removed) : EMPTY_IDS), [diffResult]);
  const modifiedIds = useMemo(() => (diffResult ? Array.from(diffResult.modified) : EMPTY_IDS), [diffResult]);

  const computedTargetActions = useMemo<TargetAction[]>(() => {
    if (!author) return [];
    if (targetActions && targetActions.length > 0) return targetActions;

    if (diffResult) {
      const actions: TargetAction[] = [];
      for (const id of addedIds) {
        if (!SYNTHETIC_GROUPS.has(id)) actions.push({ id, type: 'added' });
      }
      for (const id of modifiedIds) {
        if (!SYNTHETIC_GROUPS.has(id)) actions.push({ id, type: 'modified' });
      }
      for (const id of removedIds) {
        if (!SYNTHETIC_GROUPS.has(id)) actions.push({ id, type: 'removed' });
      }
      if (actions.length > 0) return actions;

      if (targetNodeIds && targetNodeIds.length > 0) {
        return targetNodeIds.map((id) => ({ id, type: 'modified' as const }));
      }
      const fallbackId = data['package.json'] ? 'package.json' : 'root';
      return [{ id: fallbackId, type: 'modified' }];
    }

    if (targetNodeIds && targetNodeIds.length > 0) {
      return targetNodeIds.map((id) => ({ id, type: 'added' as const }));
    }

    const initialAdded: TargetAction[] = [];
    for (const [id, cfg] of Object.entries(data)) {
      if (SYNTHETIC_GROUPS.has(id) || cfg.kind === 'group') continue;
      if (cfg.kind === 'file' || cfg.kind === 'config' || cfg.kind === 'dep' || cfg.kind === 'devDep') {
        initialAdded.push({ id, type: 'added' });
        if (initialAdded.length >= 64) break;
      }
    }
    if (initialAdded.length > 0) return initialAdded;

    return data['package.json'] ? [{ id: 'package.json', type: 'added' }] : [{ id: 'root', type: 'added' }];
  }, [author, targetActions, targetNodeIds, diffResult, addedIds, modifiedIds, removedIds, data]);

  const rawLayoutData = useMemo(() => {
    if (!diff || removedIds.length === 0) return data;
    const merged: Record<string, TechConfig> = { ...data };
    for (let i = 0; i < removedIds.length; i++) {
      const id = removedIds[i]!;
      const cfg = diff.base[id];
      if (cfg && !(id in merged)) {
        merged[id] = cfg;
      }
    }
    return merged;
  }, [data, diff, removedIds]);

  const architectureLinks = useMemo(
    () => (showArchitectureMesh ? buildArchitectureLinks(rawLayoutData) : []),
    [rawLayoutData, showArchitectureMesh],
  );
  const links = useMemo(() => buildLinks(rawLayoutData), [rawLayoutData]);
  const parentOf = useMemo(() => buildParentMap(links), [links]);

  const effectiveLayoutData = useMemo(() => {
    if (harmonicPalette === false) return rawLayoutData;
    return resolveHarmonicColors(rawLayoutData, links);
  }, [rawLayoutData, links, harmonicPalette]);

  const sizeBounds = useMemo(() => calculateSizeBounds(effectiveLayoutData), [effectiveLayoutData]);

  const [isDiffIsolated, setIsDiffIsolated] = useState(false);
  const [diffLayer, setDiffLayer] = useState<DiffLayer>('all');
  const diffLayerRef = useRef(diffLayer);
  diffLayerRef.current = diffLayer;
  const diffCenterTargetRef = useRef(new THREE.Vector3());
  const diffDesiredDistRef = useRef(35);

  useEffect(() => {
    if (!diff) {
      setIsDiffIsolated(false);
      setDiffLayer('all');
    }
  }, [diff]);

  const hasDiffChanges = addedIds.length > 0 || removedIds.length > 0 || modifiedIds.length > 0;

  const targetDiffIds = useMemo(() => {
    if (diffLayer === 'added') return addedIds;
    if (diffLayer === 'modified') return modifiedIds;
    if (diffLayer === 'removed') return removedIds;
    return [...addedIds, ...removedIds, ...modifiedIds];
  }, [diffLayer, addedIds, removedIds, modifiedIds]);

  const keptIds = useMemo(() => {
    if (!diff || !hasDiffChanges || !isDiffIsolated) return null;
    return getDiffKeptIds(targetDiffIds, parentOf);
  }, [diff, hasDiffChanges, isDiffIsolated, targetDiffIds, parentOf]);

  const unchangedIds = useMemo(() => {
    if (!keptIds || !isDiffIsolated) return EMPTY_IDS;
    const list: string[] = [];
    const keys = Object.keys(rawLayoutData);
    for (let i = 0; i < keys.length; i++) {
      const id = keys[i]!;
      if (!keptIds.has(id)) list.push(id);
    }
    return list;
  }, [keptIds, isDiffIsolated, rawLayoutData]);

  const playback = useDiffPlayback({
    active: diff !== null,
    addedIds,
    removedIds,
    collapsedIds: unchangedIds,
    staggerMs: timelineMode ? Math.max(12, Math.round(65 / Math.max(1, speed))) : diffStaggerMs,
    preRollMs: timelineMode ? 0 : undefined,
    transitionSeconds: timelineMode
      ? Math.max(0.14, Math.min(diffTransitionDuration, 0.34 / Math.sqrt(Math.max(1, speed))))
      : diffTransitionDuration,
  });

  const timelineHaloLifespan = useMemo(
    () =>
      timelineMode
        ? {
            holdSeconds: Math.max(0.3, timelineBeamDuration) + 1.0,
            fadeSeconds: 1.0,
          }
        : undefined,
    [timelineMode, timelineBeamDuration],
  );

  const addedSet = useMemo(() => new Set(addedIds), [addedIds]);
  const removedSet = useMemo(() => new Set(removedIds), [removedIds]);
  const modifiedSet = useMemo(() => new Set(modifiedIds), [modifiedIds]);
  const enteredSet = useMemo(() => new Set(playback.entered), [playback.entered]);
  const exitingSet = useMemo(() => new Set(playback.exiting), [playback.exiting]);
  const goneSet = useMemo(() => new Set(playback.gone), [playback.gone]);
  const collapsingSet = useMemo(() => new Set(playback.collapsing), [playback.collapsing]);

  const hidden = useMemo(() => {
    const set = new Set<string>();
    if (diffResult) {
      for (let i = 0; i < addedIds.length; i++) {
        const id = addedIds[i]!;
        if (!enteredSet.has(id)) set.add(id);
      }
      for (let i = 0; i < playback.gone.length; i++) {
        set.add(playback.gone[i]!);
      }
      for (let i = 0; i < playback.collapsed.length; i++) {
        set.add(playback.collapsed[i]!);
      }
    }
    return set;
  }, [diffResult, addedIds, enteredSet, playback.gone, playback.collapsed]);

  const enteredAddedIds = useMemo(() => addedIds.filter((id) => enteredSet.has(id)), [addedIds, enteredSet]);
  const exitingVisibleIds = useMemo(
    () => playback.exiting.filter((id) => !goneSet.has(id)),
    [playback.exiting, goneSet],
  );

  useStarBloomEvent<DiffIsolateDetail>('starbloom:diffisolate', (detail) => {
    if (detail) {
      setIsDiffIsolated(detail.isolate);
      unfreezeRef.current();
    }
  });

  useStarBloomEvent<DiffFilterDetail>('starbloom:difffilter', (detail) => {
    if (detail?.layer) {
      setDiffLayer(detail.layer);
      unfreezeRef.current();
    }
  });

  return {
    diffResult,
    addedIds,
    removedIds,
    modifiedIds,
    computedTargetActions,
    rawLayoutData,
    architectureLinks,
    links,
    parentOf,
    effectiveLayoutData,
    sizeBounds,
    diffLayer,
    diffLayerRef,
    diffCenterTargetRef,
    diffDesiredDistRef,
    playback,
    timelineHaloLifespan,
    addedSet,
    removedSet,
    modifiedSet,
    exitingSet,
    collapsingSet,
    hidden,
    enteredAddedIds,
    exitingVisibleIds,
  };
}
