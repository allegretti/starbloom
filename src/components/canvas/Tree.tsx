import * as THREE from 'three';
import { memo, useMemo, useRef, useEffect, useState, useCallback, ReactNode } from 'react';
import { useFrame, useThree, GroupProps, ThreeEvent } from '@react-three/fiber';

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
import { registerUnfreeze, registerPulse, registerSprout, isProgrammaticCameraActive } from './physicsControl';
import { useSettings } from '@/context/SettingsContext';
import { useInteractions } from '@/context/InteractionContext';
import { DiffHalos } from './DiffHalos';
import { AuditHalos } from './AuditHalos';
import { OutdatedHalos } from './OutdatedHalos';
import { ComplexityHalos } from './ComplexityHalos';
import { InstancedConnectionLines } from './InstancedConnectionLines';
import { PresentationMode } from './PresentationMode';
import { ArchitectureMesh } from './ArchitectureMesh';
import { useDiffPlayback } from './useDiffPlayback';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { HALO_COLORS, getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';
import { diffScans } from '@/lib/gitDiff';
import { emit, useGroveEvent, type FlyToNodeDetail } from '@/lib/groveEvents';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';
import { buildArchitectureLinks } from '@/lib/architectureMesh';
import { buildLinks, buildParentMap, resolveEffectiveIcons, getDiffKeptIds } from '../../lib/treeGraph';
import type { TechConfig } from '@/config/techIcons';
import { resolveHarmonicColors } from '@/lib/colorHarmony';
import { calculateSizeBounds, calculateNodeScale } from '@/lib/nodeSize';
import { UserParticles, AuthorInfo, TargetAction } from './UserParticles';
import { useTreeCamera, calculateFocusDistance } from './useTreeCamera';
import type { DiffIsolateDetail, DiffFilterDetail, DiffLayer } from '@/components/dom/DiffSelector';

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
  /** Target node IDs touched by current commit */
  targetNodeIds?: string[];
  /** Explicit per-target actions (added = green, modified = yellow, removed = red) */
  targetActions?: TargetAction[];
  /** Playback speed multiplier (0.5x, 1x, 2x, 5x, 10x, 50x, 100x) */
  speed?: number;
  /**
   * Keeps the force layout frozen while a diff plays. Timeline replay walks
   * history commit by commit, and re-running the O(N²) repulsion on every step
   * made a 10k-node grove take seconds per commit; the diff choreography alone
   * is enough there.
   */
  stableDiffLayout?: boolean;
  /** Enables Timeline camera director (rotates & zooms smoothly toward active commit clusters) */
  timelineMode?: boolean;
}

const EMPTY_IDS: string[] = [];
const EMPTY_SET: Set<string> = new Set();
const noopRaycast = () => {};

