import * as THREE from 'three';
import { memo, useMemo, useRef, useEffect, useState, useCallback, ReactNode, type MutableRefObject } from 'react';
import { useFrame, useThree, GroupProps } from '@react-three/fiber';

import {
  NodeAtom,
  iconRegistry,
  DefaultIcon,
  useForceLayout,
  useProgressiveCount,
  ForceNodeData,
  InstancedIconMesh,
  buildInstancedIconGroups,
  canInstanceIcons,
  collectInstancedIds,
  getSvgIconMeta,
} from './NodeAtom';
import {
  registerUnfreeze,
  registerPulse,
  registerSprout,
  registerAssemblyControl,
  setProjectPhysicsSettled,
} from './physicsControl';
import { useSettings } from '@/context/SettingsContext';
import { InstancedConnectionLines } from './InstancedConnectionLines';
import { PresentationMode } from './PresentationMode';
import { ArchitectureMesh } from './ArchitectureMesh';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import { readSettingsPanelWidth } from '@/lib/panelLayout';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';
import { emit, useStarBloomEvent, type FlyToNodeDetail } from '@/lib/starbloomEvents';
import { resolveConnectionLineColor } from '@/lib/themeSurface';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';
import { resolveEffectiveIcons } from '../../lib/treeGraph';
import type { TechConfig } from '@/config/techIcons';
import { calculateNodeScale } from '@/lib/nodeSize';
import { UserParticles, AuthorInfo, TargetAction } from './UserParticles';
import { useTreeCamera, calculateFocusDistance } from './useTreeCamera';
import { useTreeSelection } from './useTreeSelection';
import { useTreeDiffState } from './useTreeDiffState';
import { TreeHalosLayer } from './TreeHalosLayer';

export { calculateFocusDistance };

export interface TreeDiff {
  baseRef: string;
  /** Scan of the base ref, used to render the removed nodes as ghosts. */
  base: Record<string, TechConfig>;
}

interface TreeProps extends GroupProps {
  /** Project data: map of node id → TechConfig. Injected by the caller. */
  data: Record<string, TechConfig>;
  /** Called when a node is clicked. The caller decides navigation. */
  onNodeClick?: (nodeId: string) => void;
  positionY?: number;
  scale?: number;
  /** When set, plays an added/removed diff against this base scan. */
  diff?: TreeDiff | null;
  /** Currently selected node ID (optional controlled state). */
  selectedNodeId?: string | null;
  /** Callback when node selection changes. */
  onNodeSelect?: (nodeId: string | null) => void;
  /** Security audit report to highlight vulnerable packages with 3D alert halos. */
  auditReport?: AuditReport | null;
  /** Outdated dependencies report to highlight packages with newer releases. */
  outdatedReport?: OutdatedReport | null;
  /** Code complexity and hotspots report to highlight high cognitive complexity files. */
  complexityReport?: ComplexityReport | null;
  /** Git author for Gource-style commit replay & 3D avatars */
  author?: AuthorInfo | null;
  /** Multiple simultaneous Git authors (e.g. grouped Time-mode buckets) */
  authors?: AuthorInfo[];
  /** Distinct author names appearing within the next lookahead commits */
  upcomingAuthors?: string[];
  /** Minimum laser beam lifespan (seconds) so beams bridge until next commit - 1s */
  minBeamDurationSec?: number;
  /** Unique commit+reset key so restarting on the same commit #0 re-triggers first-commit lasers */
  commitKey?: string;
  /** Target node IDs touched by current commit */
  targetNodeIds?: string[];
  /** Explicit per-target actions (added = green, modified = yellow, removed = red) */
  targetActions?: TargetAction[];
  /** Playback speed multiplier (0.5x, 1x, 2x, 5x, 10x, 50x, 100x) */
  speed?: number;
  /**
   * Keeps the force layout frozen while a diff plays. Timeline replay walks
   * history commit by commit, and re-running the O(N²) repulsion on every step
   * made a 10k-node starbloom take seconds per commit; the diff choreography alone
   * is enough there.
   */
  stableDiffLayout?: boolean;
  /** Pre-settles & freezes the initial force layout (no bloom animation on mid-history timeline ranges) */
  freezeInitialLayout?: boolean;
  /** Incremented when switching to a new mid-history window baseline so layout re-settles cleanly off-screen */
  layoutResetKey?: number;
  /** Called when asynchronous off-screen baseline settling starts or completes */
  onBaselineSettlingChange?: (settling: boolean) => void;
  /** Called with the latest settled layoutResetKey once baseline settling has finished */
  onBaselineSettled?: (settledResetKey: number) => void;
  /** Enables Timeline camera director (rotates & zooms smoothly toward active commit clusters) */
  timelineMode?: boolean;
}

const EMPTY_SET: Set<string> = new Set();
const noopRaycast = () => {};

interface PhysicsNodeState {
  group: THREE.Group;
  parentId?: string;
  exiting: boolean;
  synced: boolean;
  exitProgress: number;
  exitFrom: THREE.Vector3;
  pos?: THREE.Vector3;
  parentPos?: THREE.Vector3;
}

