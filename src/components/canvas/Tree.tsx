import * as THREE from 'three';
import { useMemo, useRef, useEffect, useState, useCallback, ReactNode } from 'react';
import { useFrame, useThree, GroupProps, ThreeEvent } from '@react-three/fiber';

import { NodeAtom, iconRegistry, DefaultIcon, useForceLayout, useProgressiveCount, ForceNodeData } from './NodeAtom';
import { registerUnfreeze, setProgrammaticCamera } from './physicsControl';
import { useInteractions } from '@/context/InteractionContext';
import { useSettings } from '@/context/SettingsContext';
import { DiffHalos } from './DiffHalos';
import { AuditHalos } from './AuditHalos';
import { PresentationMode } from './PresentationMode';
import { ArchitectureMesh } from './ArchitectureMesh';
import { useDiffPlayback } from './useDiffPlayback';
import { VIRTUAL_ORTHO_CONSTANT } from './Scene';
import type { AuditReport } from '@/lib/auditTypes';
import { diffScans } from '@/lib/gitDiff';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';
import { buildArchitectureLinks } from '@/lib/architectureMesh';
import {
  buildLinks,
  buildParentMap,
  resolveEffectiveIcons,
  getDiffKeptIds,
  getCollapsedFolderState,
} from '../../lib/treeGraph';
import type { TechConfig } from '@/config/techIcons';
import type { MinimapNodeData } from '@/components/dom/Minimap';
import { resolveHarmonicColors } from '@/lib/colorHarmony';
import type {
  DiffIsolateDetail,
  DiffFilterDetail,
  DiffSubgraphFocusDetail,
  DiffLayer,
} from '@/components/dom/DiffSelector';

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
  /** Collapsed folder IDs (optional controlled state). */
  collapsedFolderIds?: Set<string>;
  /** Callback when a folder's collapsed state is toggled. */
  onToggleCollapse?: (folderId: string, collapsed: boolean) => void;
  /** Security audit report to highlight vulnerable packages with 3D alert halos. */
  auditReport?: AuditReport | null;
}

const EMPTY_IDS: string[] = [];
const scratchDir = new THREE.Vector3();

function PhysicsNode({
  nodeId,
  parentId,
  positions,
  isFrozen,
  exiting = false,
  children,
}: {
  nodeId: string;
  parentId?: string;
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  exiting?: boolean;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  // Position must be applied at least once even if physics is already frozen
  // (nodes can mount after the layout settles, e.g. a late diff entrance).
  const syncedRef = useRef(false);
  const exitProgressRef = useRef(0);
  const exitFromRef = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const pos = positions.get(nodeId);
    if (!pos) return;

    if (exiting) {
      if (exitProgressRef.current === 0) exitFromRef.current.copy(group.position);
      exitProgressRef.current = Math.min(1, exitProgressRef.current + delta / DIFF_TRANSITION_S);

      // Fade out and shrink while drifting back to parent (or root fallback).
      const target = (parentId ? positions.get(parentId) : undefined) ?? positions.get('root');
      const t = exitProgressRef.current * exitProgressRef.current;
      group.position.set(
        exitFromRef.current.x + ((target?.x ?? 0) - exitFromRef.current.x) * t,
        exitFromRef.current.y + ((target?.y ?? 0) - exitFromRef.current.y) * t,
        exitFromRef.current.z + ((target?.z ?? 0) - exitFromRef.current.z) * t,
      );
      const s = Math.max(0.0001, 1 - t);
      group.scale.set(s, s, s);
      return;
    }

    if (isFrozen() && syncedRef.current) return;

    group.position.set(pos.x, pos.y, pos.z);
    syncedRef.current = true;

    if (parentId) {
      const parentPos = positions.get(parentId);
      if (parentPos) {
        const dx = pos.x - parentPos.x;
        const dz = pos.z - parentPos.z;
        const targetYaw = Math.atan2(dx, dz);
        const current = group.rotation.y;
        let diff = targetYaw - current;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        group.rotation.y = current + diff * 0.08;
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {children}
    </group>
  );
}

// Reusable scratch objects for per-frame line updates (avoids ~3 allocations
// per link per frame — GC pressure with ~90 links at 60fps).
const lineDirection = new THREE.Vector3();
const lineMidPoint = new THREE.Vector3();
const lineUp = new THREE.Vector3(0, 1, 0);
const lineQuaternion = new THREE.Quaternion();

// Shared module-level geometries and materials for connection lines to avoid
// redundant allocations and keep draw calls minimal across ~90 links.
export const defaultCylinderGeometry = new THREE.CylinderGeometry(0.04, 0.04, 1, 8, 1, true);
export const highlightedCylinderGeometry = new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 1, true);

export const defaultLinkMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 });
export const addedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.75 });
export const modifiedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.75 });
export const spotlightLinkMaterial = new THREE.MeshBasicMaterial({
  color: '#38bdf8',
  transparent: true,
  opacity: 0.95,
});
export const dimmedLinkMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1 });

export function DynamicConnectionLine({
  sourceId,
  targetId,
  positions,
  isFrozen,
  diffState = 'default',
}: {
  sourceId: string;
  targetId: string;
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  diffState?: 'added' | 'modified' | 'spotlight' | 'dimmed' | 'default';
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const syncedRef = useRef(false);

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

    meshRef.current.scale.set(1, distance, 1);
    syncedRef.current = true;
  });

  const geometry =
    diffState === 'added' || diffState === 'modified' || diffState === 'spotlight'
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
}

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

const REVEAL_INITIAL = 10;
const REVEAL_BATCH_SIZE = 10;
const REVEAL_DELAY_MS = 300;

// Auto-freeze tuning: physics sleeps once max node velocity stays below
// SETTLE_EPSILON for SETTLE_FRAMES consecutive frames (~1s at 60fps).
const SETTLE_EPSILON = 0.01;
const SETTLE_FRAMES = 60;