interface PhysicsNodeState {
  group: THREE.Group;
  parentId?: string;
  exiting: boolean;
  synced: boolean;
  exitProgress: number;
  exitFrom: THREE.Vector3;
  /**
   * Cached position vectors. They are persistent objects owned by the layout,
   * so the per-frame pass can read them directly instead of doing two Map
   * lookups per node (matters with 1000+ nodes).
   */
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
  registryRef: React.MutableRefObject<Map<string, PhysicsNodeState>>;
  /** Set whenever the registry changes, so the sync pass refreshes cached refs. */
  registryDirtyRef: React.MutableRefObject<boolean>;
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

// Reusable scratch objects for per-frame line updates (avoids ~3 allocations
// per link per frame — GC pressure with ~90 links at 60fps).
const lineDirection = new THREE.Vector3();
const lineMidPoint = new THREE.Vector3();
const lineUp = new THREE.Vector3(0, 1, 0);
const lineQuaternion = new THREE.Quaternion();

// Shared module-level geometries and materials for connection lines to avoid
// redundant allocations and keep draw calls minimal across ~90 links.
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

// Progressive reveal tuning: first batch appears immediately, then a new
// batch every 300ms until all nodes are mounted (~2.7s for ~90 nodes).
// Kind reveal priority: structural nodes (groups, packages) appear first,
// then filesystem folders/files, then config files (smallest/most numerous).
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

// Auto-freeze tuning: physics sleeps once max node velocity stays below
// SETTLE_EPSILON for SETTLE_FRAMES consecutive frames (~0.75s at 60fps).
const SETTLE_EPSILON = 0.01;
const SETTLE_FRAMES = 45;

/**
 * Diagnostic-only escape hatch (`?instancing=off`) used to measure the
 * pre-instancing draw-call baseline against the same build. It is not a user
 * setting and never affects the default path.
 */
function isIconInstancingDisabledForMeasurement(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('instancing') === 'off';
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
  targetNodeIds,
  targetActions,
  speed = 1,
  stableDiffLayout = false,
  timelineMode = false,
  ...props
}: TreeProps) {
  const { camera } = useThree();
  const { settings, updateSetting } = useSettings();
  const { rotated, zoomed, moved } = useInteractions();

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
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const selectedId = selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const [internalAuditReport, setInternalAuditReport] = useState<AuditReport | null>(auditReportProp ?? null);
  const auditReport = auditReportProp !== undefined ? auditReportProp : internalAuditReport;

  useGroveEvent<AuditReport>('grove:auditreport', (detail) => {
    if (detail) {
      setInternalAuditReport(detail);
    }
  });

  const [internalOutdatedReport, setInternalOutdatedReport] = useState<OutdatedReport | null>(
    outdatedReportProp ?? null,
  );
  const outdatedReport = outdatedReportProp !== undefined ? outdatedReportProp : internalOutdatedReport;

  useGroveEvent<OutdatedReport>('grove:outdatedreport', (detail) => {
    if (detail) {
      setInternalOutdatedReport(detail);
    }
  });

  const [internalComplexityReport, setInternalComplexityReport] = useState<ComplexityReport | null>(
    complexityReportProp ?? null,
  );
  const complexityReport = complexityReportProp !== undefined ? complexityReportProp : internalComplexityReport;

  useGroveEvent<ComplexityReport>('grove:complexityreport', (detail) => {
    if (detail) {
      setInternalComplexityReport(detail);
    }
  });

  const [isPresentationActive, setIsPresentationActive] = useState(false);
  const isPresentationActiveRef = useRef(false);
  isPresentationActiveRef.current = isPresentationActive;

  useGroveEvent<{ active?: boolean }>('grove:presentationtoggle', (detail) => {
    setIsPresentationActive((prev) => (detail?.active !== undefined ? detail.active : !prev));
  });

  const handleSelect = useCallback(
    (id: string | null) => {
      selectedIdRef.current = id;
      if (selectedNodeId === undefined) {
        setInternalSelectedId(id);
      }
      onNodeSelect?.(id);
      emit('grove:nodeselect', { nodeId: id });
    },
    [selectedNodeId, onNodeSelect],
  );

  // Track pointerdown state (screen coordinates, camera orientation, timestamp) to distinguish
  // an intentional click from an orbit drag gesture that began on top of a 3D node.
  const pointerDownInfoRef = useRef<{
    clientX: number;
    clientY: number;
    camQuat: THREE.Quaternion;
    time: number;
  }>({
    clientX: 0,
    clientY: 0,
    camQuat: new THREE.Quaternion(),
    time: 0,
  });

  const recordPointerDown = useCallback(
    (clientX: number, clientY: number) => {
      pointerDownInfoRef.current.clientX = clientX;
      pointerDownInfoRef.current.clientY = clientY;
      pointerDownInfoRef.current.time = Date.now();
      if (camera) {
        pointerDownInfoRef.current.camQuat.copy(camera.quaternion);
      }
    },
    [camera],
  );

  useEffect(() => {
    const handleNativePointerDown = (e: MouseEvent | PointerEvent) => {
      recordPointerDown(e.clientX, e.clientY);
    };

    window.addEventListener('pointerdown', handleNativePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handleNativePointerDown);
  }, [recordPointerDown]);

  const onNodeClickRef = useRef(onNodeClick);
  onNodeClickRef.current = onNodeClick;

  const handleAtomPointerOver = useCallback(
    (nodeId: string) => {
      if (timelineMode) return;
      setHoveredNodeId(nodeId);
    },
    [timelineMode],
  );

  const handleAtomPointerOut = useCallback(
    (nodeId: string) => {
      if (timelineMode) return;
      setHoveredNodeId((curr) => (curr === nodeId ? null : curr));
    },
    [timelineMode],
  );

  const handleAtomClick = useCallback(
    (nodeId: string, event?: ThreeEvent<MouseEvent>) => {
      if (timelineMode) return;
      // 1. Ignora cliques com coordenadas na faixa do painel de settings à direita
      if (typeof window !== 'undefined') {
        const settingsWidthStr = getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width');
        const settingsWidth = parseFloat(settingsWidthStr) || 0;
        const clientX = event?.clientX ?? (event?.nativeEvent as MouseEvent)?.clientX;
        if (settingsWidth > 0 && clientX !== undefined && clientX >= window.innerWidth - settingsWidth) {
          return;
        }
      }
      // 2. Ignora cliques com target sobreposto em botões, links, abas ou painéis DOM
      const nativeTarget = (event?.nativeEvent as MouseEvent)?.target as HTMLElement | null;
      if (
        nativeTarget?.closest?.(
          'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]',
        )
      ) {
        return;
      }
      // 3. Ignora cliques decorrentes de arrasto de mouse / rotação de câmera (orbit gesture)
      if (event) {
        // 3a. Distância percorrida pelo ponteiro registrada pelo R3F entre pointerdown e click
        if (typeof event.delta === 'number' && event.delta > 5) {
          return;
        }
        // 3b. Distância euclidiana calculada a partir das coordenadas registradas no pointerdown
        const clientX = event.clientX ?? (event.nativeEvent as MouseEvent)?.clientX;
        const clientY = event.clientY ?? (event.nativeEvent as MouseEvent)?.clientY;
        if (clientX !== undefined && clientY !== undefined && pointerDownInfoRef.current.time > 0) {
          const dx = clientX - pointerDownInfoRef.current.clientX;
          const dy = clientY - pointerDownInfoRef.current.clientY;
          if (Math.hypot(dx, dy) > 5) {
            return;
          }
        }
      }
      // 3c. Rotação ou deslocamento angular significativo da câmera decorrente de arrasto manual
      if (!isProgrammaticCameraActive() && camera && pointerDownInfoRef.current.time > 0) {
        const quatAngle = camera.quaternion.angleTo(pointerDownInfoRef.current.camQuat);
        if (quatAngle > 0.05) {
          return;
        }
      }

      if (isPresentationActiveRef.current) {
        setIsPresentationActive(false);
        emit('grove:presentationtoggle', { active: false });
      }

      const currentSelectedId = selectedIdRef.current;
      const nextId = currentSelectedId === nodeId ? null : nodeId;
      selectedIdRef.current = nextId;
      handleSelect(nextId);
      if (nextId !== null) {
        onNodeClickRef.current?.(nodeId);
      }
    },
    [camera, handleSelect, timelineMode],
  );

  const handlePointerMissed = useCallback(
    (event?: MouseEvent | PointerEvent) => {
      setHoveredNodeId(null);
      if (event) {
        const target = event.target as HTMLElement | null;
        if (target) {
          // Ignore clicks on buttons, inputs, links, sliders, sidebars, headers, toolbars, etc.
          if (
            target.closest(
              'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]',
            )
          ) {
            return;
          }
        }
        // On /settings page, any click on the right half / settings panel should never deselect
        if (typeof window !== 'undefined') {
          const settingsWidthStr = getComputedStyle(document.documentElement).getPropertyValue(
            '--grove-settings-width',
          );
          const settingsWidth = parseFloat(settingsWidthStr) || 0;
          if (settingsWidth > 0 && event.clientX >= window.innerWidth - settingsWidth) {
            return;
          }
        }
      }
      handleSelect(null);
    },
    [handleSelect],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (document.activeElement as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        handleSelect(null);
      }
      // `A` (architecture mesh) is owned by the StatusBar, which also emits
      // `grove:togglemesh`; handling it here too flipped the setting twice.
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSelect]);

  // The StatusBar owns the `A` shortcut and the Mesh button: it flips the setting
  // and broadcasts the new value. Applying it again here would double-toggle, so
  // the tree only listens when a caller omits `enabled`.
  useGroveEvent<{ enabled?: boolean }>('grove:togglemesh', (detail) => {
    if (detail && detail.enabled !== undefined) return;
    updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
  });

  useGroveEvent<{ nodeId: string | null }>('grove:selectnode', (detail) => {
    if (detail && detail.nodeId !== undefined) {
      handleSelect(detail.nodeId);
    }
  });

  useGroveEvent<{ clientX?: number; clientY?: number }>('grove:canvasmissed', (detail) => {
    setHoveredNodeId(null);
    if (detail && pointerDownInfoRef.current.time > 0 && detail.clientX !== undefined && detail.clientY !== undefined) {
      const dx = detail.clientX - pointerDownInfoRef.current.clientX;
      const dy = detail.clientY - pointerDownInfoRef.current.clientY;
      if (Math.hypot(dx, dy) > 5) {
        return;
      }
    }
    handleSelect(null);
  });

  const diffResult = useMemo(() => (diff ? diffScans(diff.base, data, diff.baseRef) : null), [diff, data]);
  const addedIds = useMemo(() => (diffResult ? Array.from(diffResult.added) : EMPTY_IDS), [diffResult]);
  const removedIds = useMemo(() => (diffResult ? Array.from(diffResult.removed) : EMPTY_IDS), [diffResult]);
  const modifiedIds = useMemo(() => (diffResult ? Array.from(diffResult.modified) : EMPTY_IDS), [diffResult]);

  const computedTargetActions = useMemo<TargetAction[]>(() => {
    if (!author) return [];
    if (targetActions && targetActions.length > 0) return targetActions;

    const syntheticGroups = new Set(['root', 'deps', 'devDeps', 'npm-scripts', 'configs']);

    if (diffResult) {
      const actions: TargetAction[] = [];
      for (const id of addedIds) {
        if (!syntheticGroups.has(id)) actions.push({ id, type: 'added' });
      }
      for (const id of modifiedIds) {
        if (!syntheticGroups.has(id)) actions.push({ id, type: 'modified' });
      }
      for (const id of removedIds) {
        if (!syntheticGroups.has(id)) actions.push({ id, type: 'removed' });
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

    // Initial commit (no base diff): all non-group files/configs/packages are newly created (green rays)
    const initialAdded: TargetAction[] = [];
    for (const [id, cfg] of Object.entries(data)) {
      if (syntheticGroups.has(id) || cfg.kind === 'group') continue;
      if (cfg.kind === 'file' || cfg.kind === 'config' || cfg.kind === 'dep' || cfg.kind === 'devDep') {
        initialAdded.push({ id, type: 'added' });
        if (initialAdded.length >= 64) break;
      }
    }
    if (initialAdded.length > 0) return initialAdded;

    return data['package.json'] ? [{ id: 'package.json', type: 'added' }] : [{ id: 'root', type: 'added' }];
  }, [author, targetActions, targetNodeIds, diffResult, addedIds, modifiedIds, removedIds, data]);

  // Current data + the base-only nodes that are still visible during diff.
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
    () => (settings.showArchitectureMesh ? buildArchitectureLinks(rawLayoutData) : []),
    [rawLayoutData, settings.showArchitectureMesh],
  );
  const links = useMemo(() => buildLinks(rawLayoutData), [rawLayoutData]);
  const parentOf = useMemo(() => buildParentMap(links), [links]);

  const effectiveLayoutData = useMemo(() => {
    if (settings.harmonicPalette === false) return rawLayoutData;
    return resolveHarmonicColors(rawLayoutData, links);
  }, [rawLayoutData, links, settings.harmonicPalette]);

  const sizeBounds = useMemo(() => calculateSizeBounds(effectiveLayoutData), [effectiveLayoutData]);

  const [isDiffIsolated, setIsDiffIsolated] = useState(false);
  const [diffLayer, setDiffLayer] = useState<DiffLayer>('all');
  const isDiffIsolatedRef = useRef(isDiffIsolated);
  isDiffIsolatedRef.current = isDiffIsolated;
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
    staggerMs: timelineMode ? Math.max(12, Math.round(65 / Math.max(1, speed))) : settings.diffStaggerMs,
    preRollMs: timelineMode ? 0 : undefined,
    transitionSeconds: timelineMode
      ? Math.max(0.14, Math.min(settings.diffTransitionDuration, 0.34 / Math.sqrt(Math.max(1, speed))))
      : settings.diffTransitionDuration,
  });

  // In timeline mode, diff halos stay visible 1s longer than laser beams, then fade out over 1s
  const timelineHaloLifespan = useMemo(
    () =>
      timelineMode
        ? {
            holdSeconds: Math.max(0.3, settings.timelineBeamDuration) + 1.0,
            fadeSeconds: 1.0,
          }
        : undefined,
    [timelineMode, settings.timelineBeamDuration],
  );

  const addedSet = useMemo(() => new Set(addedIds), [addedIds]);
  const removedSet = useMemo(() => new Set(removedIds), [removedIds]);
  const modifiedSet = useMemo(() => new Set(modifiedIds), [modifiedIds]);
  const enteredSet = useMemo(() => new Set(playback.entered), [playback.entered]);
  const exitingSet = useMemo(() => new Set(playback.exiting), [playback.exiting]);
  const goneSet = useMemo(() => new Set(playback.gone), [playback.gone]);
  const collapsingSet = useMemo(() => new Set(playback.collapsing), [playback.collapsing]);

  const diagnosticSources = useMemo<NodeDiagnosticSources>(
    () => ({
      auditReport,
      outdatedReport,
      complexityReport,
      removedIds: removedSet,
      modifiedIds: modifiedSet,
      treatHighComplexityAsError: settings.treatHighComplexityAsError,
    }),
    [auditReport, outdatedReport, complexityReport, removedSet, modifiedSet, settings.treatHighComplexityAsError],
  );

  const excludedHaloIds = useMemo(() => {
    const hoverStatus = hoveredNodeId ? getNodeDiagnosticLevel(hoveredNodeId, diagnosticSources) : 'none';
    const hasHoverDiagnostic = Boolean(hoveredNodeId && hoverStatus !== 'none');
    if (!selectedId && !hasHoverDiagnostic) {
      return EMPTY_SET;
    }
    const set = new Set<string>();
    if (selectedId) set.add(selectedId);
    if (hoveredNodeId && hasHoverDiagnostic) {
      set.add(hoveredNodeId);
    }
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
      Array.from(nodes.values()).sort((a, b) => {
        const pa = KIND_PRIORITY[a.kind ?? ''] ?? 99;
        const pb = KIND_PRIORITY[b.kind ?? ''] ?? 99;
        return pa - pb;
      }),
    [nodes],
  );

  // Nodes that must not render yet: added ones waiting for their turn,
  // removed ones whose exit animation finished, and unchanged ones that collapsed during diff.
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

  const renderNodes = useMemo(() => nodesArray.filter((node) => !hidden.has(node.id)), [nodesArray, hidden]);

  // Reveal nodes progressively in batches to spread the cost of mounting
  // Text/SVG-heavy atoms over time instead of all at once at startup. During a
  // diff the playback owns the choreography, so reveal everything.
  const revealAll = diff !== null;
  const effectiveBatchSize = settings.fastPhysics ? 80 : (settings.assemblyBatchSize ?? REVEAL_BATCH_SIZE);
  const effectiveInitialCount = settings.fastPhysics ? 60 : (settings.assemblyBatchSize ?? REVEAL_BATCH_SIZE);
  const revealDelay = settings.fastPhysics
    ? Math.min(settings.assemblyDelay ?? REVEAL_DELAY_MS, 16)
    : (settings.assemblyDelay ?? REVEAL_DELAY_MS);
  const revealedCount = useProgressiveCount(nodesArray.length, effectiveInitialCount, effectiveBatchSize, revealDelay);
  const revealedIds = useMemo(() => {
    if (revealAll) return null;
    return new Set(nodesArray.slice(0, revealedCount).map((node) => node.id));
  }, [revealAll, nodesArray, revealedCount]);

  // Active nodes currently visible and taking part in force layout
  const activeIds = useMemo(() => {
    if (revealedIds) return revealedIds;
    const set = new Set<string>();
    for (let i = 0; i < renderNodes.length; i++) set.add(renderNodes[i]!.id);
    return set;
  }, [revealedIds, renderNodes]);

  const { positions, velocities, update, freeze, unfreeze, isFrozen, pulse, triggerSprout } = useForceLayout(
    nodes,
    links,
    {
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
    },
  );

  const settleCounterRef = useRef(0);
  const activeFramesRef = useRef(0);
  const physicsRegistryRef = useRef<Map<string, PhysicsNodeState>>(new Map());
  /** Set when nodes/links change, so the sync pass refreshes its cached refs. */
  const registryDirtyRef = useRef(true);
  /** True while a diff exit animation is running (the sync pass must keep going). */
  const exitingActiveRef = useRef(false);

  const handleUnfreeze = useCallback(() => {
    activeFramesRef.current = 0;
    settleCounterRef.current = 0;
    unfreeze();
  }, [unfreeze]);

  // Register unfreeze, pulse and sprout triggers so Scene / Settings can drive live physics feedback
  useEffect(() => registerUnfreeze(handleUnfreeze), [handleUnfreeze]);
  useEffect(() => registerPulse(pulse), [pulse]);

  // Wake layout whenever box containment or box size settings change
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

  // Wake layout whenever a new progressive batch of child nodes sprouts
  useEffect(() => {
    if (stableDiffLayout) return;
    handleUnfreeze();
  }, [revealedCount, handleUnfreeze, stableDiffLayout]);

  // Wake layout immediately if user disables autoFreeze while physics was settled
  useEffect(() => {
    if (settings.autoFreeze === false) {
      pulse(0.35);
    }
  }, [settings.autoFreeze, pulse]);

  // Re-accommodate layout when entering or exiting diff mode, or when collapsed node count changes
  const prevDiffRef = useRef<TreeDiff | null>(diff);
  const stableDiffLayoutRef = useRef(stableDiffLayout);
  stableDiffLayoutRef.current = stableDiffLayout;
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

  if (playback.collapsed.length > 0) {
    lastCollapsedRef.current = playback.collapsed;
  }

  useEffect(() => {
    if (prevDiffRef.current !== diff) {
      if (prevDiffRef.current !== null && diff === null && lastCollapsedRef.current.length > 0) {
        // Nodes that were collapsed in diff mode sprout back from their parents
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
      handleUnfreeze();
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
  /**
   * Set whenever a panel resize/open/close changes the visible map area.
   * `CameraViewportOffset` (Scene) already shifts the projection so the camera
   * axis lands on the centre of the remaining (non-panel) area, so the tree must
   * NOT translate by the panel width again — it only glides its orbit target
   * back to the graph centre on the horizontal axis.
   */
  const panelRecenterRef = useRef(false);
  useEffect(() => {
    const readVar = () => {
      if (typeof window === 'undefined') return 0;
      const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width'));
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    settingsWidthRef.current = readVar();
    const onLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      const next = detail && typeof detail.width === 'number' ? detail.width : readVar();
      if (next !== settingsWidthRef.current) {
        settingsWidthRef.current = next;
        panelRecenterRef.current = true;
      }
    };
    window.addEventListener('grove:settingslayout', onLayout);
    // Diagnostics, Settings and Video emit `panellayout` as well; the shared
    // StudioPanel hook emits both, but listening to both keeps parity if only
    // one is dispatched.
    window.addEventListener('grove:panellayout', onLayout);
    return () => {
      window.removeEventListener('grove:settingslayout', onLayout);
      window.removeEventListener('grove:panellayout', onLayout);
    };
  }, []);

  // Auto-freeze physics once the layout settles (max velocity below epsilon
  // or average kinetic energy drops below threshold) to stop O(N²) simulation cost.
  // Also synchronizes all registered PhysicsNode transforms in a single pass.
  useFrame((_, delta) => {
    const frozen = isFrozen();
    if (!frozen) {
      update(delta);
    }

    // Update all registered PhysicsNode transforms in a single pass.
    const registry = physicsRegistryRef.current;
    if (registry.size > 0) {
      const culling = occlusionCullingRef.current;

      // Refresh the cached position refs only when the node set or the parent
      // links changed. Layout vectors are persistent objects, so the pass can
      // read them directly and skip two Map lookups per node every frame.
      const justRefreshed = registryDirtyRef.current;
      if (justRefreshed) {
        registry.forEach((entry, nodeId) => {
          entry.pos = positions.get(nodeId);
          entry.parentPos = entry.parentId ? positions.get(entry.parentId) : undefined;
        });
        registryDirtyRef.current = false;
      }

      // While physics is frozen and culling is off nothing in this pass can
      // change: transforms are static and visibility is untouched. Bailing out
      // keeps a 1000+ node scene from spending milliseconds per frame on a no-op.
      if (!frozen || culling || justRefreshed || exitingActiveRef.current) {
        const rootPos = positions.get('root');
        let hasExiting = false;
        registry.forEach((entry, nodeId) => {
          const pos = entry.pos;
          if (!pos) return;
          const { group, parentId, exiting } = entry;
          if (exiting) hasExiting = true;

          // Occlusion culling: hide atoms beyond the configured camera distance.
          // Uses the same world-space math as the auto-framing pass so the threshold
          // matches the distance reported in the HUD. Runs even while physics is
          // frozen, since orbiting the camera must update visibility too.
          if (culling) {
            const dx = camera.position.x - pos.x * scale;
            const dy = camera.position.y - (positionY + pos.y * scale);
            const dz = camera.position.z - pos.z * scale;
            const limit = occlusionDistanceRef.current;
            const shouldShow = nodeId === selectedIdRef.current || dx * dx + dy * dy + dz * dz <= limit * limit;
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
            const dx = pos.x - parentPos.x;
            const dz = pos.z - parentPos.z;
            const targetYaw = Math.atan2(dx, dz);
            if (!wasSynced) {
              group.rotation.y = targetYaw;
            } else {
              const current = group.rotation.y;
              let diffAngle = targetYaw - current;
              diffAngle = Math.atan2(Math.sin(diffAngle), Math.cos(diffAngle));
              group.rotation.y = current + diffAngle * 0.08;
            }
          }
        });
        exitingActiveRef.current = hasExiting;
      }
    }

    if (frozen) return;

    // Never freeze mid-playback or while progressive reveal is ongoing: wait
    // for all nodes to sprout and find their place.
    if (playbackActiveRef.current || (revealedIds && revealedIds.size < nodesArray.length)) {
      settleCounterRef.current = 0;
      activeFramesRef.current = 0;
      return;
    }

    if (autoFreezeRef.current === false) {
      settleCounterRef.current = 0;
      return;
    }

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

    // Settle triggers:
    // 1. Standard: all nodes below epsilon (0.01)
    // 2. Low energy: average speed across the whole graph is microscopic (< 0.003)
    // 3. Safety convergence cap: simulation ran undisturbed for > 240 frames (~4s) and avgSpeed < 0.008
    const isQuiet = maxSpeed < SETTLE_EPSILON || (avgSpeed < 0.003 && maxSpeed < SETTLE_EPSILON * 2.2);
    const isTimedSettled = stableDiffLayout
      ? activeFramesRef.current > 120
      : activeFramesRef.current > 240 && avgSpeed < 0.008 && maxSpeed < SETTLE_EPSILON * 3.5;

    if (isQuiet || isTimedSettled) {
      settleCounterRef.current += 1;
      if (settleCounterRef.current >= SETTLE_FRAMES) {
        freeze();
      }
    } else {
      settleCounterRef.current = 0;
    }
  });

  // Exiting and collapsing nodes detach from the tree before drifting to their parent/root,
  // so a link is never drawn to a position the node no longer occupies.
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

  const enteredAddedIds = useMemo(() => addedIds.filter((id) => enteredSet.has(id)), [addedIds, enteredSet]);

  // Halos only while the ghost still exists in the layout.
  const exitingVisibleIds = useMemo(
    () => playback.exiting.filter((id) => !goneSet.has(id)),
    [playback.exiting, goneSet],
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

  // Handle Diff Isolation and Layer Filter events
  useGroveEvent<DiffIsolateDetail>('grove:diffisolate', (detail) => {
    if (detail) {
      setIsDiffIsolated(detail.isolate);
      handleUnfreeze();
    }
  });

  useGroveEvent<DiffFilterDetail>('grove:difffilter', (detail) => {
    if (detail?.layer) {
      setDiffLayer(detail.layer);
      handleUnfreeze();
    }
  });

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
    settingsWidthRef,
    panelRecenterRef,
    isPresentationActiveRef,
    setIsPresentationActive,
  });

  // Detect newly added nodes after initial mount and smoothly fly camera without selecting
  const prevDataIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const currentIds = Object.keys(data ?? {});
    if (prevDataIdsRef.current === null) {
      prevDataIdsRef.current = new Set(currentIds);
      return;
    }
    const prevSet = prevDataIdsRef.current;
    const newIds = currentIds.filter((id) => !prevSet.has(id));
    prevDataIdsRef.current = new Set(currentIds);

    if (
      newIds.length > 0 &&
      diff === null &&
      !timelineMode &&
      selectedId === null &&
      !(rotated || zoomed || moved) &&
      settings.cameraFollowNewNodes
    ) {
      emit<FlyToNodeDetail>('grove:flyntonode', { nodeId: newIds[0]!, nodeIds: newIds });
    }
  }, [data, diff, timelineMode, selectedId, rotated, zoomed, moved, settings.cameraFollowNewNodes]);

  // Repeated SVG icons are drawn with a handful of InstancedMeshes instead of
  // one mesh per node. Purely structural: it never depends on node count, it is
  // not toggled by Auto-quality, and it only kicks in once the assembly/diff
  // choreography is over, so every animated node keeps the exact per-node path.
  // Instanced icons always render at full detail (`lodLevel` below): geometric
  // LOD stays a per-node decision, so the Auto-quality cascade can never trade
  // the grove's icon fidelity for draw calls.
  const instancedIconGroups = useMemo(() => {
    const assemblySettled = !revealAll && revealedCount >= nodesArray.length;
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

    const nodes = visibleNodes.map((node) => ({
      id: node.id,
      iconKey: effectiveIcons.get(node.id) ?? null,
      color: effectiveLayoutData[node.id]?.color ?? '#3da9db',
    }));

    return buildInstancedIconGroups({
      nodes,
      resolveMeta: (iconKey) => getSvgIconMeta(iconRegistry[iconKey]),
      iconStyle: settings.iconStyle,
      canInstance,
      excludedIds,
    });
  }, [
    settings.iconStyle,
    diffResult,
    revealAll,
    revealedCount,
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

  // Culling must apply to the instanced copies too: Tree hides the atom group,
  // not the shared icon meshes.
  const instancedIconOcclusion = useMemo(
    () => ({
      enabled: settings.occlusionCulling,
      distance: settings.occlusionCullingDistance,
      scale,
      y: positionY,
    }),
    [settings.occlusionCulling, settings.occlusionCullingDistance, scale, positionY],
  );

  return (
    <group position={[0, positionY, 0]} scale={scale} onPointerMissed={handlePointerMissed} {...props}>
      {settings.showLines && (
        <InstancedConnectionLines
          links={visibleLinks}
          positions={positions}
          isFrozen={isFrozen}
          addedSet={addedSet}
          modifiedSet={modifiedSet}
          selectedId={selectedId}
          lineWidth={settings.connectionLineWidth}
          lineColor={settings.connectionLineColor}
          lineOpacity={settings.connectionLineIntensity}
        />
      )}

      <ArchitectureMesh
        links={architectureLinks}
        positions={positions}
        isFrozen={isFrozen}
        selectedNodeId={selectedId}
        enabled={settings.showArchitectureMesh}
        intensity={settings.architectureMeshIntensity}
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
          // Deliberate product decision: repeated icons keep full geometric
          // detail. LOD is a prop, never an automatic choice, so Auto-quality
          // can trade labels/stars for FPS but never icon fidelity.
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

      {settings.showDiffHalos !== false &&
        (timelineMode || enteredAddedIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'added') && (
          <DiffHalos
            ids={enteredAddedIds.filter((id) => !excludedHaloIds.has(id))}
            color='#34d399'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {settings.showDiffHalos !== false &&
        (timelineMode || exitingVisibleIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'removed') && (
          <DiffHalos
            ids={exitingVisibleIds.filter((id) => !excludedHaloIds.has(id))}
            color='#f87171'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {settings.showDiffHalos !== false &&
        (timelineMode || modifiedIds.length > 0) &&
        (diffLayer === 'all' || diffLayer === 'modified') && (
          <DiffHalos
            ids={modifiedIds.filter((id) => !excludedHaloIds.has(id))}
            color='#fbbf24'
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
            timedLifespan={timelineHaloLifespan}
          />
        )}

      {selectedId &&
        positions.has(selectedId) &&
        (() => {
          const selectedStatus = getNodeDiagnosticLevel(selectedId, diagnosticSources);
          const haloColor =
            selectedStatus === 'error'
              ? HALO_COLORS.selectedError
              : selectedStatus === 'warning'
                ? HALO_COLORS.selectedWarning
                : settings.accentColor || '#38bdf8';
          return (
            <>
              <DiffHalos
                ids={[selectedId]}
                color={haloColor}
                positions={positions}
                scales={nodeScales}
                isFrozen={isFrozen}
                pulse
              />
              <pointLight
                position={[
                  positions.get(selectedId)!.x,
                  positions.get(selectedId)!.y + 3.5,
                  positions.get(selectedId)!.z + 2.5,
                ]}
                color={haloColor}
                intensity={1.5}
                distance={24}
                decay={2}
              />
            </>
          );
        })()}

      {hoveredNodeId &&
        hoveredNodeId !== selectedId &&
        positions.has(hoveredNodeId) &&
        (() => {
          const hoverStatus = getNodeDiagnosticLevel(hoveredNodeId, diagnosticSources);
          const isWarningOrError = hoverStatus !== 'none';
          const haloColor =
            hoverStatus === 'error'
              ? HALO_COLORS.selectedError
              : hoverStatus === 'warning'
                ? HALO_COLORS.selectedWarning
                : settings.accentColor || '#38bdf8';
          const haloOpacity = isWarningOrError ? 0.9 : 0.45;
          return (
            <DiffHalos
              ids={[hoveredNodeId]}
              color={haloColor}
              positions={positions}
              scales={nodeScales}
              isFrozen={isFrozen}
              pulse={isWarningOrError}
              opacity={haloOpacity}
            />
          );
        })()}

      <AuditHalos
        auditReport={auditReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={true}
        excludedIds={excludedHaloIds}
      />

      <OutdatedHalos
        outdatedReport={outdatedReport}
        auditReport={auditReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={true}
        excludedIds={excludedHaloIds}
      />

      <ComplexityHalos
        complexityReport={complexityReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={true}
        excludedIds={excludedHaloIds}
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

      {author && (
        <UserParticles
          author={author}
          targetNodeIds={targetNodeIds}
          targetActions={computedTargetActions}
          positions={positions}
          speed={speed}
          beamDuration={settings.timelineBeamDuration}
          treeScale={scale}
          treePositionY={positionY}
          loadRemoteAvatars={settings.loadRemoteAvatars}
        />
      )}

      {/* Invisible backdrop sphere to catch clicks in the void below all 3D content */}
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