const PhysicsNode = memo(function PhysicsNode({
  nodeId,
  parentId,
  exiting = false,
  registryRef,
  registryDirtyRef,
  children,
}: {
  nodeId: string;
  parentId?: string;
  exiting?: boolean;
  registryRef: MutableRefObject<Map<string, PhysicsNodeState>>;
  registryDirtyRef: MutableRefObject<boolean>;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const stateRef = useRef<PhysicsNodeState | null>(null);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const registry = registryRef.current;
    const entry: PhysicsNodeState = {
      group,
      parentId,
      exiting,
      synced: false,
      exitProgress: 0,
      exitFrom: new THREE.Vector3(),
    };
    stateRef.current = entry;
    registry.set(nodeId, entry);
    registryDirtyRef.current = true;
    return () => {
      registry.delete(nodeId);
      registryDirtyRef.current = true;
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId, registryRef]);

  useEffect(() => {
    const entry = stateRef.current;
    if (!entry) return;
    if (entry.parentId !== parentId) {
      entry.parentId = parentId;
      entry.synced = false;
      registryDirtyRef.current = true;
    }
    if (entry.exiting !== exiting) {
      entry.exiting = exiting;
      registryDirtyRef.current = true;
      if (exiting) {
        entry.exitProgress = 0;
      } else {
        entry.synced = false;
        entry.group.scale.set(1, 1, 1);
      }
    }
  }, [parentId, exiting, registryDirtyRef]);

  return (
    <group ref={groupRef} name={`physics-node:${nodeId}`} position={[0, 0, 0]}>
      {children}
    </group>
  );
});

const lineDirection = new THREE.Vector3();
const lineMidPoint = new THREE.Vector3();
const lineUp = new THREE.Vector3(0, 1, 0);
const lineQuaternion = new THREE.Quaternion();

export const defaultCylinderGeometry = new THREE.CylinderGeometry(0.025, 0.025, 1, 8, 1, true);
export const highlightedCylinderGeometry = new THREE.CylinderGeometry(0.05, 0.05, 1, 8, 1, true);

export const defaultLinkMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 });
export const addedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.75 });
export const modifiedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.75 });
export const spotlightLinkMaterial = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.95,
});
export const dimmedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1 });