export default function Tree({
  data,
  onNodeClick,
  positionY = -4,
  scale = 0.5,
  diff = null,
  selectedNodeId,
  onNodeSelect,
  collapsedFolderIds: collapsedFolderIdsProp,
  onToggleCollapse,
  auditReport: auditReportProp,
  ...props
}: TreeProps) {
  const { camera, size } = useThree();
  const controls = useThree((state) => (state as { controls?: any }).controls);
  const { settings, updateSetting } = useSettings();
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedId = selectedNodeId !== undefined ? selectedNodeId : internalSelectedId;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const [internalAuditReport, setInternalAuditReport] = useState<AuditReport | null>(auditReportProp ?? null);
  const auditReport = auditReportProp !== undefined ? auditReportProp : internalAuditReport;

  useEffect(() => {
    const handleAudit = (event: Event) => {
      const detail = (event as CustomEvent<AuditReport>).detail;
      if (detail) {
        setInternalAuditReport(detail);
      }
    };
    window.addEventListener('grove:auditreport', handleAudit);
    return () => window.removeEventListener('grove:auditreport', handleAudit);
  }, []);

  const [isPresentationActive, setIsPresentationActive] = useState(false);
  const isPresentationActiveRef = useRef(false);
  isPresentationActiveRef.current = isPresentationActive;

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      setIsPresentationActive((prev) => (detail?.active !== undefined ? detail.active : !prev));
    };
    window.addEventListener('grove:presentationtoggle', handleToggle);
    return () => window.removeEventListener('grove:presentationtoggle', handleToggle);
  }, []);

  const [internalCollapsedFolders, setInternalCollapsedFolders] = useState<Set<string>>(() => new Set());
  const collapsedFolders = collapsedFolderIdsProp !== undefined ? collapsedFolderIdsProp : internalCollapsedFolders;

  const handleSelect = useCallback(
    (id: string | null) => {
      selectedIdRef.current = id;
      if (selectedNodeId === undefined) {
        setInternalSelectedId(id);
      }
      onNodeSelect?.(id);
      window.dispatchEvent(new CustomEvent('grove:nodeselect', { detail: { nodeId: id } }));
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

  const handleGroupPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      recordPointerDown(e.clientX, e.clientY);
    },
    [recordPointerDown],
  );

  const handleAtomClick = (nodeId: string, event?: ThreeEvent<MouseEvent>) => {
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
    // 3c. Rotação ou deslocamento angular significativo da câmera entre pointerdown e click
    if (camera && pointerDownInfoRef.current.time > 0) {
      const quatAngle = camera.quaternion.angleTo(pointerDownInfoRef.current.camQuat);
      if (quatAngle > 0.008) {
        return;
      }
    }

    const config = rawLayoutData[nodeId];
    if (config?.kind === 'folder' && nodeId !== 'root') {
      const isCurrentlyCollapsed = collapsedFolders.has(nodeId);
      const nextCollapsed = !isCurrentlyCollapsed;
      const nextSet = new Set(collapsedFolders);
      if (nextCollapsed) {
        nextSet.add(nodeId);
      } else {
        nextSet.delete(nodeId);
      }

      if (collapsedFolderIdsProp === undefined) {
        setInternalCollapsedFolders(nextSet);
      }
      onToggleCollapse?.(nodeId, nextCollapsed);
      unfreeze();

      window.dispatchEvent(
        new CustomEvent('grove:foldertoggle', {
          detail: {
            folderId: nodeId,
            collapsed: nextCollapsed,
            count: folderCounts.get(nodeId) ?? 0,
          },
        }),
      );
    }

    if (isPresentationActiveRef.current) {
      setIsPresentationActive(false);
      window.dispatchEvent(new CustomEvent('grove:presentationtoggle', { detail: { active: false } }));
    }

    const currentSelectedId = selectedIdRef.current;
    const nextId = currentSelectedId === nodeId ? null : nodeId;
    selectedIdRef.current = nextId;
    handleSelect(nextId);
    if (nextId !== null) {
      onNodeClick?.(nodeId);
    }
  };

  const handlePointerMissed = useCallback(
    (event?: MouseEvent | PointerEvent) => {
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
      } else if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSelect, settings.showArchitectureMesh, updateSetting]);

  useEffect(() => {
    const handleToggleMesh = (event: Event) => {
      const detail = (event as CustomEvent<{ enabled?: boolean }>).detail;
      if (detail && detail.enabled !== undefined) {
        updateSetting('showArchitectureMesh', detail.enabled);
      } else {
        updateSetting('showArchitectureMesh', !settings.showArchitectureMesh);
      }
    };
    window.addEventListener('grove:togglemesh', handleToggleMesh);
    return () => window.removeEventListener('grove:togglemesh', handleToggleMesh);
  }, [settings.showArchitectureMesh, updateSetting]);

  useEffect(() => {
    const handleSelectNode = (event: Event) => {
      const detail = (event as CustomEvent<{ nodeId: string | null }>).detail;
      if (detail && detail.nodeId !== undefined) {
        handleSelect(detail.nodeId);
      }
    };
    window.addEventListener('grove:selectnode', handleSelectNode);
    return () => window.removeEventListener('grove:selectnode', handleSelectNode);
  }, [handleSelect]);

  const diffResult = useMemo(() => (diff ? diffScans(diff.base, data, diff.baseRef) : null), [diff, data]);
  const addedIds = useMemo(() => (diffResult ? Array.from(diffResult.added) : EMPTY_IDS), [diffResult]);
  const removedIds = useMemo(() => (diffResult ? Array.from(diffResult.removed) : EMPTY_IDS), [diffResult]);
  const modifiedIds = useMemo(() => (diffResult ? Array.from(diffResult.modified) : EMPTY_IDS), [diffResult]);

  // Current data + the base-only nodes that are still visible during diff.
  const rawLayoutData = useMemo(() => {
    if (!diff || removedIds.length === 0) return data;
    const merged: Record<string, TechConfig> = { ...data };
    for (let i = 0; i < removedIds.length; i++) {
      const id = removedIds[i]!;
      const config = diff.base[id];
      if (config) merged[id] = config;
    }
    return merged;
  }, [data, diff, removedIds]);

  const architectureLinks = useMemo(() => buildArchitectureLinks(rawLayoutData), [rawLayoutData]);
  const links = useMemo(() => buildLinks(rawLayoutData), [rawLayoutData]);
  const parentOf = useMemo(() => buildParentMap(links), [links]);

  const effectiveLayoutData = useMemo(() => {
    if (settings.harmonicPalette === false) return rawLayoutData;
    return resolveHarmonicColors(rawLayoutData, links);
  }, [rawLayoutData, links, settings.harmonicPalette]);

  const allNodeIds = useMemo(() => Object.keys(rawLayoutData), [rawLayoutData]);
  const { hiddenIds: folderHiddenIds, folderCounts } = useMemo(
    () => getCollapsedFolderState(collapsedFolders, allNodeIds, parentOf),
    [collapsedFolders, allNodeIds, parentOf],
  );

  const [folderCollapsingIds, setFolderCollapsingIds] = useState<Set<string>>(() => new Set());
  const [folderSproutingIds, setFolderSproutingIds] = useState<Set<string>>(() => new Set());
  const prevFolderHiddenIdsRef = useRef<Set<string>>(folderHiddenIds);
  const collapseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sproutTimerRef = useRef<NodeJS.Timeout | null>(null);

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
  });

  const addedSet = useMemo(() => new Set(addedIds), [addedIds]);
  const removedSet = useMemo(() => new Set(removedIds), [removedIds]);
  const modifiedSet = useMemo(() => new Set(modifiedIds), [modifiedIds]);
  const enteredSet = useMemo(() => new Set(playback.entered), [playback.entered]);
  const exitingSet = useMemo(() => new Set(playback.exiting), [playback.exiting]);
  const goneSet = useMemo(() => new Set(playback.gone), [playback.gone]);
  const collapsingSet = useMemo(() => new Set(playback.collapsing), [playback.collapsing]);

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
  // removed ones whose exit animation finished, unchanged ones that collapsed during diff,
  // and folder descendants that are collapsed (and finished their exit drift).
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
    folderHiddenIds.forEach((id) => {
      if (!folderCollapsingIds.has(id)) {
        set.add(id);
      }
    });
    return set;
  }, [diffResult, addedIds, enteredSet, playback.gone, playback.collapsed, folderHiddenIds, folderCollapsingIds]);

  const renderNodes = useMemo(() => nodesArray.filter((node) => !hidden.has(node.id)), [nodesArray, hidden]);

  // Reveal nodes progressively in batches to spread the cost of mounting
  // Text/SVG-heavy atoms over time instead of all at once at startup. During a
  // diff the playback owns the choreography, so reveal everything.
  const revealAll = diff !== null;
  const revealedCount = useProgressiveCount(nodesArray.length, REVEAL_INITIAL, REVEAL_BATCH_SIZE, REVEAL_DELAY_MS);
  const revealedIds = useMemo(() => {
    if (revealAll) return null;
    return new Set(nodesArray.slice(0, revealedCount).map((node) => node.id));
  }, [revealAll, nodesArray, revealedCount]);

  // Active nodes currently visible and taking part in force layout
  const activeIds = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < renderNodes.length; i++) {
      const id = renderNodes[i]!.id;
      if (!folderHiddenIds.has(id) || folderCollapsingIds.has(id)) {
        if (!revealedIds || revealedIds.has(id)) {
          set.add(id);
        }
      }
    }
    return set;
  }, [revealedIds, renderNodes, folderHiddenIds, folderCollapsingIds]);

  const { positions, velocities, update, freeze, unfreeze, isFrozen } = useForceLayout(nodes, links, {
    repulsionStrength: settings.repulsionStrength,
    springStrength: settings.springStrength,
    springRestLength: settings.springRestLength,
    damping: settings.damping,
    centerForce: settings.centerForce,
    sproutStrength: settings.sproutStrength,
    activeIds,
  });

  // Register unfreeze so Scene's OrbitControls can wake physics on interaction
  useEffect(() => registerUnfreeze(unfreeze), [unfreeze]);

  // Wake layout whenever a new progressive batch of child nodes sprouts
  useEffect(() => {
    unfreeze();
  }, [revealedCount, unfreeze]);

  // Folder collapse and expansion animations
  useEffect(() => {
    const prev = prevFolderHiddenIdsRef.current;
    if (prev === folderHiddenIds) return;

    const newlyCollapsed = new Set<string>();
    folderHiddenIds.forEach((id) => {
      if (!prev.has(id)) newlyCollapsed.add(id);
    });

    const newlyExpanded = new Set<string>();
    prev.forEach((id) => {
      if (!folderHiddenIds.has(id)) newlyExpanded.add(id);
    });

    prevFolderHiddenIdsRef.current = folderHiddenIds;

    if (newlyCollapsed.size > 0) {
      setFolderCollapsingIds(newlyCollapsed);
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = setTimeout(() => {
        setFolderCollapsingIds(new Set());
      }, 350);
      unfreeze();
    }

    if (newlyExpanded.size > 0) {
      setFolderSproutingIds(newlyExpanded);
      if (sproutTimerRef.current) clearTimeout(sproutTimerRef.current);
      sproutTimerRef.current = setTimeout(() => {
        setFolderSproutingIds(new Set());
      }, 350);
      unfreeze();
    }
  }, [folderHiddenIds, unfreeze]);

  useEffect(() => {
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      if (sproutTimerRef.current) clearTimeout(sproutTimerRef.current);
    };
  }, []);

  // If the selected node becomes hidden due to folder collapse, deselect it
  useEffect(() => {
    if (selectedId && folderHiddenIds.has(selectedId)) {
      handleSelect(null);
    }
  }, [selectedId, folderHiddenIds, handleSelect]);

  // Global custom event listeners for folder toggling and collapse/expand all
  useEffect(() => {
    const handleToggle = (e: Event) => {
      const customEvent = e as CustomEvent<{ folderId: string }>;
      const fId = customEvent.detail?.folderId;
      if (fId && fId !== 'root' && rawLayoutData[fId]?.kind === 'folder') {
        setInternalCollapsedFolders((prev) => {
          const next = new Set(prev);
          if (next.has(fId)) next.delete(fId);
          else next.add(fId);
          return next;
        });
        unfreeze();
      }
    };
    const handleCollapseAll = () => {
      const allFolders = new Set<string>();
      Object.entries(rawLayoutData).forEach(([id, cfg]) => {
        if (cfg.kind === 'folder' && id !== 'root') allFolders.add(id);
      });
      setInternalCollapsedFolders(allFolders);
      unfreeze();
    };
    const handleExpandAll = () => {
      setInternalCollapsedFolders(new Set());
      unfreeze();
    };

    window.addEventListener('grove:togglefolder', handleToggle);
    window.addEventListener('grove:foldertoggle', handleToggle);
    window.addEventListener('grove:collapseall', handleCollapseAll);
    window.addEventListener('grove:expandall', handleExpandAll);
    return () => {
      window.removeEventListener('grove:togglefolder', handleToggle);
      window.removeEventListener('grove:foldertoggle', handleToggle);
      window.removeEventListener('grove:collapseall', handleCollapseAll);
      window.removeEventListener('grove:expandall', handleExpandAll);
    };
  }, [rawLayoutData, unfreeze]);

  // Re-accommodate layout when entering or exiting diff mode, or when collapsed node count changes
  const prevDiffRef = useRef<TreeDiff | null>(diff);
  const lastCollapsedRef = useRef<string[]>([]);
  const sproutedIdsRef = useRef<Set<string>>(new Set());
  const [, setSproutCount] = useState(0);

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
        }, DIFF_TRANSITION_S * 1000);
        prevDiffRef.current = diff;
        unfreeze();
        return () => clearTimeout(timer);
      }
      prevDiffRef.current = diff;
      unfreeze();
    }
  }, [diff, unfreeze]);

  const prevCollapsedCountRef = useRef(0);
  useEffect(() => {
    if (playback.collapsed.length !== prevCollapsedCountRef.current) {
      prevCollapsedCountRef.current = playback.collapsed.length;
      unfreeze();
    }
  }, [playback.collapsed.length, unfreeze]);

  const playbackActiveRef = useRef(playback.active);
  playbackActiveRef.current = playback.active;

  // Auto-freeze physics once the layout settles (max velocity below epsilon
  // for SETTLE_FRAMES consecutive frames) to stop the O(N²) simulation cost.
  const settleCounterRef = useRef(0);
  useFrame((_, delta) => {
    if (isFrozen()) return;
    update(delta);

    // Never freeze mid-playback or while progressive reveal is ongoing: wait
    // for all nodes to sprout and find their place.
    if (playbackActiveRef.current || (revealedIds && revealedIds.size < nodesArray.length)) {
      settleCounterRef.current = 0;
      return;
    }

    let maxSpeed = 0;
    velocities.forEach((vel) => {
      const speed = vel.length();
      if (speed > maxSpeed) maxSpeed = speed;
    });

    if (maxSpeed < SETTLE_EPSILON) {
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
          !collapsingSet.has(link.target) &&
          !folderCollapsingIds.has(link.source) &&
          !folderCollapsingIds.has(link.target),
      ),
    [links, hidden, exitingSet, collapsingSet, folderCollapsingIds],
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
    for (const [id, config] of Object.entries(rawLayoutData)) map.set(id, config.scale ?? 1);
    return map;
  }, [rawLayoutData]);

  // Direct neighbors (parent and children) for 3D spotlight highlighting
  const selectedNeighborIds = useMemo(() => {
    if (!selectedId) return EMPTY_IDS;
    const neighbors: string[] = [];
    for (let i = 0; i < links.length; i++) {
      const l = links[i]!;
      if (l.source === selectedId) {
        neighbors.push(l.target);
      } else if (l.target === selectedId) {
        neighbors.push(l.source);
      }
    }
    return neighbors;
  }, [selectedId, links]);

  const { rotated, zoomed, moved, resetInteractions } = useInteractions();
  const userInteractedRef = useRef(false);
  const isFittingRef = useRef(false);
  const fitDistanceRef = useRef(25);
  const wasFrozenRef = useRef<boolean | null>(null);

  // Cinematic camera flight tuning: ease-in-out flight to focused node
  const FOCUS_FLIGHT_DURATION = settings.cinematicFlightDuration;
  const focusPhaseRef = useRef<'idle' | 'flying-to-node' | 'tracking-node' | 'flying-to-overview' | 'flying-to-diff'>(
    'idle',
  );
  const focusProgressRef = useRef(0);
  const flightStartTarget = useRef(new THREE.Vector3());
  const flightStartCamPos = useRef(new THREE.Vector3());
  const flightDesiredCamDir = useRef(new THREE.Vector3());
  const flightEndTarget = useRef(new THREE.Vector3());
  const flightEndCamPos = useRef(new THREE.Vector3());
  const prevSelectedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!controls || !('target' in controls) || !camera) return;
    if (prevSelectedIdRef.current === selectedId) return;
    const prev = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;

    if (selectedId) {
      flightStartTarget.current.copy(controls.target as THREE.Vector3);
      flightStartCamPos.current.copy(camera.position);

      const isOrtho =
        'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);
      if (isOrtho) {
        flightDesiredCamDir.current.set(0, 0, 1);
      } else {
        scratchDir.subVectors(camera.position, controls.target as THREE.Vector3).normalize();
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.35, 1).normalize();
        scratchDir.y = Math.max(0.12, Math.min(0.45, scratchDir.y));
        scratchDir.normalize();
        flightDesiredCamDir.current.copy(scratchDir);
      }

      focusProgressRef.current = 0;
      focusPhaseRef.current = 'flying-to-node';
      userInteractedRef.current = false;
      isFittingRef.current = false;
    } else if (prev !== null) {
      flightStartTarget.current.copy(controls.target as THREE.Vector3);
      flightStartCamPos.current.copy(camera.position);
      focusProgressRef.current = 0;
      focusPhaseRef.current = 'flying-to-overview';
      userInteractedRef.current = false;
      isFittingRef.current = false;
    }
  }, [selectedId, controls, camera]);

  if ((rotated || zoomed || moved) && !isFittingRef.current && focusPhaseRef.current === 'idle') {
    userInteractedRef.current = true;
  }

  // Automatically fit camera view when switching between 2D and 3D mode
  useEffect(() => {
    userInteractedRef.current = false;
    isFittingRef.current = true;
    resetInteractions();
  }, [settings.viewMode, resetInteractions]);

  // Handle Fit Camera event dispatched from StatusBar
  useEffect(() => {
    const handleFitCamera = (event?: Event) => {
      const detail = (event as CustomEvent<{ preview?: boolean }> | undefined)?.detail;
      // Do not disrupt user's custom viewpoint on Settings preview mount/resize
      if (detail?.preview && userInteractedRef.current) {
        return;
      }
      if (selectedId !== null) {
        handleSelect(null);
      }
      userInteractedRef.current = false;
      isFittingRef.current = true;
      resetInteractions();
    };
    const handleCameraPan = () => {
      userInteractedRef.current = true;
      isFittingRef.current = false;
    };
    window.addEventListener('grove:fitcamera', handleFitCamera);
    window.addEventListener('grove:camerapan', handleCameraPan);
    return () => {
      window.removeEventListener('grove:fitcamera', handleFitCamera);
      window.removeEventListener('grove:camerapan', handleCameraPan);
    };
  }, [resetInteractions, selectedId, handleSelect]);

  // Handle Diff Isolation, Layer Filter, and Subgraph Focus events
  useEffect(() => {
    const handleDiffIsolate = (event: Event) => {
      const detail = (event as CustomEvent<DiffIsolateDetail>).detail;
      if (detail) {
        setIsDiffIsolated(detail.isolate);
        unfreeze();
      }
    };

    const handleDiffFilter = (event: Event) => {
      const detail = (event as CustomEvent<DiffFilterDetail>).detail;
      if (detail?.layer) {
        setDiffLayer(detail.layer);
        unfreeze();
      }
    };

    const handleDiffSubgraphFocus = (event: Event) => {
      if (!controls || !('target' in controls) || !camera) return;
      const detail = (event as CustomEvent<DiffSubgraphFocusDetail>).detail;
      const layer = detail?.layer ?? diffLayerRef.current;

      const layerIds =
        layer === 'added'
          ? addedIds
          : layer === 'modified'
            ? modifiedIds
            : layer === 'removed'
              ? removedIds
              : [...addedIds, ...removedIds, ...modifiedIds];

      if (layerIds.length === 0) return;

      const s = scale ?? 0.5;
      const py = positionY ?? -4;

      let minX = Infinity,
        maxX = -Infinity;
      let minY = Infinity,
        maxY = -Infinity;
      let minZ = Infinity,
        maxZ = -Infinity;
      let count = 0;

      for (let i = 0; i < layerIds.length; i++) {
        const id = layerIds[i];
        if (!id) continue;
        const pos = positions.get(id);
        if (!pos) continue;
        const wx = pos.x * s;
        const wy = py + pos.y * s;
        const wz = (pos.z ?? 0) * s;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
        count++;
      }

      if (count === 0 || minX === Infinity) return;

      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const cz = (minZ + maxZ) / 2;
      diffCenterTargetRef.current.set(cx, cy, cz);

      const dx = maxX - minX;
      const dy = maxY - minY;
      const dz = maxZ - minZ;
      const maxSpan = Math.max(dx, dy, dz, 8);
      const desiredDist = Math.max(14, Math.min(180, maxSpan * 1.5 + 8));
      diffDesiredDistRef.current = desiredDist;

      flightStartTarget.current.copy(controls.target as THREE.Vector3);
      flightStartCamPos.current.copy(camera.position);

      scratchDir.subVectors(camera.position, diffCenterTargetRef.current).normalize();
      if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.3, 1).normalize();
      scratchDir.y = Math.max(0.12, Math.min(0.45, scratchDir.y));
      scratchDir.normalize();

      flightEndTarget.current.copy(diffCenterTargetRef.current);
      flightEndCamPos.current.copy(diffCenterTargetRef.current).addScaledVector(scratchDir, desiredDist);

      focusProgressRef.current = 0;
      focusPhaseRef.current = 'flying-to-diff';
      userInteractedRef.current = false;
      isFittingRef.current = false;
    };

    window.addEventListener('grove:diffisolate', handleDiffIsolate);
    window.addEventListener('grove:difffilter', handleDiffFilter);
    window.addEventListener('grove:diffsubgraphfocus', handleDiffSubgraphFocus);
    return () => {
      window.removeEventListener('grove:diffisolate', handleDiffIsolate);
      window.removeEventListener('grove:difffilter', handleDiffFilter);
      window.removeEventListener('grove:diffsubgraphfocus', handleDiffSubgraphFocus);
    };
  }, [addedIds, modifiedIds, removedIds, scale, positionY, positions, controls, camera, unfreeze]);

  // Broadcast graph metrics when node counts change
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('grove:graphmetrics', {
        detail: {
          nodesCount: visibleNodes.length,
          linksCount: visibleLinks.length,
          isPhysicsFrozen: isFrozen(),
          fitDistance: fitDistanceRef.current,
        },
      }),
    );
  }, [visibleNodes.length, visibleLinks.length, isFrozen]);

  const broadcastMinimapNodes = useCallback(() => {
    const s = scale ?? 0.5;
    const py = positionY ?? -4;
    const items: MinimapNodeData[] = [];

    for (let i = 0; i < visibleNodes.length; i++) {
      const node = visibleNodes[i];
      if (!node) continue;
      const pos = positions.get(node.id);
      if (!pos) continue;

      items.push({
        id: node.id,
        x: pos.x * s,
        y: py + pos.y * s,
        z: (pos.z ?? 0) * s,
        kind: node.kind ?? 'dep',
        label: node.label ?? node.id,
        scale: effectiveLayoutData[node.id]?.scale ?? 1,
      });
    }

    window.dispatchEvent(
      new CustomEvent('grove:minimapnodes', {
        detail: { nodes: items },
      }),
    );
  }, [visibleNodes, positions, scale, positionY, effectiveLayoutData]);

  // Broadcast minimap nodes on visible nodes change
  useEffect(() => {
    broadcastMinimapNodes();
  }, [broadcastMinimapNodes]);

  const lastBroadcastCamPos = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const lastBroadcastTarget = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const minimapFrameRef = useRef(0);

  // Auto-framing: smoothly recede camera backwards as nodes sprout and layout expands,
  // ensuring no 3D node gets clipped out of the viewport. Halts if the user
  // manually rotates, zooms, or pans with controls. Also halts when a node is
  // selected and the user has recently interacted, to preserve the framed view.
  useFrame((_, delta) => {
    const currentFrozen = isFrozen();
    if (currentFrozen !== wasFrozenRef.current) {
      wasFrozenRef.current = currentFrozen;
      window.dispatchEvent(
        new CustomEvent('grove:graphmetrics', {
          detail: {
            nodesCount: visibleNodes.length,
            linksCount: visibleLinks.length,
            isPhysicsFrozen: currentFrozen,
            fitDistance: fitDistanceRef.current,
          },
        }),
      );
      if (currentFrozen) {
        broadcastMinimapNodes();
      }
    }

    if (!currentFrozen) {
      minimapFrameRef.current = (minimapFrameRef.current + 1) % 24;
      if (minimapFrameRef.current === 0) {
        broadcastMinimapNodes();
      }
    }

    // Broadcast camera update if camera or target moved during flight/presentation
    if (controls && 'target' in controls && camera) {
      const target = controls.target as THREE.Vector3;
      if (
        camera.position.distanceToSquared(lastBroadcastCamPos.current) > 0.04 ||
        target.distanceToSquared(lastBroadcastTarget.current) > 0.04
      ) {
        lastBroadcastCamPos.current.copy(camera.position);
        lastBroadcastTarget.current.copy(target);
        const isPersp =
          'isPerspectiveCamera' in camera && Boolean((camera as THREE.PerspectiveCamera).isPerspectiveCamera);
        window.dispatchEvent(
          new CustomEvent('grove:cameraupdate', {
            detail: {
              camX: camera.position.x,
              camY: camera.position.y,
              camZ: camera.position.z,
              targetX: target.x,
              targetY: target.y,
              targetZ: target.z,
              fov: isPersp ? (camera as THREE.PerspectiveCamera).fov : 45,
              aspect: isPersp ? (camera as THREE.PerspectiveCamera).aspect : 1.6,
            },
          }),
        );
      }
    }

    // Yield camera framing and controls completely to PresentationMode when active
    if (isPresentationActiveRef.current) {
      return;
    }

    // Halt auto-framing if user has interacted, unless we're tracking a selected node
    if (userInteractedRef.current && !isFittingRef.current && focusPhaseRef.current === 'idle') {
      // If no selected node, return early to halt auto-framing
      if (selectedId === null) return;
      // If a node is selected and user interacted, preserve the current framed view
      // instead of auto-framing away. Jump to tracking mode to keep the selected
      // node centered, and skip the auto-framing logic below.
      if (selectedId !== null) {
        // Jump to tracking mode to keep the selected node centered,
        // and skip the auto-framing logic below.
        focusPhaseRef.current = 'tracking-node' as const;
        focusProgressRef.current = 0;
        flightStartTarget.current.copy(controls.target as THREE.Vector3);
        flightStartCamPos.current.copy(camera.position);
        scratchDir.subVectors(camera.position, controls.target as THREE.Vector3).normalize();
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.35, 1).normalize();
        scratchDir.y = Math.max(0.12, Math.min(0.45, scratchDir.y));
        scratchDir.normalize();
        flightDesiredCamDir.current.copy(scratchDir);
        return;
      }
    }
    if (!camera) return;
    if (!controls || !('target' in controls)) return;

    const isOrtho =
      'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);
    const orthoCam = isOrtho ? (camera as THREE.OrthographicCamera) : null;
    const perspCam = !isOrtho && 'isPerspectiveCamera' in camera ? (camera as THREE.PerspectiveCamera) : null;

    if (!perspCam && !orthoCam) return;

    const activeNodes = revealedIds ? visibleNodes : renderNodes;
    if (activeNodes.length === 0) return;

    const s = scale ?? 0.5;
    const py = positionY ?? -4;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < activeNodes.length; i++) {
      const node = activeNodes[i];
      if (!node) continue;
      const pos = positions.get(node.id);
      if (!pos) continue;

      const wx = pos.x * s;
      const wy = py + pos.y * s;
      const wz = (pos.z ?? 0) * s;

      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }

    if (minX === Infinity) return;

    // Geometric center of the active grove in world space
    const centerWorldX = (minX + maxX) / 2;
    const centerWorldY = (minY + maxY) / 2;
    const centerWorldZ = (minZ + maxZ) / 2;

    const target = controls.target as THREE.Vector3;

    // Calculate distance/zoom required from the center to comfortably fit all nodes,
    // accounting for orbital rings, text label plates, and depth variations.
    const atomPadding = 4.5;
    let maxDistNeeded = 25;

    if (perspCam) {
      const vFovRad = (perspCam.fov * Math.PI) / 180;
      const tanHalfVFov = Math.tan(vFovRad / 2);
      const aspect = size.width > 0 && size.height > 0 ? size.width / size.height : 1.6;
      const tanHalfHFov = tanHalfVFov * aspect;

      for (let i = 0; i < activeNodes.length; i++) {
        const node = activeNodes[i];
        if (!node) continue;
        const pos = positions.get(node.id);
        if (!pos) continue;

        const wx = pos.x * s;
        const wy = py + pos.y * s;
        const wz = (pos.z ?? 0) * s;

        const dx = Math.abs(wx - centerWorldX) + atomPadding;
        const dy = Math.abs(wy - centerWorldY) + atomPadding;
        const dz = wz - centerWorldZ;

        const distX = dx / tanHalfHFov + dz;
        const distY = dy / tanHalfVFov + dz;

        if (distX > maxDistNeeded) maxDistNeeded = distX;
        if (distY > maxDistNeeded) maxDistNeeded = distY;
      }
    }

    let desiredZoom = 20;
    if (orthoCam) {
      const vpWidth =
        orthoCam.right > orthoCam.left ? orthoCam.right - orthoCam.left : size.width > 0 ? size.width : 1200;
      const vpHeight =
        orthoCam.top > orthoCam.bottom ? orthoCam.top - orthoCam.bottom : size.height > 0 ? size.height : 800;

      const contentWidth = maxX - minX + 2 * atomPadding;
      const contentHeight = maxY - minY + 2 * atomPadding;

      const neededWorldWidth = Math.max(10, contentWidth * 1.35);
      const neededWorldHeight = Math.max(10, contentHeight * 1.35);

      const zoomX = vpWidth / neededWorldWidth;
      const zoomY = vpHeight / neededWorldHeight;
      desiredZoom = Math.max(0.5, Math.min(80, Math.min(zoomX, zoomY)));
    }

    // Add 30% safety margin for comfortable framing and UI breathing room in 3D,
    // or map virtual distance for StatusBar in 2D
    const desiredDistance = orthoCam
      ? VIRTUAL_ORTHO_CONSTANT / desiredZoom
      : Math.min(280, Math.max(25, maxDistNeeded * 1.3));

    // 1. Cinematic flight directly to selected node (or smoothly follow moving node)
    if (focusPhaseRef.current === 'flying-to-node' && selectedId) {
      if (userInteractedRef.current) {
        focusPhaseRef.current = 'tracking-node';
      }

      focusProgressRef.current = Math.min(1, focusProgressRef.current + delta / FOCUS_FLIGHT_DURATION);
      const t = focusProgressRef.current;
      const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

      const pos = positions.get(selectedId);
      if (pos) {
        const wx = pos.x * s;
        const wy = py + pos.y * s;
        const wz = (pos.z ?? 0) * s;

        flightEndTarget.current.set(wx, wy, wz);

        if (orthoCam) {
          flightEndCamPos.current.set(wx, wy, camera.position.z);
        } else {
          const nodeScale = rawLayoutData[selectedId]?.scale ?? 1;
          const focalDist = Math.max(5.0, nodeScale * 7.5);
          flightEndCamPos.current.copy(flightEndTarget.current).addScaledVector(flightDesiredCamDir.current, focalDist);
        }

        target.lerpVectors(flightStartTarget.current, flightEndTarget.current, ease);
        camera.position.lerpVectors(flightStartCamPos.current, flightEndCamPos.current, ease);

        if (typeof controls.update === 'function') {
          setProgrammaticCamera(true);
          try {
            controls.update();
          } finally {
            setProgrammaticCamera(false);
          }
        }

        const curDist = camera.position.distanceTo(target);
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: curDist },
          }),
        );

        if (t >= 1) {
          focusPhaseRef.current = 'tracking-node';
        }
      }
      return;
    }

    // 2. Cinematic return flight to overview (~1.8s duration)
    if (focusPhaseRef.current === 'flying-to-overview') {
      if (userInteractedRef.current) {
        focusPhaseRef.current = 'idle';
        return;
      }

      focusProgressRef.current = Math.min(1, focusProgressRef.current + delta / 1.8);
      const t = focusProgressRef.current;
      const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

      flightEndTarget.current.set(centerWorldX, centerWorldY, centerWorldZ);
      if (orthoCam) {
        flightEndCamPos.current.set(centerWorldX, centerWorldY, camera.position.z);
      } else {
        scratchDir.subVectors(camera.position, flightEndTarget.current).normalize();
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.2, 1).normalize();
        flightEndCamPos.current.copy(flightEndTarget.current).addScaledVector(scratchDir, desiredDistance);
      }

      target.lerpVectors(flightStartTarget.current, flightEndTarget.current, ease);
      camera.position.lerpVectors(flightStartCamPos.current, flightEndCamPos.current, ease);

      if (typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }

      const curDist = camera.position.distanceTo(target);
      window.dispatchEvent(
        new CustomEvent('grove:cameradistance', {
          detail: { distance: curDist },
        }),
      );

      if (t >= 1) {
        focusPhaseRef.current = 'idle';
      }
      return;
    }

    // 3. Cinematic flight directly to diff subgraph (~1.3s duration)
    if (focusPhaseRef.current === 'flying-to-diff') {
      if (userInteractedRef.current) {
        focusPhaseRef.current = 'idle';
        return;
      }

      focusProgressRef.current = Math.min(1, focusProgressRef.current + delta / 1.3);
      const t = focusProgressRef.current;
      const ease = t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

      target.lerpVectors(flightStartTarget.current, flightEndTarget.current, ease);
      camera.position.lerpVectors(flightStartCamPos.current, flightEndCamPos.current, ease);

      if (typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }

      const curDist = camera.position.distanceTo(target);
      window.dispatchEvent(
        new CustomEvent('grove:cameradistance', {
          detail: { distance: curDist },
        }),
      );

      if (t >= 1) {
        focusPhaseRef.current = 'idle';
      }
      return;
    }

    // 4. Real-time active camera tracking while a node is selected:
    // Continuous lockstep tracking keeps the moving/animated node centered in the viewport
    // with optimal focal framing zoom, never losing sight of the node as forces act on it.
    if (selectedId && (focusPhaseRef.current === 'tracking-node' || focusPhaseRef.current === 'idle')) {
      const pos = positions.get(selectedId);
      if (pos) {
        const wx = pos.x * s;
        const wy = py + pos.y * s;
        const wz = (pos.z ?? 0) * s;

        const nodeScale = rawLayoutData[selectedId]?.scale ?? 1;
        const focalDist = Math.max(5.0, nodeScale * 7.5);

        // World-space displacement of the node since last frame
        const shiftX = wx - target.x;
        const shiftY = wy - target.y;
        const shiftZ = wz - target.z;

        // Immediately update orbit controls target so the node stays dead center
        target.x = wx;
        target.y = wy;
        target.z = wz;

        // Shift camera position in exact lockstep so viewing angle and perspective are preserved
        camera.position.x += shiftX;
        camera.position.y += shiftY;
        camera.position.z += shiftZ;

        if (!orthoCam) {
          // Smoothly adjust camera distance to maintain optimal focal zoom framing
          scratchDir.subVectors(camera.position, target);
          const currentDist = scratchDir.length();
          if (currentDist > 0.001) {
            scratchDir.normalize();
            const distDiff = focalDist - currentDist;
            if (Math.abs(distDiff) > 0.02) {
              const zoomAdjustment = distDiff * Math.min(1, delta * 8);
              camera.position.addScaledVector(scratchDir, -zoomAdjustment);
            }
          }
        }

        if (typeof controls.update === 'function') {
          setProgrammaticCamera(true);
          try {
            controls.update();
          } finally {
            setProgrammaticCamera(false);
          }
        }

        const curDist = camera.position.distanceTo(target);
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: curDist },
          }),
        );
      }
      return;
    }

    // Always keep graphmetrics fitDistance updated for the StatusBar HUD
    if (Math.abs(desiredDistance - fitDistanceRef.current) > 1.5) {
      fitDistanceRef.current = desiredDistance;
      window.dispatchEvent(
        new CustomEvent('grove:graphmetrics', {
          detail: {
            nodesCount: visibleNodes.length,
            linksCount: visibleLinks.length,
            isPhysicsFrozen: currentFrozen,
            fitDistance: desiredDistance,
          },
        }),
      );
    }

    // While a node is selected, or if user manually navigated (and is not explicitly fitting),
    // preserve the user's camera viewpoint and zoom distance without auto-framing away
    if (selectedId !== null || (userInteractedRef.current && !isFittingRef.current)) return;

    // Pan camera: move target and camera eye position together to prevent camera tilt/rotation
    const lerpSpeed = Math.min(1, delta * 2.5);
    const nextTargetX = THREE.MathUtils.lerp(target.x, centerWorldX, lerpSpeed);
    const nextTargetY = THREE.MathUtils.lerp(target.y, centerWorldY, lerpSpeed);
    const nextTargetZ = THREE.MathUtils.lerp(target.z, centerWorldZ, lerpSpeed);

    const deltaX = nextTargetX - target.x;
    const deltaY = nextTargetY - target.y;
    const deltaZ = nextTargetZ - target.z;

    target.x = nextTargetX;
    target.y = nextTargetY;
    target.z = nextTargetZ;

    camera.position.x += deltaX;
    camera.position.y += deltaY;
    camera.position.z += deltaZ;

    if (orthoCam) {
      const currentZoom = orthoCam.zoom;
      const newZoom =
        isFittingRef.current || desiredZoom < currentZoom - 0.1
          ? THREE.MathUtils.lerp(currentZoom, desiredZoom, Math.min(1, delta * 3.5))
          : currentZoom;

      if (Math.abs(newZoom - currentZoom) > 0.02) {
        orthoCam.zoom = newZoom;
        orthoCam.updateProjectionMatrix();
        const curDist = VIRTUAL_ORTHO_CONSTANT / newZoom;
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: curDist },
          }),
        );
      }

      if (
        isFittingRef.current &&
        Math.abs(desiredZoom - currentZoom) < 0.1 &&
        Math.abs(target.x - centerWorldX) < 0.1 &&
        Math.abs(target.y - centerWorldY) < 0.1
      ) {
        isFittingRef.current = false;
      }
    } else {
      const currentDistance = camera.position.distanceTo(target);

      // Smoothly dolly distance towards desiredDistance
      const newDistance =
        isFittingRef.current || desiredDistance > currentDistance + 0.05
          ? THREE.MathUtils.lerp(currentDistance, desiredDistance, Math.min(1, delta * 3.0))
          : currentDistance;

      if (isFittingRef.current && Math.abs(desiredDistance - currentDistance) < 0.2) {
        isFittingRef.current = false;
      }

      if (Math.abs(newDistance - currentDistance) > 0.05) {
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: newDistance },
          }),
        );
      }

      scratchDir.subVectors(camera.position, target).normalize();
      if (scratchDir.lengthSq() === 0) scratchDir.set(0, 0, 1);
      camera.position.copy(target).addScaledVector(scratchDir, newDistance);
    }

    if (typeof controls.update === 'function') {
      setProgrammaticCamera(true);
      try {
        controls.update();
      } finally {
        setProgrammaticCamera(false);
      }
    }
  });

  return (
    <group
      position={[0, positionY, 0]}
      scale={scale}
      onPointerDown={handleGroupPointerDown}
      onPointerMissed={handlePointerMissed}
      {...props}
    >
      {settings.showLines &&
        visibleLinks.map((link) => {
          const isAddedLink = addedSet.has(link.target);
          const isModifiedLink = modifiedSet.has(link.target);
          const isSpotlightLink = selectedId ? link.source === selectedId || link.target === selectedId : false;
          const isDimmed = selectedId ? !isSpotlightLink : false;

          const diffState = isSpotlightLink
            ? 'spotlight'
            : isDimmed
              ? 'dimmed'
              : isAddedLink
                ? 'added'
                : isModifiedLink
                  ? 'modified'
                  : 'default';

          return (
            <DynamicConnectionLine
              key={`link-${link.source}-${link.target}`}
              sourceId={link.source}
              targetId={link.target}
              positions={positions}
              isFrozen={isFrozen}
              diffState={diffState}
            />
          );
        })}

      <ArchitectureMesh
        links={architectureLinks}
        positions={positions}
        isFrozen={isFrozen}
        selectedNodeId={selectedId}
        enabled={settings.showArchitectureMesh}
        intensity={settings.architectureMeshIntensity}
      />

      {visibleNodes.map((node) => {
        const config = effectiveLayoutData[node.id];
        if (!config) return null;
        const iconKey = effectiveIcons.get(node.id);
        const Icon = iconKey ? iconRegistry[iconKey] : undefined;
        const BadgeIcon = config.badge ? iconRegistry[config.badge] : undefined;
        const isAdded = addedSet.has(node.id);
        const isRemoved = removedSet.has(node.id);
        const isModified = modifiedSet.has(node.id);
        const isExiting = exitingSet.has(node.id) || collapsingSet.has(node.id) || folderCollapsingIds.has(node.id);
        const isSprouting = sproutedIdsRef.current.has(node.id) || folderSproutingIds.has(node.id);
        const isFolderCollapsed = collapsedFolders.has(node.id);
        const count = folderCounts.get(node.id);

        return (
          <PhysicsNode
            key={node.id}
            nodeId={node.id}
            parentId={parentOf.get(node.id)}
            positions={positions}
            isFrozen={isFrozen}
            exiting={isExiting}
          >
            <NodeAtom
              label={config.label}
              scale={config.scale ?? 1}
              onClickHandler={(event) => handleAtomClick(node.id, event)}
              primaryColor={config.color}
              textBgColor={config.textBgColor ?? config.color}
              Icon={Icon ?? DefaultIcon}
              BadgeIcon={BadgeIcon}
              diffState={isAdded ? 'added' : isRemoved ? 'removed' : isModified ? 'modified' : 'unchanged'}
              entering={isAdded || (!revealAll && revealedCount < nodesArray.length) || isSprouting}
              exiting={isExiting}
              selected={node.id === selectedId}
              collapsed={isFolderCollapsed}
              collapsedCount={count}
            />
          </PhysicsNode>
        );
      })}

      {enteredAddedIds.length > 0 && (diffLayer === 'all' || diffLayer === 'added') && (
        <DiffHalos
          ids={enteredAddedIds}
          color='#34d399'
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
          pulse
        />
      )}

      {exitingVisibleIds.length > 0 && (diffLayer === 'all' || diffLayer === 'removed') && (
        <DiffHalos
          ids={exitingVisibleIds}
          color='#f87171'
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
          pulse
        />
      )}

      {modifiedIds.length > 0 && (diffLayer === 'all' || diffLayer === 'modified') && (
        <DiffHalos
          ids={modifiedIds}
          color='#fbbf24'
          positions={positions}
          scales={nodeScales}
          isFrozen={isFrozen}
          pulse
        />
      )}

      {selectedId && positions.has(selectedId) && settings.showDiffHalos && (
        <>
          <DiffHalos
            ids={[selectedId]}
            color={settings.accentColor}
            positions={positions}
            scales={nodeScales}
            isFrozen={isFrozen}
            pulse
          />
          {selectedNeighborIds.length > 0 && (
            <DiffHalos
              ids={selectedNeighborIds}
              color='#38bdf8'
              positions={positions}
              scales={nodeScales}
              isFrozen={isFrozen}
              pulse={false}
            />
          )}
          <pointLight
            position={[
              positions.get(selectedId)!.x,
              positions.get(selectedId)!.y + 3.5,
              positions.get(selectedId)!.z + 2.5,
            ]}
            color='#38bdf8'
            intensity={1.5}
            distance={24}
            decay={2}
          />
        </>
      )}

      <AuditHalos
        auditReport={auditReport}
        positions={positions}
        scales={nodeScales}
        isFrozen={isFrozen}
        enabled={settings.showDiffHalos}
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
    </group>
  );
}
