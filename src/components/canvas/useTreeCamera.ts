import * as THREE from 'three';
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useInteractions } from '@/context/InteractionContext';
import type { GroveSettings } from '@/context/SettingsContext';
import type { TechConfig } from '@/config/techIcons';
import type { MinimapNodeData } from '@/components/dom/Minimap';
import type { DiffLayer, DiffSubgraphFocusDetail } from '@/components/dom/DiffSelector';
import { emit, useGroveEvent, type FlyToNodeDetail } from '@/lib/groveEvents';
import { computeActionCluster, computeGraphCenter } from '@/lib/graphHull';
import { prefersReducedMotion } from '@/lib/motion';
import { VIRTUAL_ORTHO_CONSTANT } from './Scene';
import { setProgrammaticCamera } from './physicsControl';
import { calculateFocusDistance, computeFramingBounds, computeOrthoDesiredZoom, easeInOutQuint } from './cameraMath';
import type { ForceNodeData } from './NodeAtom';
import type { TargetAction } from './UserParticles';

export { calculateFocusDistance };

const scratchDir = new THREE.Vector3();

/** HUD readout for the zoom percentage (called every frame while the camera moves). */
function broadcastCameraDistance(distance: number): void {
  emit('grove:cameradistance', { distance });
}

export interface UseTreeCameraOptions {
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  scale?: number;
  positionY?: number;
  visibleNodes: ForceNodeData[];
  visibleLinksCount: number;
  renderNodes: ForceNodeData[];
  revealedIds: Set<string> | null;
  rawLayoutData: Record<string, TechConfig>;
  effectiveLayoutData: Record<string, TechConfig>;
  nodeScales: Map<string, number>;
  selectedId: string | null;
  handleSelect: (nodeId: string | null) => void;
  settings: GroveSettings;
  timelineMode: boolean;
  diffBaseRef?: string;
  addedIds: string[];
  removedIds: string[];
  modifiedIds: string[];
  diffLayerRef: MutableRefObject<DiffLayer>;
  diffCenterTargetRef: MutableRefObject<THREE.Vector3>;
  diffDesiredDistRef: MutableRefObject<number>;
  computedTargetActions: TargetAction[];
  targetNodeIds?: string[];
  settingsWidthRef: MutableRefObject<number>;
  panelRecenterRef: MutableRefObject<boolean>;
  isPresentationActiveRef: MutableRefObject<boolean>;
  setIsPresentationActive: (active: boolean) => void;
}

/**
 * Manages 3D/2D camera framing, cinematic flights (node focus, overview, diff subgraph),
 * timeline camera director (auto-follow with deadband and 3s inactivity resume),
 * panel-resize recentering, Fit Screen (normal & slow), and minimap/metrics broadcasts.
 */