export const DynamicConnectionLine = memo(function DynamicConnectionLine({
  sourceId,
  targetId,
  positions,
  isFrozen,
  diffState = 'default',
  widthMultiplier = 1,
  lineWidth,
}: {
  sourceId: string;
  targetId: string;
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  diffState?: 'added' | 'modified' | 'spotlight' | 'dimmed' | 'default';
  widthMultiplier?: number;
  lineWidth?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const syncedRef = useRef(false);
  const lastWidthMultiplierRef = useRef(widthMultiplier);
  const lastLineWidthRef = useRef(lineWidth);

  useEffect(() => {
    if (lastWidthMultiplierRef.current !== widthMultiplier || lastLineWidthRef.current !== lineWidth) {
      lastWidthMultiplierRef.current = widthMultiplier;
      lastLineWidthRef.current = lineWidth;
      syncedRef.current = false;
    }
  }, [widthMultiplier, lineWidth]);

  useFrame(() => {
    if (isFrozen() && syncedRef.current) return;
    const source = positions.get(sourceId);
    const target = positions.get(targetId);
    if (!source || !target || !meshRef.current) return;

    lineDirection.subVectors(target, source);
    const distance = lineDirection.length();
    lineMidPoint.addVectors(source, target).multiplyScalar(0.5);

    meshRef.current.position.copy(lineMidPoint);

    lineQuaternion.setFromUnitVectors(lineUp, lineDirection.normalize());
    meshRef.current.quaternion.copy(lineQuaternion);

    const baseRadius = lineWidth ?? 0.025;
    const scaleFactor = (baseRadius / 0.025) * widthMultiplier;
    meshRef.current.scale.set(scaleFactor, distance, scaleFactor);
    syncedRef.current = true;
  });

  const geometry =
    diffState === 'spotlight' || (diffState !== 'default' && diffState !== 'dimmed' && widthMultiplier <= 1)
      ? highlightedCylinderGeometry
      : defaultCylinderGeometry;

  const material =
    diffState === 'added'
      ? addedLinkMaterial
      : diffState === 'modified'
        ? modifiedLinkMaterial
        : diffState === 'spotlight'
          ? spotlightLinkMaterial
          : diffState === 'dimmed'
            ? dimmedLinkMaterial
            : defaultLinkMaterial;

  return <mesh ref={meshRef} geometry={geometry} material={material} />;
});

const KIND_PRIORITY: Record<string, number> = {
  group: 0,
  dep: 1,
  devDep: 2,
  folder: 3,
  file: 4,
  config: 5,
};

const REVEAL_BATCH_SIZE = 5;
const REVEAL_DELAY_MS = 100;
const SETTLE_EPSILON = 0.01;
const SETTLE_FRAMES = 45;

function isIconInstancingDisabledForMeasurement(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('instancing') === 'off';
}

function syncPhysicsRegistry(
  registry: Map<string, PhysicsNodeState>,
  positions: Map<string, THREE.Vector3>,
  camera: THREE.Camera,
  frozen: boolean,
  culling: boolean,
  occlusionLimit: number,
  selectedId: string | null,
  scale: number,
  positionY: number,
  delta: number,
  registryDirtyRef: MutableRefObject<boolean>,
  exitingActiveRef: MutableRefObject<boolean>,
): void {
  if (registry.size === 0) return;

  const justRefreshed = registryDirtyRef.current;
  if (justRefreshed) {
    registry.forEach((entry, nodeId) => {
      entry.pos = positions.get(nodeId);
      entry.parentPos = entry.parentId ? positions.get(entry.parentId) : undefined;
    });
    registryDirtyRef.current = false;
  }

  if (frozen && !culling && !justRefreshed && !exitingActiveRef.current) return;

  const rootPos = positions.get('root');
  const limitSq = occlusionLimit * occlusionLimit;
  let hasExiting = false;

  registry.forEach((entry, nodeId) => {
    const pos = entry.pos;
    if (!pos) return;
    const { group, parentId, exiting } = entry;
    if (exiting) hasExiting = true;

    if (culling) {
      const dx = camera.position.x - pos.x * scale;
      const dy = camera.position.y - (positionY + pos.y * scale);
      const dz = camera.position.z - pos.z * scale;
      const shouldShow = nodeId === selectedId || dx * dx + dy * dy + dz * dz <= limitSq;
      if (group.visible !== shouldShow) group.visible = shouldShow;
    } else if (!group.visible) {
      group.visible = true;
    }

    if (exiting) {
      if (entry.exitProgress === 0) entry.exitFrom.copy(group.position);
      entry.exitProgress = Math.min(1, entry.exitProgress + delta / DIFF_TRANSITION_S);

      const target = entry.parentPos ?? rootPos;
      const t = entry.exitProgress * entry.exitProgress;
      group.position.set(
        entry.exitFrom.x + ((target?.x ?? 0) - entry.exitFrom.x) * t,
        entry.exitFrom.y + ((target?.y ?? 0) - entry.exitFrom.y) * t,
        entry.exitFrom.z + ((target?.z ?? 0) - entry.exitFrom.z) * t,
      );
      const s = Math.max(0.0001, 1 - t);
      group.scale.set(s, s, s);
      return;
    }

    const wasSynced = entry.synced;
    if (frozen && wasSynced) return;

    group.position.set(pos.x, pos.y, pos.z);
    entry.synced = true;

    const parentPos = entry.parentPos;
    if (parentId && parentPos) {
      const targetYaw = Math.atan2(pos.x - parentPos.x, pos.z - parentPos.z);
      if (!wasSynced) {
        group.rotation.y = targetYaw;
      } else {
        const current = group.rotation.y;
        const diffAngle = Math.atan2(Math.sin(targetYaw - current), Math.cos(targetYaw - current));
        group.rotation.y = current + diffAngle * 0.08;
      }
    }
  });

  exitingActiveRef.current = hasExiting;
}

function shouldFreezeAfterSettle(
  velocities: Map<string, THREE.Vector3>,
  stableDiffLayout: boolean,
  activeFramesRef: MutableRefObject<number>,
  settleCounterRef: MutableRefObject<number>,
): boolean {
  activeFramesRef.current += 1;

  let maxSpeed = 0;
  let totalSpeed = 0;
  let count = 0;
  velocities.forEach((vel) => {
    const speed = vel.length();
    if (speed > maxSpeed) maxSpeed = speed;
    totalSpeed += speed;
    count += 1;
  });

  const avgSpeed = count > 0 ? totalSpeed / count : 0;
  const isQuiet = maxSpeed < SETTLE_EPSILON || (avgSpeed < 0.003 && maxSpeed < SETTLE_EPSILON * 2.2);
  const isTimedSettled = stableDiffLayout
    ? activeFramesRef.current > 120
    : activeFramesRef.current > 240 && avgSpeed < 0.008 && maxSpeed < SETTLE_EPSILON * 3.5;

  if (isQuiet || isTimedSettled) {
    settleCounterRef.current += 1;
    return settleCounterRef.current >= SETTLE_FRAMES;
  }

  settleCounterRef.current = 0;
  return false;
}

export default function Tree({
  data,
  onNodeClick,
  positionY = -4,
  scale = 0.5,
  diff = null,
  selectedNodeId,
  onNodeSelect,
  auditReport: auditReportProp,
  outdatedReport: outdatedReportProp,
  complexityReport: complexityReportProp,
  author,
  authors,
  upcomingAuthors,
  minBeamDurationSec,
  commitKey,
  targetNodeIds,
  targetActions,
  speed = 1,
  stableDiffLayout = false,
  freezeInitialLayout = false,
  layoutResetKey,
  onBaselineSettlingChange,
  onBaselineSettled,
  timelineMode = false,
  ...props
}: TreeProps) {
  const { camera } = useThree();
  const { settings, surfaceMode, updateSetting } = useSettings();

  useEffect(() => {
    const color = settings.connectionLineColor || '#ffffff';
    const intensity = settings.connectionLineIntensity ?? 0.35;
    defaultLinkMaterial.color.set(color);
    defaultLinkMaterial.opacity = intensity;
    defaultLinkMaterial.needsUpdate = true;

    dimmedLinkMaterial.color.set(color);
    dimmedLinkMaterial.opacity = Math.max(0.02, intensity * 0.28);
    dimmedLinkMaterial.needsUpdate = true;
  }, [settings.connectionLineColor, settings.connectionLineIntensity]);

  const {
    selectedId,
    selectedIdRef,
    hoveredNodeId,
    isPresentationActive,
    isPresentationActiveRef,
    setIsPresentationActive,
    handleSelect,
    handleAtomPointerOver,
    handleAtomPointerOut,
    handleAtomClick,
    handlePointerMissed,
    pointerDownInfoRef,
  } = useTreeSelection({
    camera,
    timelineMode,
    selectedNodeId,
    onNodeSelect,
    onNodeClick,
  });

  const [internalAuditReport, setInternalAuditReport] = useState<AuditReport | null>(auditReportProp ?? null);
  const auditReport = auditReportProp !== undefined ? auditReportProp : internalAuditReport;
  useStarBloomEvent<AuditReport>('starbloom:auditreport', (detail) => {
    if (detail) setInternalAuditReport(detail);
  });

  const [internalOutdatedReport, setInternalOutdatedReport] = useState<OutdatedReport | null>(
    outdatedReportProp ?? null,
  );
  const outdatedReport = outdatedReportProp !== undefined ? outdatedReportProp : internalOutdatedReport;
  useStarBloomEvent<OutdatedReport>('starbloom:outdatedreport', (detail) => {
    if (detail) setInternalOutdatedReport(detail);
  });

  const [internalComplexityReport, setInternalComplexityReport] = useState<ComplexityReport | null>(
    complexityReportProp ?? null,
  );
  const complexityReport = complexityReportProp !== undefined ? complexityReportProp : internalComplexityReport;
  useStarBloomEvent<ComplexityReport>('starbloom:complexityreport', (detail) => {
    if (detail) setInternalComplexityReport(detail);
  });

  useStarBloomEvent<{ enabled?: boolean }>('starbloom:togglemesh', (detail) => {
    if (detail && detail.enabled !== undefined) return;
    updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
  });

  const unfreezeRef = useRef<() => void>(() => {});

  const {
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
  } = useTreeDiffState({
    data,
    diff,
    author,
    targetNodeIds,
    targetActions,
    speed,
    timelineMode,
    showArchitectureMesh: settings.showArchitectureMesh,
    harmonicPalette: settings.harmonicPalette,
    diffStaggerMs: settings.diffStaggerMs,
    diffTransitionDuration: settings.diffTransitionDuration,
    timelineBeamDuration: settings.timelineBeamDuration,
    unfreezeRef,
  });

  const showAuditHalos = settings.showAuditHalos !== false;
  const showOutdatedHalos = settings.showOutdatedHalos !== false;
  const showComplexityHalos = settings.showComplexityHalos !== false;

  const diagnosticSources = useMemo<NodeDiagnosticSources>(
    () => ({
      auditReport: showAuditHalos ? auditReport : null,
      outdatedReport: showOutdatedHalos ? outdatedReport : null,
      complexityReport: showComplexityHalos ? complexityReport : null,
      removedIds: removedSet,
      modifiedIds: modifiedSet,
      treatHighComplexityAsError: settings.treatHighComplexityAsError,
    }),
    [
      auditReport,
      outdatedReport,
      complexityReport,
      showAuditHalos,
      showOutdatedHalos,
      showComplexityHalos,
      removedSet,
      modifiedSet,
      settings.treatHighComplexityAsError,
    ],
  );

  const excludedHaloIds = useMemo(() => {
    const hoverStatus = hoveredNodeId ? getNodeDiagnosticLevel(hoveredNodeId, diagnosticSources) : 'none';
    const hasHoverDiagnostic = Boolean(hoveredNodeId && hoverStatus !== 'none');
    if (!selectedId && !hasHoverDiagnostic) return EMPTY_SET;
    const set = new Set<string>();
    if (selectedId) set.add(selectedId);
    if (hoveredNodeId && hasHoverDiagnostic) set.add(hoveredNodeId);
    return set;
  }, [selectedId, hoveredNodeId, diagnosticSources]);

  const nodes = useMemo(() => {
    const map = new Map<string, ForceNodeData>();
    for (const [name, config] of Object.entries(rawLayoutData)) {
      map.set(name, {
        id: name,
        label: config.label,
        kind: config.kind,
        yTarget: config.yTarget,
        parentId: parentOf.get(name),
      });
    }
    return map;
  }, [rawLayoutData, parentOf]);

  const effectiveIcons = useMemo(() => {
    if (settings.iconInheritance === false) {
      const directMap = new Map<string, string | null>();
      for (const [id, cfg] of Object.entries(rawLayoutData)) {
        directMap.set(id, cfg.icon ?? null);
      }
      return directMap;
    }
    return resolveEffectiveIcons(parentOf, rawLayoutData);
  }, [parentOf, rawLayoutData, settings.iconInheritance]);

  const nodesArray = useMemo(
    () =>
      Array.from(nodes.values()).sort(
        (a, b) => (KIND_PRIORITY[a.kind ?? ''] ?? 99) - (KIND_PRIORITY[b.kind ?? ''] ?? 99),
      ),
    [nodes],
  );

  const renderNodes = useMemo(() => nodesArray.filter((node) => !hidden.has(node.id)), [nodesArray, hidden]);

  const revealAll = diff !== null;
  const effectiveBatchSize = settings.fastPhysics ? 80 : (settings.assemblyBatchSize ?? REVEAL_BATCH_SIZE);
  const effectiveInitialCount = settings.fastPhysics ? 60 : (settings.assemblyBatchSize ?? REVEAL_BATCH_SIZE);
  const revealDelay = settings.fastPhysics
    ? Math.min(settings.assemblyDelay ?? REVEAL_DELAY_MS, 16)
    : (settings.assemblyDelay ?? REVEAL_DELAY_MS);
  const revealedCount = useProgressiveCount(nodesArray.length, effectiveInitialCount, effectiveBatchSize, revealDelay);
  const [videoAssemblyCount, setVideoAssemblyCount] = useState<number | null>(null);
  const videoAssemblyElapsedRef = useRef(0);
  const videoAssemblyDurationRef = useRef(18);
  const videoAssemblyExplicitDurationRef = useRef(false);
  const videoAssemblyActiveRef = useRef(false);
  const effectiveRevealedCount = videoAssemblyCount !== null ? videoAssemblyCount : revealedCount;
  const revealedIds = useMemo(() => {
    if (revealAll) return null;
    return new Set(nodesArray.slice(0, effectiveRevealedCount).map((node) => node.id));
  }, [revealAll, nodesArray, effectiveRevealedCount]);

  const activeIds = useMemo(() => {
    if (revealedIds) return revealedIds;
    const set = new Set<string>();
    for (let i = 0; i < renderNodes.length; i++) set.add(renderNodes[i]!.id);
    return set;
  }, [revealedIds, renderNodes]);

  const {
    positions,
    velocities,
    update,
    reset,
    freeze,
    unfreeze,
    isFrozen,
    isSettling,
    settledVersion,
    settledResetKey,
    pulse,
    triggerSprout,
  } = useForceLayout(nodes, links, {
    repulsionStrength: settings.repulsionStrength,
    springStrength: settings.springStrength,
    springRestLength: settings.springRestLength,
    damping: settings.damping,
    centerForce: settings.centerForce,
    sproutStrength: settings.sproutStrength,
    activeIds,
    boxContained: settings.boxContained,
    boxSize: settings.boxSize,
    fastPhysics: settings.fastPhysics,
    stableLayout: stableDiffLayout,
    freezeInitialLayout,
    layoutResetKey,
  });

  const settleCounterRef = useRef(0);
  const activeFramesRef = useRef(0);
  const physicsRegistryRef = useRef<Map<string, PhysicsNodeState>>(new Map());
  const registryDirtyRef = useRef(true);
  const exitingActiveRef = useRef(false);

  useEffect(() => {
    physicsRegistryRef.current.forEach((entry) => {
      entry.synced = false;
    });
    registryDirtyRef.current = true;
  }, [layoutResetKey, settledVersion]);

  useEffect(() => {
    onBaselineSettlingChange?.(isSettling);
  }, [isSettling, onBaselineSettlingChange]);

  useEffect(() => {
    if (!isSettling) {
      onBaselineSettled?.(settledResetKey);
    }
  }, [isSettling, settledResetKey, onBaselineSettled]);

  const stableDiffLayoutRef = useRef(stableDiffLayout);
  stableDiffLayoutRef.current = stableDiffLayout;

  const handleUnfreeze = useCallback(() => {
    activeFramesRef.current = 0;
    settleCounterRef.current = 0;
    unfreeze();
  }, [unfreeze]);
  unfreezeRef.current = handleUnfreeze;

  const handleCameraUnfreeze = useCallback(() => {
    // Timeline/diff replays use stableDiffLayout specifically to avoid re-blooming
    // on manual zoom/orbit interactions, even when paused.
    if (stableDiffLayoutRef.current) return;
    handleUnfreeze();
  }, [handleUnfreeze]);

  useEffect(() => registerUnfreeze(handleCameraUnfreeze), [handleCameraUnfreeze]);
  useEffect(() => registerPulse(pulse), [pulse]);

  const prevBoxContainedRef = useRef(settings.boxContained);
  const prevBoxSizeRef = useRef(settings.boxSize);
  useEffect(() => {
    if (prevBoxContainedRef.current !== settings.boxContained || prevBoxSizeRef.current !== settings.boxSize) {
      prevBoxContainedRef.current = settings.boxContained;
      prevBoxSizeRef.current = settings.boxSize;
      handleUnfreeze();
      pulse(0.25);
    }
  }, [settings.boxContained, settings.boxSize, handleUnfreeze, pulse]);

  useEffect(() => {
    if (stableDiffLayout) return;
    handleUnfreeze();
  }, [effectiveRevealedCount, handleUnfreeze, stableDiffLayout]);

  useEffect(() => {
    if (settings.autoFreeze === false) pulse(0.35);
  }, [settings.autoFreeze, pulse]);

  const prevDiffRef = useRef<TreeDiff | null>(diff);
  const lastCollapsedRef = useRef<string[]>([]);
  const sproutedIdsRef = useRef<Set<string>>(new Set());
  const [, setSproutCount] = useState(0);
  const sproutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const diffTransitionSecRef = useRef(settings.diffTransitionDuration ?? DIFF_TRANSITION_S);
  diffTransitionSecRef.current = settings.diffTransitionDuration ?? DIFF_TRANSITION_S;

  useEffect(() => {
    return registerSprout(() => {
      triggerSprout();
      const childIds = nodesArray.filter((n) => n.id !== 'root' && n.parentId).map((n) => n.id);
      sproutedIdsRef.current = new Set(childIds);
      setSproutCount((c: number) => c + 1);
      prevRevealedCountRef.current = 0;
      creationFrontierIdsRef.current = [];
      if (sproutTimerRef.current) clearTimeout(sproutTimerRef.current);
      sproutTimerRef.current = setTimeout(
        () => {
          sproutedIdsRef.current.clear();
          setSproutCount((c: number) => c + 1);
        },
        Math.max(250, diffTransitionSecRef.current * 1000),
      );
    });
  }, [triggerSprout, nodesArray]);

  useEffect(() => {
    return registerAssemblyControl({
      reset: (durationSec) => {
        videoAssemblyActiveRef.current = true;
        videoAssemblyElapsedRef.current = 0;
        const hasExplicit = typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0;
        videoAssemblyExplicitDurationRef.current = hasExplicit;
        videoAssemblyDurationRef.current = hasExplicit ? durationSec : 18;
        const initial = Math.min(effectiveInitialCount, nodesArray.length);
        prevRevealedCountRef.current = 0;
        creationFrontierIdsRef.current = [];
        setProjectPhysicsSettled(false);
        setVideoAssemblyCount(initial);
        reset();
        unfreeze();
      },
      step: (dtSec) => {
        if (!videoAssemblyActiveRef.current) return;
        videoAssemblyElapsedRef.current += Math.max(0, dtSec);
        const total = nodesArray.length;
        const initial = Math.min(effectiveInitialCount, total);
        const batchSize = Math.max(1, effectiveBatchSize);
        const totalBatches = Math.max(1, Math.ceil(Math.max(0, total - initial) / batchSize));
        const intervalSec = videoAssemblyExplicitDurationRef.current
          ? Math.min(revealDelay / 1000, Math.max(0.016, (videoAssemblyDurationRef.current * 0.78) / totalBatches))
          : Math.max(0.016, revealDelay / 1000);
        const targetCount = Math.min(
          total,
          initial + Math.floor(videoAssemblyElapsedRef.current / Math.max(0.001, intervalSec)) * batchSize,
        );
        setVideoAssemblyCount((prev) => (prev === null || targetCount > prev ? targetCount : prev));
      },
      stop: () => {
        videoAssemblyActiveRef.current = false;
        setProjectPhysicsSettled(false);
        setVideoAssemblyCount(null);
      },
    });
  }, [nodesArray.length, effectiveInitialCount, effectiveBatchSize, revealDelay, reset, unfreeze]);

  if (playback.collapsed.length > 0) {
    lastCollapsedRef.current = playback.collapsed;
  }

  useEffect(() => {
    if (prevDiffRef.current !== diff) {
      if (prevDiffRef.current !== null && diff === null && lastCollapsedRef.current.length > 0) {
        sproutedIdsRef.current = new Set(lastCollapsedRef.current);
        setSproutCount((c: number) => c + 1);
        const timer = setTimeout(() => {
          sproutedIdsRef.current.clear();
          lastCollapsedRef.current = [];
          setSproutCount((c: number) => c + 1);
        }, diffTransitionSecRef.current * 1000);
        prevDiffRef.current = diff;
        if (!stableDiffLayoutRef.current) handleUnfreeze();
        return () => clearTimeout(timer);
      }
      prevDiffRef.current = diff;
      if (!stableDiffLayoutRef.current) handleUnfreeze();
    }
  }, [diff, handleUnfreeze]);

  const prevCollapsedCountRef = useRef(0);
  useEffect(() => {
    if (playback.collapsed.length !== prevCollapsedCountRef.current) {
      prevCollapsedCountRef.current = playback.collapsed.length;
      if (!stableDiffLayoutRef.current) handleUnfreeze();
    }
  }, [playback.collapsed.length, handleUnfreeze]);

  const playbackActiveRef = useRef(playback.active);
  playbackActiveRef.current = playback.active;
  const autoFreezeRef = useRef(settings.autoFreeze);
  autoFreezeRef.current = settings.autoFreeze;
  const occlusionCullingRef = useRef(settings.occlusionCulling);
  occlusionCullingRef.current = settings.occlusionCulling;
  const occlusionDistanceRef = useRef(settings.occlusionCullingDistance);
  occlusionDistanceRef.current = settings.occlusionCullingDistance;

  const settingsWidthRef = useRef(0);
  const panelRecenterRef = useRef(false);
  useEffect(() => {
    settingsWidthRef.current = readSettingsPanelWidth();
    const onLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      const next = detail && typeof detail.width === 'number' ? detail.width : readSettingsPanelWidth();
      if (next !== settingsWidthRef.current) {
        settingsWidthRef.current = next;
        panelRecenterRef.current = true;
      }
    };
    window.addEventListener('starbloom:settingslayout', onLayout);
    window.addEventListener('starbloom:panellayout', onLayout);
    return () => {
      window.removeEventListener('starbloom:settingslayout', onLayout);
      window.removeEventListener('starbloom:panellayout', onLayout);
    };
  }, []);

  useFrame((_, delta) => {
    const frozen = isFrozen();
    if (!frozen) update(delta);
    if (!timelineMode) {
      setProjectPhysicsSettled(frozen && (!revealedIds || revealedIds.size >= nodesArray.length));
    }

    syncPhysicsRegistry(
      physicsRegistryRef.current,
      positions,
      camera,
      frozen,
      occlusionCullingRef.current,
      occlusionDistanceRef.current,
      selectedIdRef.current,
      scale,
      positionY,
      delta,
      registryDirtyRef,
      exitingActiveRef,
    );

    if (frozen) return;

    if (playbackActiveRef.current || (revealedIds && revealedIds.size < nodesArray.length)) {
      settleCounterRef.current = 0;
      activeFramesRef.current = 0;
      return;
    }

    if (autoFreezeRef.current === false) {
      settleCounterRef.current = 0;
      return;
    }

    if (shouldFreezeAfterSettle(velocities, stableDiffLayout, activeFramesRef, settleCounterRef)) {
      freeze();
    }
  });

  const renderLinks = useMemo(
    () =>
      links.filter(
        (link) =>
          !hidden.has(link.source) &&
          !hidden.has(link.target) &&
          !exitingSet.has(link.source) &&
          !exitingSet.has(link.target) &&
          !collapsingSet.has(link.source) &&
          !collapsingSet.has(link.target),
      ),
    [links, hidden, exitingSet, collapsingSet],
  );

  const visibleNodes = useMemo(
    () => (revealedIds ? renderNodes.filter((node) => revealedIds.has(node.id)) : renderNodes),
    [renderNodes, revealedIds],
  );

  const visibleLinks = useMemo(
    () =>
      revealedIds
        ? renderLinks.filter((link) => revealedIds.has(link.source) && revealedIds.has(link.target))
        : renderLinks,
    [renderLinks, revealedIds],
  );

  const nodeScales = useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, config] of Object.entries(effectiveLayoutData)) {
      map.set(
        id,
        calculateNodeScale(
          config,
          sizeBounds,
          settings.minNodeScale ?? 0.7,
          settings.maxNodeScale ?? 2.2,
          settings.proportionalSizing ?? true,
        ),
      );
    }
    return map;
  }, [effectiveLayoutData, sizeBounds, settings.minNodeScale, settings.maxNodeScale, settings.proportionalSizing]);

  const prevRevealedCountRef = useRef(0);
  const creationFrontierIdsRef = useRef<string[]>([]);
  const creationFrontierVersionRef = useRef(0);
  const activeLaserNodeIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (revealAll || timelineMode) {
      creationFrontierIdsRef.current = [];
      prevRevealedCountRef.current = effectiveRevealedCount;
      return;
    }
    if (effectiveRevealedCount < prevRevealedCountRef.current) {
      prevRevealedCountRef.current = effectiveRevealedCount;
    }
    if (effectiveRevealedCount > prevRevealedCountRef.current) {
      if (prevRevealedCountRef.current > 0 || effectiveRevealedCount < nodesArray.length) {
        const deltaCount = Math.max(1, effectiveRevealedCount - prevRevealedCountRef.current);
        const frontierCount = Math.min(48, Math.max(deltaCount, effectiveBatchSize));
        const startIdx = Math.max(0, effectiveRevealedCount - frontierCount);
        creationFrontierIdsRef.current = nodesArray.slice(startIdx, effectiveRevealedCount).map((n) => n.id);
        creationFrontierVersionRef.current += 1;
      }
      prevRevealedCountRef.current = effectiveRevealedCount;
    }
  }, [effectiveRevealedCount, nodesArray, revealAll, timelineMode, effectiveBatchSize]);

  useTreeCamera({
    positions,
    isFrozen,
    scale,
    positionY,
    visibleNodes,
    visibleLinksCount: visibleLinks.length,
    renderNodes,
    revealedIds,
    rawLayoutData,
    effectiveLayoutData,
    nodeScales,
    selectedId,
    handleSelect,
    settings,
    timelineMode,
    diffBaseRef: diff?.baseRef,
    addedIds,
    removedIds,
    modifiedIds,
    diffLayerRef,
    diffCenterTargetRef,
    diffDesiredDistRef,
    computedTargetActions,
    targetNodeIds,
    activeLaserNodeIdsRef,
    settingsWidthRef,
    panelRecenterRef,
    isPresentationActiveRef,
    setIsPresentationActive,
    creationFrontierIdsRef,
    creationFrontierVersionRef,
    isAssembling: !revealAll && !timelineMode && effectiveRevealedCount < nodesArray.length,
    isSettling,
    settledVersion,
    layoutResetKey,
  });

  const diffRef = useRef(diff);
  diffRef.current = diff;
  const timelineModeRef = useRef(timelineMode);
  timelineModeRef.current = timelineMode;
  const cameraFollowNewNodesRef = useRef(settings.cameraFollowNewNodes);
  cameraFollowNewNodesRef.current = settings.cameraFollowNewNodes;

  const prevDataIdsRef = useRef<Set<string> | null>(null);
  const pendingBranchSwitchRef = useRef(false);
  useStarBloomEvent('starbloom:branchchange', () => {
    pendingBranchSwitchRef.current = true;
  });

  useEffect(() => {
    const currentIds = Object.keys(data ?? {});
    if (prevDataIdsRef.current === null) {
      if (currentIds.length === 0) return;
      prevDataIdsRef.current = new Set(currentIds);
      return;
    }
    const prevSet = prevDataIdsRef.current;
    const newIds = currentIds.filter((id) => !prevSet.has(id));
    prevDataIdsRef.current = new Set(currentIds);

    if (pendingBranchSwitchRef.current) {
      pendingBranchSwitchRef.current = false;
      if (diffRef.current === null && !timelineModeRef.current && selectedIdRef.current === null) {
        emit('starbloom:fitcamera', { slow: true });
      }
      return;
    }

    if (
      newIds.length > 0 &&
      diffRef.current === null &&
      !timelineModeRef.current &&
      selectedIdRef.current === null &&
      cameraFollowNewNodesRef.current
    ) {
      const isLargeBranchSwitch = newIds.length > 25 || newIds.length / currentIds.length > 0.35;
      if (isLargeBranchSwitch) {
        emit('starbloom:fitcamera');
      } else {
        emit<FlyToNodeDetail>('starbloom:flyntonode', { nodeId: newIds[0]!, nodeIds: newIds });
      }
    }
  }, [data, selectedIdRef]);

  const instancedIconGroups = useMemo(() => {
    const assemblySettled = revealAll || effectiveRevealedCount >= nodesArray.length;
    const canInstance = canInstanceIcons({
      assemblySettled,
      diffActive: !stableDiffLayout && Boolean(diffResult),
      measurementDisabled: isIconInstancingDisabledForMeasurement(),
    });
    if (!canInstance) return [];

    const excludedIds = new Set<string>();
    exitingSet.forEach((id) => excludedIds.add(id));
    collapsingSet.forEach((id) => excludedIds.add(id));
    addedSet.forEach((id) => excludedIds.add(id));
    removedSet.forEach((id) => excludedIds.add(id));
    modifiedSet.forEach((id) => excludedIds.add(id));

    const iconNodes = visibleNodes.map((node) => ({
      id: node.id,
      iconKey: effectiveIcons.get(node.id) ?? null,
      color: effectiveLayoutData[node.id]?.color ?? '#3da9db',
    }));

    return buildInstancedIconGroups({
      nodes: iconNodes,
      resolveMeta: (iconKey) => getSvgIconMeta(iconRegistry[iconKey]),
      iconStyle: settings.iconStyle,
      canInstance,
      excludedIds,
    });
  }, [
    settings.iconStyle,
    diffResult,
    revealAll,
    effectiveRevealedCount,
    nodesArray.length,
    visibleNodes,
    effectiveIcons,
    effectiveLayoutData,
    addedSet,
    removedSet,
    modifiedSet,
    exitingSet,
    collapsingSet,
    stableDiffLayout,
  ]);

  const instancedIconIds = useMemo(() => collectInstancedIds(instancedIconGroups), [instancedIconGroups]);

  const instancedIconOcclusion = useMemo(
    () => ({
      enabled: settings.occlusionCulling,
      distance: settings.occlusionCullingDistance,
      scale,
      y: positionY,
    }),
    [settings.occlusionCulling, settings.occlusionCullingDistance, scale, positionY],
  );

  const linkSyncKey = (layoutResetKey ?? 0) + settledVersion;

  return (
    <group
      position={[0, positionY, 0]}
      scale={scale}
      visible={!isSettling}
      onPointerMissed={handlePointerMissed}
      {...props}>
      {settings.showLines && (
        <InstancedConnectionLines
          links={visibleLinks}
          positions={positions}
          isFrozen={isFrozen}
          addedSet={addedSet}
          modifiedSet={modifiedSet}
          selectedId={selectedId}
          lineWidth={settings.connectionLineWidth}
          lineColor={resolveConnectionLineColor(settings.connectionLineColor, surfaceMode)}
          lineOpacity={settings.connectionLineIntensity}
          syncKey={linkSyncKey}
        />
      )}

      <ArchitectureMesh
        links={architectureLinks}
        positions={positions}
        isFrozen={isFrozen}
        selectedNodeId={selectedId}
        enabled={settings.showArchitectureMesh}
        intensity={settings.architectureMeshIntensity}
        syncKey={linkSyncKey}
      />

      {instancedIconGroups.map((group) => (
        <InstancedIconMesh
          key={group.key}
          meta={group.meta}
          ids={group.ids}
          positions={positions}
          scales={nodeScales}
          color={group.color}
          iconStyle={group.iconStyle}
          highQuality={settings.highQualityMaterials}
          iconScale={settings.iconScale}
          rotate={settings.rotateOrbitals !== false}
          lodLevel={0}
          hoveredId={timelineMode ? null : hoveredNodeId}
          selectedId={timelineMode ? null : selectedId}
          occlusion={instancedIconOcclusion}
          parents={parentOf}
        />
      ))}

      {visibleNodes.map((node) => {
        const config = effectiveLayoutData[node.id];
        if (!config) return null;
        const iconKey = effectiveIcons.get(node.id);
        const Icon = iconKey ? iconRegistry[iconKey] : undefined;
        const BadgeIcon = config.badge ? iconRegistry[config.badge] : undefined;
        const isAdded = addedSet.has(node.id);
        const isRemoved = removedSet.has(node.id);
        const isModified = modifiedSet.has(node.id);
        const isExiting = exitingSet.has(node.id) || collapsingSet.has(node.id);
        const isSprouting = sproutedIdsRef.current.has(node.id);
        const nodeScale = nodeScales.get(node.id) ?? 1;

        return (
          <PhysicsNode
            key={node.id}
            nodeId={node.id}
            parentId={parentOf.get(node.id)}
            exiting={isExiting}
            registryRef={physicsRegistryRef}
            registryDirtyRef={registryDirtyRef}>
            <NodeAtom
              nodeId={node.id}
              kind={config.kind}
              label={config.label}
              scale={nodeScale}
              onNodeClick={timelineMode ? undefined : handleAtomClick}
              onNodePointerOver={timelineMode ? undefined : handleAtomPointerOver}
              onNodePointerOut={timelineMode ? undefined : handleAtomPointerOut}
              primaryColor={config.color}
              textBgColor={config.textBgColor ?? config.color}
              Icon={Icon ?? DefaultIcon}
              BadgeIcon={BadgeIcon}
              diffState={isAdded ? 'added' : isRemoved ? 'removed' : isModified ? 'modified' : 'unchanged'}
              entering={isAdded || (!revealAll && revealedCount < nodesArray.length) || isSprouting}
              exiting={isExiting}
              selected={!timelineMode && node.id === selectedId}
              interactive={!timelineMode}
              instancedIcon={instancedIconIds.has(node.id)}
            />
          </PhysicsNode>
        );
      })}

      <TreeHalosLayer
        positions={positions}
        nodeScales={nodeScales}
        isFrozen={isFrozen}
        timelineMode={timelineMode}
        showDiffHalos={settings.showDiffHalos !== false}
        diffLayer={diffLayer}
        enteredAddedIds={enteredAddedIds}
        exitingVisibleIds={exitingVisibleIds}
        modifiedIds={modifiedIds}
        timelineHaloLifespan={timelineHaloLifespan}
        selectedId={selectedId}
        hoveredNodeId={hoveredNodeId}
        accentColor={settings.accentColor}
        diagnosticSources={diagnosticSources}
        excludedHaloIds={excludedHaloIds}
        visibleIds={revealedIds}
        auditReport={auditReport}
        outdatedReport={outdatedReport}
        complexityReport={complexityReport}
        showAuditHalos={showAuditHalos}
        showOutdatedHalos={showOutdatedHalos}
        showComplexityHalos={showComplexityHalos}
        treatHighComplexityAsError={settings.treatHighComplexityAsError}
      />

      <PresentationMode
        active={isPresentationActive}
        positions={positions}
        data={rawLayoutData}
        scale={scale}
        positionY={positionY}
        onActiveChange={setIsPresentationActive}
        onSelectNode={handleSelect}
      />

      {(author || (authors && authors.length > 0)) && (
        <UserParticles
          author={author}
          authors={authors}
          upcomingAuthors={upcomingAuthors}
          targetNodeIds={targetNodeIds}
          targetActions={computedTargetActions}
          positions={positions}
          speed={speed}
          beamDuration={Math.max(settings.timelineBeamDuration, minBeamDurationSec ?? 0)}
          commitKey={commitKey}
          isSettling={isSettling}
          settledVersion={settledVersion}
          treeScale={scale}
          treePositionY={positionY}
          loadRemoteAvatars={settings.loadRemoteAvatars}
          activeLaserNodeIdsRef={activeLaserNodeIdsRef}
        />
      )}

      <mesh
        name='scene-void-backdrop'
        visible={false}
        scale={800}
        renderOrder={-1000}
        raycast={noopRaycast}
        onClick={(e) => {
          e.stopPropagation();
          if (typeof e.delta === 'number' && e.delta > 5) return;
          const clientX = e.clientX ?? (e.nativeEvent as MouseEvent)?.clientX;
          const clientY = e.clientY ?? (e.nativeEvent as MouseEvent)?.clientY;
          if (clientX !== undefined && clientY !== undefined && pointerDownInfoRef.current.time > 0) {
            const dx = clientX - pointerDownInfoRef.current.clientX;
            const dy = clientY - pointerDownInfoRef.current.clientY;
            if (Math.hypot(dx, dy) > 5) return;
          }
          handleSelect(null);
        }}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial side={THREE.BackSide} transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