export function useTreeCamera({
  positions,
  isFrozen,
  scale,
  positionY,
  visibleNodes,
  visibleLinksCount,
  renderNodes,
  revealedIds,
  rawLayoutData,
  effectiveLayoutData,
  nodeScales,
  selectedId,
  handleSelect,
  settings,
  timelineMode,
  diffBaseRef,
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
}: UseTreeCameraOptions): void {
  const { camera, size } = useThree();
  const controls = useThree(
    (state) => (state as { controls?: { target?: THREE.Vector3; update?: () => void } | null }).controls,
  );
  const { rotated, zoomed, moved, resetInteractions } = useInteractions();

  const userInteractedRef = useRef(false);
  const timelineFollowPausedRef = useRef(false);
  const timelineGraphCenterRef = useRef(new THREE.Vector3());
  const timelineTargetVelRef = useRef(new THREE.Vector3());
  const timelineAngleVelRef = useRef(0);
  const timelineElevVelRef = useRef(0);
  const timelineDistVelRef = useRef(0);

  const resetTimelineCameraVelocities = useCallback(() => {
    timelineTargetVelRef.current.set(0, 0, 0);
    timelineAngleVelRef.current = 0;
    timelineElevVelRef.current = 0;
    timelineDistVelRef.current = 0;
  }, []);

  const timelineResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimelineResumeTimer = useCallback(() => {
    if (timelineResumeTimerRef.current !== null) {
      clearTimeout(timelineResumeTimerRef.current);
      timelineResumeTimerRef.current = null;
    }
  }, []);

  const timelinePlayingRef = useRef(true);
  const scheduleTimelineResume = useCallback(() => {
    if (!timelineMode || !timelinePlayingRef.current) return;
    clearTimelineResumeTimer();
    timelineResumeTimerRef.current = setTimeout(() => {
      timelineResumeTimerRef.current = null;
      if (!timelinePlayingRef.current) return;
      timelineFollowPausedRef.current = false;
      userInteractedRef.current = false;
      resetTimelineCameraVelocities();
      resetInteractions();
    }, 3000);
  }, [timelineMode, clearTimelineResumeTimer, resetTimelineCameraVelocities, resetInteractions]);

  useEffect(() => clearTimelineResumeTimer, [clearTimelineResumeTimer]);

  const timelineGraphPosSizeRef = useRef(-1);
  const timelineTargetIdsRef = useRef<string[]>([]);
  const timelineHasClusteredRef = useRef(false);
  const isFittingRef = useRef(false);
  const isSlowFittingRef = useRef(false);
  const isPanelResizingRef = useRef(false);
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
  const flyTargetNodeIdRef = useRef<string | null>(null);
  const flyTargetNodeIdsRef = useRef<string[]>([]);
  const flightStartAngleRef = useRef(0);
  const flightStartElevRef = useRef(0.25);
  const flightEndElevRef = useRef(0.28);
  const flightStartDistRef = useRef(25);
  const settledOnNewNodeRef = useRef(false);

  useEffect(() => {
    if (!controls || !('target' in controls) || !camera) return;
    if (prevSelectedIdRef.current === selectedId) return;
    const prev = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;
    flyTargetNodeIdRef.current = null;
    flyTargetNodeIdsRef.current = [];
    settledOnNewNodeRef.current = false;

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
      focusPhaseRef.current = 'idle';
      userInteractedRef.current = true;
      isFittingRef.current = false;
    }
  }, [selectedId, controls, camera]);

  if (rotated || zoomed || moved) {
    if (isFittingRef.current) {
      isFittingRef.current = false;
      isSlowFittingRef.current = false;
    }
    if (focusPhaseRef.current === 'idle' || focusPhaseRef.current === 'tracking-node') {
      userInteractedRef.current = true;
      timelineFollowPausedRef.current = true;
      resetTimelineCameraVelocities();
    }
  }

  useEffect(() => {
    if (timelineMode && (rotated || zoomed || moved)) {
      scheduleTimelineResume();
    }
  }, [timelineMode, rotated, zoomed, moved, scheduleTimelineResume]);

  // Automatically fit camera view when switching between 2D and 3D mode
  useEffect(() => {
    flyTargetNodeIdRef.current = null;
    flyTargetNodeIdsRef.current = [];
    settledOnNewNodeRef.current = false;
    userInteractedRef.current = false;
    isFittingRef.current = true;
    resetInteractions();
  }, [settings.viewMode, resetInteractions]);

  // Handle Fit Camera and user camera interaction events
  useGroveEvent<{ preview?: boolean; slow?: boolean }>('grove:fitcamera', (detail) => {
    // Do not disrupt user's custom viewpoint on Settings preview mount/resize
    if (detail?.preview && userInteractedRef.current) {
      return;
    }
    if (selectedId !== null) {
      handleSelect(null);
    }
    if (timelineMode) {
      clearTimelineResumeTimer();
      timelineFollowPausedRef.current = true;
      resetTimelineCameraVelocities();
    }
    flyTargetNodeIdRef.current = null;
    flyTargetNodeIdsRef.current = [];
    settledOnNewNodeRef.current = false;
    userInteractedRef.current = false;
    isFittingRef.current = true;
    isSlowFittingRef.current = Boolean(detail?.slow);
    resetInteractions();
  });

  useGroveEvent<FlyToNodeDetail>('grove:flyntonode', (detail) => {
    if (!detail?.nodeId || !controls || !('target' in controls) || !camera) return;
    if (userInteractedRef.current) return;
    if (selectedId !== null) return;
    if (focusPhaseRef.current === 'flying-to-node' || focusPhaseRef.current === 'tracking-node') return;

    const ids = detail.nodeIds && detail.nodeIds.length > 0 ? detail.nodeIds : [detail.nodeId];
    const cluster = computeActionCluster(ids, positions);
    if (!cluster) return;

    const curTarget = controls.target as THREE.Vector3;
    flightStartTarget.current.copy(curTarget);
    flightStartCamPos.current.copy(camera.position);

    const startDx = camera.position.x - curTarget.x;
    const startDy = camera.position.y - curTarget.y;
    const startDz = camera.position.z - curTarget.z;
    const startHoriz = Math.hypot(startDx, startDz);

    flightStartDistRef.current = Math.max(1, Math.hypot(startDx, startDy, startDz));
    flightStartAngleRef.current = startHoriz > 0.01 ? Math.atan2(startDx, startDz) : 0;
    flightStartElevRef.current = Math.atan2(startDy, Math.max(0.01, startHoriz));
    flightEndElevRef.current = Math.max(0.18, Math.min(0.42, flightStartElevRef.current));

    flyTargetNodeIdRef.current = detail.nodeId;
    flyTargetNodeIdsRef.current = ids;
    settledOnNewNodeRef.current = false;
    focusProgressRef.current = 0;
    focusPhaseRef.current = 'flying-to-node';
    userInteractedRef.current = false;
    isFittingRef.current = false;
  });

  useGroveEvent<{ resizing: boolean }>('grove:panelresizing', (detail) => {
    isPanelResizingRef.current = Boolean(detail?.resizing);
  });

  useGroveEvent('grove:usercamerainteraction', () => {
    if (flyTargetNodeIdRef.current !== null) {
      flyTargetNodeIdRef.current = null;
      flyTargetNodeIdsRef.current = [];
      if (focusPhaseRef.current === 'flying-to-node') {
        focusPhaseRef.current = 'idle';
      }
    }
    settledOnNewNodeRef.current = false;
    userInteractedRef.current = true;
    timelineFollowPausedRef.current = true;
    resetTimelineCameraVelocities();
    scheduleTimelineResume();
    if (isFittingRef.current) {
      isFittingRef.current = false;
      isSlowFittingRef.current = false;
    }
    if (isPresentationActiveRef.current) {
      setIsPresentationActive(false);
      emit('grove:presentationtoggle', { active: false });
    }
  });

  useGroveEvent('grove:camerapan', () => {
    if (flyTargetNodeIdRef.current !== null) {
      flyTargetNodeIdRef.current = null;
      flyTargetNodeIdsRef.current = [];
      if (focusPhaseRef.current === 'flying-to-node') {
        focusPhaseRef.current = 'idle';
      }
    }
    settledOnNewNodeRef.current = false;
    userInteractedRef.current = true;
    timelineFollowPausedRef.current = true;
    resetTimelineCameraVelocities();
    scheduleTimelineResume();
    isFittingRef.current = false;
    isSlowFittingRef.current = false;
    if (isPresentationActiveRef.current) {
      setIsPresentationActive(false);
      emit('grove:presentationtoggle', { active: false });
    }
  });

  useGroveEvent<{ playing?: boolean }>('grove:timelineplay', (detail) => {
    timelinePlayingRef.current = Boolean(detail?.playing);
    resetTimelineCameraVelocities();
    if (detail?.playing) {
      clearTimelineResumeTimer();
      timelineFollowPausedRef.current = false;
      userInteractedRef.current = false;
      isSlowFittingRef.current = false;
      resetInteractions();
    } else {
      clearTimelineResumeTimer();
    }
  });

  useGroveEvent<DiffSubgraphFocusDetail>('grove:diffsubgraphfocus', (detail) => {
    if (!controls || !('target' in controls) || !camera) return;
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
  });

  // Broadcast graph metrics when node counts change
  useEffect(() => {
    emit('grove:graphmetrics', {
      nodesCount: visibleNodes.length,
      linksCount: visibleLinksCount,
      isPhysicsFrozen: isFrozen(),
      fitDistance: fitDistanceRef.current,
    });
  }, [visibleNodes.length, visibleLinksCount, isFrozen]);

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

    emit('grove:minimapnodes', { nodes: items });
  }, [visibleNodes, positions, scale, positionY, effectiveLayoutData]);

  // Broadcast minimap nodes on visible nodes change
  useEffect(() => {
    broadcastMinimapNodes();
  }, [broadcastMinimapNodes]);

  const lastBroadcastCamPos = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const lastBroadcastTarget = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const minimapFrameRef = useRef(0);
  const framingCacheRef = useRef<{
    activeNodes: ForceNodeData[];
    s: number;
    py: number;
    fov: number;
    visWidth: number;
    height: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    centerWorldX: number;
    centerWorldY: number;
    centerWorldZ: number;
    maxDistNeeded: number;
  } | null>(null);

  // Auto-framing: smoothly recede camera backwards as nodes sprout and layout expands,
  // ensuring no 3D node gets clipped out of the viewport. Halts if the user
  // manually rotates, zooms, or pans with controls. Also halts when a node is
  // selected and the user has recently interacted, to preserve the framed view.
  useFrame((_, delta) => {
    const currentFrozen = isFrozen();
    if (currentFrozen !== wasFrozenRef.current) {
      wasFrozenRef.current = currentFrozen;
      emit('grove:graphmetrics', {
        nodesCount: visibleNodes.length,
        linksCount: visibleLinksCount,
        isPhysicsFrozen: currentFrozen,
        fitDistance: fitDistanceRef.current,
      });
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
        emit('grove:cameraupdate', {
          camX: camera.position.x,
          camY: camera.position.y,
          camZ: camera.position.z,
          targetX: target.x,
          targetY: target.y,
          targetZ: target.z,
          fov: isPersp ? (camera as THREE.PerspectiveCamera).fov : 45,
          aspect: isPersp ? (camera as THREE.PerspectiveCamera).aspect : 1.6,
        });
      }
    }

    // Yield camera framing and controls completely to PresentationMode when active
    if (isPresentationActiveRef.current) {
      return;
    }

    // A panel layout change always re-centres the grove on X and Y, even if
    // the user had manually panned/rotated before, so it must bypass the
    // "user interacted" auto-framing halt below.
    const recenteringForPanel = panelRecenterRef.current && selectedId === null && focusPhaseRef.current === 'idle';

    // Halt auto-framing if user has interacted, unless we're tracking a selected node
    if (
      userInteractedRef.current &&
      !isFittingRef.current &&
      focusPhaseRef.current === 'idle' &&
      !isPanelResizingRef.current &&
      !recenteringForPanel
    ) {
      // If no selected node, return early to halt auto-framing
      if (selectedId === null) return;
      // If a node is selected and user interacted, preserve the current framed view
      // instead of auto-framing away. Jump to tracking mode to keep the selected
      // node centered, and skip the auto-framing logic below.
      if (selectedId !== null) {
        if (!controls || !('target' in controls) || !controls.target) return;
        focusPhaseRef.current = 'tracking-node' as const;
        focusProgressRef.current = 0;
        flightStartTarget.current.copy(controls.target);
        flightStartCamPos.current.copy(camera.position);
        scratchDir.subVectors(camera.position, controls.target).normalize();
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
    const frozenNow = isFrozen();
    const fov = perspCam?.fov ?? 0;
    const visWidth = size.width > 0 ? Math.max(320, size.width - settingsWidthRef.current) : 1200;
    const cachedFraming = framingCacheRef.current;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let centerWorldX = 0;
    let centerWorldY = 0;
    let centerWorldZ = 0;
    let maxDistNeeded = 25;

    if (
      frozenNow &&
      cachedFraming &&
      cachedFraming.activeNodes === activeNodes &&
      cachedFraming.s === s &&
      cachedFraming.py === py &&
      cachedFraming.fov === fov &&
      cachedFraming.visWidth === visWidth &&
      cachedFraming.height === size.height
    ) {
      ({ minX, maxX, minY, maxY, centerWorldX, centerWorldY, centerWorldZ, maxDistNeeded } = cachedFraming);
    } else {
      const computed = computeFramingBounds(
        activeNodes,
        positions,
        s,
        py,
        perspCam ? perspCam.fov : null,
        visWidth,
        size.height,
      );
      if (!computed) return;
      ({ minX, maxX, minY, maxY, centerWorldX, centerWorldY, centerWorldZ, maxDistNeeded } = computed);

      if (frozenNow) {
        framingCacheRef.current = {
          activeNodes,
          s,
          py,
          fov,
          visWidth,
          height: size.height,
          minX,
          maxX,
          minY,
          maxY,
          centerWorldX,
          centerWorldY,
          centerWorldZ,
          maxDistNeeded,
        };
      } else {
        framingCacheRef.current = null;
      }
    }

    const target = controls.target as THREE.Vector3;

    if (isPanelResizingRef.current && selectedId === null && focusPhaseRef.current === 'idle') {
      const horizontalShift = centerWorldX - target.x;
      const verticalShift = centerWorldY - target.y;
      if (Math.abs(horizontalShift) > 0.001 || Math.abs(verticalShift) > 0.001) {
        target.x = centerWorldX;
        target.y = centerWorldY;
        camera.position.x += horizontalShift;
        camera.position.y += verticalShift;
        if (typeof controls.update === 'function') {
          setProgrammaticCamera(true);
          try {
            controls.update();
          } finally {
            setProgrammaticCamera(false);
          }
        }
      }
    }

    const desiredZoom = orthoCam
      ? computeOrthoDesiredZoom({ minX, maxX, minY, maxY }, orthoCam, size.width, size.height, settingsWidthRef.current)
      : 20;

    // Add 30% safety margin for comfortable framing and UI breathing room in 3D,
    // or map virtual distance for StatusBar in 2D
    let desiredDistance = orthoCam
      ? VIRTUAL_ORTHO_CONSTANT / desiredZoom
      : Math.min(1200, Math.max(25, maxDistNeeded * 1.3));

    // Auto Fit to Screen: skip auto-framing if disabled
    if (!settings.autoFitToScreen) {
      isFittingRef.current = false;
      return;
    }

    // Auto Fit to Screen max zoom: clamp desiredDistance so camera does not zoom beyond the configured limit
    const maxZoomDistance = 1200 / (settings.autoFitMaxZoom / 100);
    desiredDistance = Math.min(desiredDistance, maxZoomDistance);

    // 1. Cinematic flight directly to selected node or newly added node (orbital, unselected)
    const activeFlightNodeId = selectedId ?? flyTargetNodeIdRef.current;
    if (focusPhaseRef.current === 'flying-to-node' && activeFlightNodeId) {
      const isSelectedFlight = selectedId !== null;
      if (userInteractedRef.current) {
        if (isSelectedFlight) {
          focusPhaseRef.current = 'tracking-node';
        } else {
          flyTargetNodeIdRef.current = null;
          flyTargetNodeIdsRef.current = [];
          focusPhaseRef.current = 'idle';
          return;
        }
      }

      focusProgressRef.current = Math.min(1, focusProgressRef.current + delta / FOCUS_FLIGHT_DURATION);
      const t = focusProgressRef.current;
      const ease = easeInOutQuint(t);

      if (isSelectedFlight) {
        const pos = positions.get(selectedId);
        if (pos) {
          const wx = pos.x * s;
          const wy = py + pos.y * s;
          const wz = (pos.z ?? 0) * s;

          flightEndTarget.current.set(wx, wy, wz);

          if (orthoCam) {
            scratchDir.subVectors(flightStartCamPos.current, flightStartTarget.current);
            if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 80);
            flightEndCamPos.current.copy(flightEndTarget.current).add(scratchDir);
          } else {
            const nodeScale = nodeScales.get(selectedId) ?? rawLayoutData[selectedId]?.scale ?? 1;
            const focalDist = calculateFocusDistance(nodeScale);
            flightEndCamPos.current
              .copy(flightEndTarget.current)
              .addScaledVector(flightDesiredCamDir.current, focalDist);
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

          const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
          broadcastCameraDistance(curDist);

          if (t >= 1) {
            focusPhaseRef.current = 'tracking-node';
          }
        }
        return;
      }

      const targetIds = flyTargetNodeIdsRef.current.length > 0 ? flyTargetNodeIdsRef.current : [activeFlightNodeId];
      const cluster = computeActionCluster(targetIds, positions);
      if (!cluster) {
        flyTargetNodeIdRef.current = null;
        flyTargetNodeIdsRef.current = [];
        focusPhaseRef.current = 'idle';
        return;
      }

      const graphCenter = computeGraphCenter(positions);
      const clusterWorldX = cluster.center.x * s;
      const clusterWorldY = py + cluster.center.y * s;
      const clusterWorldZ = (cluster.center.z ?? 0) * s;
      const graphWorldX = graphCenter.x * s;
      const graphWorldZ = (graphCenter.z ?? 0) * s;

      flightEndTarget.current.set(clusterWorldX, clusterWorldY, clusterWorldZ);

      let outX = clusterWorldX - graphWorldX;
      let outZ = clusterWorldZ - graphWorldZ;
      if (Math.hypot(outX, outZ) < 0.05) {
        outX = flightStartCamPos.current.x - flightStartTarget.current.x;
        outZ = flightStartCamPos.current.z - flightStartTarget.current.z;
        if (Math.hypot(outX, outZ) < 0.05) {
          outX = 0;
          outZ = 1;
        }
      }

      const desiredAngle = Math.atan2(outX, outZ);
      let angleDelta = desiredAngle - flightStartAngleRef.current;
      while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
      while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
      const endAngle = flightStartAngleRef.current + angleDelta;

      const singleNodeScale = nodeScales.get(activeFlightNodeId) ?? rawLayoutData[activeFlightNodeId]?.scale ?? 1;
      const endDist =
        targetIds.length <= 1
          ? calculateFocusDistance(singleNodeScale)
          : Math.max(14, Math.min(44, cluster.radius * s * 2.1 + 16));

      target.lerpVectors(flightStartTarget.current, flightEndTarget.current, ease);

      if (orthoCam) {
        scratchDir.subVectors(flightStartCamPos.current, flightStartTarget.current);
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 80);
        camera.position.copy(target).add(scratchDir);
      } else {
        const curAngle = THREE.MathUtils.lerp(flightStartAngleRef.current, endAngle, ease);
        const curElev = THREE.MathUtils.lerp(flightStartElevRef.current, flightEndElevRef.current, ease);
        const curDist = THREE.MathUtils.lerp(flightStartDistRef.current, endDist, ease);
        const hDist = curDist * Math.cos(curElev);
        camera.position.set(
          target.x + Math.sin(curAngle) * hDist,
          target.y + curDist * Math.sin(curElev),
          target.z + Math.cos(curAngle) * hDist,
        );
        camera.lookAt(target);
      }

      if (typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }

      const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
      broadcastCameraDistance(curDist);

      if (t >= 1) {
        flyTargetNodeIdRef.current = null;
        flyTargetNodeIdsRef.current = [];
        focusPhaseRef.current = 'idle';
        settledOnNewNodeRef.current = true;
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
      const ease = easeInOutQuint(t);

      flightEndTarget.current.set(centerWorldX, centerWorldY, centerWorldZ);
      if (orthoCam) {
        scratchDir.subVectors(flightStartCamPos.current, flightStartTarget.current);
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 80);
        flightEndCamPos.current.copy(flightEndTarget.current).add(scratchDir);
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

      const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
      broadcastCameraDistance(curDist);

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
      const ease = easeInOutQuint(t);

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

      const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
      broadcastCameraDistance(curDist);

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

        // World-space displacement of the node since last frame
        const shiftX = wx - target.x;
        const shiftY = wy - target.y;
        const shiftZ = wz - target.z;

        if (Math.abs(shiftX) > 1e-4 || Math.abs(shiftY) > 1e-4 || Math.abs(shiftZ) > 1e-4) {
          // Immediately update orbit controls target so the node stays dead center
          target.x = wx;
          target.y = wy;
          target.z = wz;

          // Shift camera position in exact lockstep so viewing angle and perspective are preserved
          camera.position.x += shiftX;
          camera.position.y += shiftY;
          camera.position.z += shiftZ;

          if (typeof controls.update === 'function') {
            setProgrammaticCamera(true);
            try {
              controls.update();
            } finally {
              setProgrammaticCamera(false);
            }
          }

          const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
          broadcastCameraDistance(curDist);
        }
      }
      return;
    }

    // Always keep graphmetrics fitDistance updated for the StatusBar HUD
    if (Math.abs(desiredDistance - fitDistanceRef.current) > 1.5) {
      fitDistanceRef.current = desiredDistance;
      emit('grove:graphmetrics', {
        nodesCount: visibleNodes.length,
        linksCount: visibleLinksCount,
        isPhysicsFrozen: currentFrozen,
        fitDistance: desiredDistance,
      });
    }

    // Timeline camera director: rotate & zoom smoothly toward the active commit cluster
    // (keep full-project framing on the initial commit 'EMPTY_ROOT'; unlock cluster zoom after)
    if (
      timelineMode &&
      diffBaseRef !== 'EMPTY_ROOT' &&
      settings.timelineCameraFollow &&
      settings.showTimelineAvatar &&
      !timelineFollowPausedRef.current &&
      !userInteractedRef.current &&
      selectedId === null &&
      !isFittingRef.current &&
      focusPhaseRef.current === 'idle' &&
      !recenteringForPanel
    ) {
      if (positions.size > 0 && positions.size !== timelineGraphPosSizeRef.current) {
        timelineGraphPosSizeRef.current = positions.size;
        timelineGraphCenterRef.current.copy(computeGraphCenter(positions));
      }

      const targetIds = timelineTargetIdsRef.current;
      targetIds.length = 0;
      for (let i = 0; i < computedTargetActions.length; i++) {
        targetIds.push(computedTargetActions[i]!.id);
      }
      if (targetIds.length === 0 && targetNodeIds) {
        for (let i = 0; i < targetNodeIds.length; i++) {
          targetIds.push(targetNodeIds[i]!);
        }
      }

      const cluster = computeActionCluster(targetIds, positions);
      if (cluster) {
        timelineHasClusteredRef.current = true;

        const clusterWorldX = cluster.center.x * s;
        const clusterWorldY = py + cluster.center.y * s;
        const clusterWorldZ = (cluster.center.z ?? 0) * s;
        const graphWorldX = timelineGraphCenterRef.current.x * s;
        const graphWorldZ = (timelineGraphCenterRef.current.z ?? 0) * s;
        const clusterWorldRadius = cluster.radius * s;

        let outX = clusterWorldX - graphWorldX;
        let outZ = clusterWorldZ - graphWorldZ;
        if (Math.hypot(outX, outZ) < 0.05) {
          outX = camera.position.x - target.x;
          outZ = camera.position.z - target.z;
          if (Math.hypot(outX, outZ) < 0.05) {
            outX = 0;
            outZ = 1;
          }
        }

        const desiredAngle = Math.atan2(outX, outZ);
        const desiredClusterDist = Math.max(24, Math.min(46, clusterWorldRadius * 2.1 + 22));
        const ELEVATION_SLOPE = 0.36;

        scratchDir.set(clusterWorldX, clusterWorldY, clusterWorldZ);

        if (prefersReducedMotion()) {
          target.copy(scratchDir);
          const posDist = orthoCam ? Math.max(1, camera.position.distanceTo(target)) : desiredClusterDist;
          const horizFactor = Math.sqrt(1 - ELEVATION_SLOPE * ELEVATION_SLOPE);
          const hDist = posDist * horizFactor;
          camera.position.set(
            target.x + Math.sin(desiredAngle) * hDist,
            target.y + posDist * ELEVATION_SLOPE,
            target.z + Math.cos(desiredAngle) * hDist,
          );
          camera.lookAt(target);

          if (orthoCam) {
            orthoCam.zoom = Math.max(2, VIRTUAL_ORTHO_CONSTANT / desiredClusterDist);
            orthoCam.updateProjectionMatrix();
          }

          if (typeof controls.update === 'function') {
            setProgrammaticCamera(true);
            try {
              controls.update();
            } finally {
              setProgrammaticCamera(false);
            }
          }

          broadcastCameraDistance(desiredClusterDist);
          return;
        }

        const dt = Math.min(delta, 0.05);
        const zeta = 1.0;

        const dx = camera.position.x - target.x;
        const dy = camera.position.y - target.y;
        const dz = camera.position.z - target.z;
        const curHoriz = Math.hypot(dx, dz);
        const curAngle = curHoriz > 0.01 ? Math.atan2(dx, dz) : desiredAngle;

        let angleDiff = desiredAngle - curAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        const desiredElevAngle = Math.asin(ELEVATION_SLOPE);
        const curElevAngle = Math.atan2(dy, Math.max(0.01, curHoriz));
        const curDist = orthoCam ? VIRTUAL_ORTHO_CONSTANT / orthoCam.zoom : camera.position.distanceTo(target);
        const distDiff = desiredClusterDist - curDist;

        const targetErrSq =
          (scratchDir.x - target.x) * (scratchDir.x - target.x) +
          (scratchDir.y - target.y) * (scratchDir.y - target.y) +
          (scratchDir.z - target.z) * (scratchDir.z - target.z);

        // Deadband: once converged, stop mutating camera/OrbitControls so damping never
        // introduces perpetual micro-oscillations after the last commit finishes.
        if (
          targetErrSq < 0.002 &&
          Math.abs(angleDiff) < 0.004 &&
          Math.abs(desiredElevAngle - curElevAngle) < 0.004 &&
          Math.abs(distDiff) < 0.15
        ) {
          resetTimelineCameraVelocities();
          return;
        }

        // Critically damped 2nd-order spring on target for smooth ease-in/out without overshoot pulse
        const omegaT = 2.4;
        const targetVel = timelineTargetVelRef.current;
        const dampT = 2 * zeta * omegaT;
        const stiffT = omegaT * omegaT;
        targetVel.x += ((scratchDir.x - target.x) * stiffT - targetVel.x * dampT) * dt;
        targetVel.y += ((scratchDir.y - target.y) * stiffT - targetVel.y * dampT) * dt;
        targetVel.z += ((scratchDir.z - target.z) * stiffT - targetVel.z * dampT) * dt;
        target.x += targetVel.x * dt;
        target.y += targetVel.y * dt;
        target.z += targetVel.z * dt;

        const omegaA = 1.8;
        const accelA = angleDiff * (omegaA * omegaA) - timelineAngleVelRef.current * (2 * zeta * omegaA);
        timelineAngleVelRef.current = THREE.MathUtils.clamp(timelineAngleVelRef.current + accelA * dt, -2.0, 2.0);
        const nextAngle = curAngle + timelineAngleVelRef.current * dt;

        const omegaE = 2.0;
        const accelE =
          (desiredElevAngle - curElevAngle) * (omegaE * omegaE) - timelineElevVelRef.current * (2 * zeta * omegaE);
        timelineElevVelRef.current += accelE * dt;
        const nextElevAngle = THREE.MathUtils.clamp(curElevAngle + timelineElevVelRef.current * dt, -0.35, 1.25);

        // Gently ignore tiny zoom jitter (< 2.5 units) so small nearby commits don't pump zoom
        const effectiveDistDiff = Math.abs(distDiff) > 2.5 ? distDiff : 0;
        const omegaD = 1.8;
        const accelD = effectiveDistDiff * (omegaD * omegaD) - timelineDistVelRef.current * (2 * zeta * omegaD);
        timelineDistVelRef.current += accelD * dt;
        if (effectiveDistDiff === 0 && Math.abs(timelineDistVelRef.current) < 0.05) {
          timelineDistVelRef.current = 0;
        }
        const nextDist = Math.max(6, curDist + timelineDistVelRef.current * dt);

        const posDist = orthoCam ? Math.max(1, camera.position.distanceTo(target)) : nextDist;
        const hDist = posDist * Math.cos(nextElevAngle);
        camera.position.set(
          target.x + Math.sin(nextAngle) * hDist,
          target.y + posDist * Math.sin(nextElevAngle),
          target.z + Math.cos(nextAngle) * hDist,
        );
        camera.lookAt(target);

        if (orthoCam) {
          orthoCam.zoom = Math.max(2, VIRTUAL_ORTHO_CONSTANT / nextDist);
          orthoCam.updateProjectionMatrix();
        }

        if (typeof controls.update === 'function') {
          setProgrammaticCamera(true);
          try {
            controls.update();
          } finally {
            setProgrammaticCamera(false);
          }
        }

        broadcastCameraDistance(nextDist);
        return;
      }

      // Hold steady on empty/merge commits once timeline framing has engaged
      if (timelineHasClusteredRef.current) {
        return;
      }
    }

    // While a node is selected, or if user manually navigated (and is not explicitly fitting),
    // preserve the user's camera viewpoint and zoom distance without auto-framing away.
    // Panel-driven re-centring is the exception: a resize must realign the grove
    // even after the user panned or rotated.
    if (
      selectedId !== null ||
      ((userInteractedRef.current || settledOnNewNodeRef.current) && !isFittingRef.current && !recenteringForPanel)
    )
      return;

    // Pan camera: move target and camera eye position together to prevent camera tilt/rotation.
    // Panel-driven re-centring realigns both X and Y while preserving current depth/zoom.
    const fitSpeedMul = isFittingRef.current && isSlowFittingRef.current ? 0.5 : 1;
    const lerpSpeed = Math.min(1, delta * 2.5 * fitSpeedMul);
    const preserveDepthForPanel = (panelRecenterRef.current || isPanelResizingRef.current) && !isFittingRef.current;
    const nextTargetX = THREE.MathUtils.lerp(target.x, centerWorldX, lerpSpeed);
    const nextTargetY = THREE.MathUtils.lerp(target.y, centerWorldY, lerpSpeed);
    const nextTargetZ = preserveDepthForPanel ? target.z : THREE.MathUtils.lerp(target.z, centerWorldZ, lerpSpeed);

    const deltaX = nextTargetX - target.x;
    const deltaY = nextTargetY - target.y;
    const deltaZ = nextTargetZ - target.z;

    target.x = nextTargetX;
    target.y = nextTargetY;
    target.z = nextTargetZ;

    camera.position.x += deltaX;
    camera.position.y += deltaY;
    camera.position.z += deltaZ;

    if (
      panelRecenterRef.current &&
      !isPanelResizingRef.current &&
      Math.abs(centerWorldX - nextTargetX) < 0.05 &&
      Math.abs(centerWorldY - nextTargetY) < 0.05
    ) {
      panelRecenterRef.current = false;
      if (!isFittingRef.current) {
        userInteractedRef.current = true;
      }
    }

    if (!preserveDepthForPanel) {
      if (orthoCam) {
        const currentZoom = orthoCam.zoom;
        const newZoom =
          isFittingRef.current || desiredZoom < currentZoom - 0.1
            ? THREE.MathUtils.lerp(currentZoom, desiredZoom, Math.min(1, delta * 3.5 * fitSpeedMul))
            : currentZoom;

        if (Math.abs(newZoom - currentZoom) > 0.02) {
          orthoCam.zoom = newZoom;
          orthoCam.updateProjectionMatrix();
          const curDist = VIRTUAL_ORTHO_CONSTANT / newZoom;
          broadcastCameraDistance(curDist);
        }

        if (
          isFittingRef.current &&
          Math.abs(desiredZoom - currentZoom) < 0.1 &&
          Math.abs(target.x - centerWorldX) < 0.1 &&
          Math.abs(target.y - centerWorldY) < 0.1
        ) {
          isFittingRef.current = false;
          isSlowFittingRef.current = false;
        }
      } else {
        const currentDistance = camera.position.distanceTo(target);

        // Smoothly dolly distance towards desiredDistance
        const newDistance =
          isFittingRef.current || desiredDistance > currentDistance + 0.05
            ? THREE.MathUtils.lerp(currentDistance, desiredDistance, Math.min(1, delta * 3.0 * fitSpeedMul))
            : currentDistance;

        if (isFittingRef.current && Math.abs(desiredDistance - currentDistance) < 0.2) {
          isFittingRef.current = false;
          isSlowFittingRef.current = false;
        }

        if (Math.abs(newDistance - currentDistance) > 0.05) {
          broadcastCameraDistance(newDistance);
        }

        scratchDir.subVectors(camera.position, target).normalize();
        if (scratchDir.lengthSq() === 0) scratchDir.set(0, 0, 1);
        camera.position.copy(target).addScaledVector(scratchDir, newDistance);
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
  });
}
