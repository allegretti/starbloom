import * as THREE from 'three';
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useInteractions } from '@/context/InteractionContext';
import type { StarBloomSettings } from '@/context/SettingsContext';
import type { TechConfig } from '@/config/techIcons';
import type { DiffLayer, DiffSubgraphFocusDetail } from '@/components/dom/DiffSelector';
import { emit, useStarBloomEvent, type FlyToNodeDetail } from '@/lib/starbloomEvents';
import { FOOTER_BAR_HEIGHT, HEADER_BAR_HEIGHT, readFooterBarHeight, readTimelineBarHeight } from '@/lib/panelLayout';
import { VIRTUAL_ORTHO_CONSTANT } from './Scene';
import { DEFAULT_CAMERA_ELEVATION_RAD } from './Camera';
import { setLatestProjectFraming } from './physicsControl';
import { calculateFocusDistance, computeOrthoDesiredZoom, computeProjectedVerticalCenterY } from './cameraMath';
import type { ForceNodeData } from './NodeAtom';
import type { TargetAction } from './UserParticles';
import {
  clearFlightTarget,
  createCameraFlightState,
  createTimelineSpringState,
  emitCameraUpdate,
  emitMinimapNodesSnapshot,
  resetTimelineVelocities,
  type CameraControlsLike,
  type FramingBoundsCache,
} from './camera/cameraTypes';
import {
  initDiffSubgraphFlight,
  initOrbitalClusterFlight,
  initSelectedNodeFlight,
  initTrackingNodeFromView,
  stepFlightOrTracking,
} from './camera/stepFlights';
import { stepTimelineDirector } from './camera/stepTimelineDirector';
import {
  resolveFramingBounds,
  snapPanelResizeOffset,
  stepAutoFramingAndPanelRecenter,
  type FrontierSmoothedXZ,
} from './camera/stepAutoFraming';

export { calculateFocusDistance };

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
  settings: StarBloomSettings;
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
  activeLaserNodeIdsRef?: MutableRefObject<Set<string>>;
  settingsWidthRef: MutableRefObject<number>;
  panelRecenterRef: MutableRefObject<boolean>;
  isPresentationActiveRef: MutableRefObject<boolean>;
  setIsPresentationActive: (active: boolean) => void;
  creationFrontierIdsRef?: MutableRefObject<string[]>;
  creationFrontierVersionRef?: MutableRefObject<number>;
  isAssembling?: boolean;
  isSettling?: boolean;
  settledVersion?: number;
  layoutResetKey?: number;
}

const FLY_TO_NODE_COOLDOWN_S = 2.5;
const FRONTIER_ORBIT_TAIL_S = 5.0;

/**
 * Orchestrates 3D/2D camera framing, cinematic flights, timeline director,
 * panel-resize recentering, Fit Screen, and minimap/metrics broadcasts.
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
  activeLaserNodeIdsRef,
  settingsWidthRef,
  panelRecenterRef,
  isPresentationActiveRef,
  setIsPresentationActive,
  creationFrontierIdsRef,
  creationFrontierVersionRef,
  isAssembling = false,
  isSettling = false,
  settledVersion = 0,
  layoutResetKey = 0,
}: UseTreeCameraOptions): void {
  const { camera, size } = useThree();
  const controls = useThree((state) => (state as { controls?: CameraControlsLike | null }).controls);
  const { rotated, zoomed, moved, resetInteractions } = useInteractions();

  const userInteractedRef = useRef(false);
  const timelineSpringRef = useRef(createTimelineSpringState());
  const timelineResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flightRef = useRef(createCameraFlightState());
  const prevSelectedIdRef = useRef<string | null>(null);

  const isFittingRef = useRef(false);
  const isExplicitFitRef = useRef(false);
  const isSlowFittingRef = useRef(false);
  const isPanelResizingRef = useRef(false);
  const fitDistanceRef = useRef(25);
  const wasFrozenRef = useRef<boolean | null>(null);
  const simTimeRef = useRef(0);
  const lastUserInteractionSimTimeRef = useRef(-Infinity);
  const frontierOrbitUntilSimTimeRef = useRef(0);
  const lastSeenFrontierVersionRef = useRef(0);
  const smoothedFrontierXZRef = useRef<FrontierSmoothedXZ>({
    x: 0,
    z: 0,
    initialized: false,
    angularVelocity: 0,
  });

  const lastBroadcastCamPos = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const lastBroadcastTarget = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  const minimapFrameRef = useRef(0);
  const framingCacheRef = useRef<FramingBoundsCache | null>(null);
  const footerHeightRef = useRef<number>(FOOTER_BAR_HEIGHT);
  const timelineHeightRef = useRef<number>(0);

  useEffect(() => {
    footerHeightRef.current = readFooterBarHeight();
    timelineHeightRef.current = readTimelineBarHeight();

    const onChromeResize = (e: Event) => {
      const detail = (e as CustomEvent<{ footerHeight?: number }>).detail;
      if (detail && typeof detail.footerHeight === 'number' && Number.isFinite(detail.footerHeight)) {
        footerHeightRef.current = Math.max(0, detail.footerHeight);
      } else {
        footerHeightRef.current = readFooterBarHeight();
      }
    };
    const onTimelineLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ height?: number }>).detail;
      if (detail && typeof detail.height === 'number' && Number.isFinite(detail.height)) {
        timelineHeightRef.current = Math.max(0, detail.height);
      } else {
        timelineHeightRef.current = readTimelineBarHeight();
      }
    };

    window.addEventListener('starbloom:chromeresize', onChromeResize);
    window.addEventListener('starbloom:timelinelayout', onTimelineLayout);
    return () => {
      window.removeEventListener('starbloom:chromeresize', onChromeResize);
      window.removeEventListener('starbloom:timelinelayout', onTimelineLayout);
    };
  }, []);

  const clearTimelineResumeTimer = useCallback(() => {
    if (timelineResumeTimerRef.current !== null) {
      clearTimeout(timelineResumeTimerRef.current);
      timelineResumeTimerRef.current = null;
    }
  }, []);

  const scheduleTimelineResume = useCallback(() => {
    const spring = timelineSpringRef.current;
    if (!timelineMode || !spring.playing) return;
    clearTimelineResumeTimer();
    timelineResumeTimerRef.current = setTimeout(() => {
      timelineResumeTimerRef.current = null;
      if (!spring.playing) return;
      spring.followPaused = false;
      userInteractedRef.current = false;
      resetTimelineVelocities(spring);
      resetInteractions();
    }, 3000);
  }, [timelineMode, clearTimelineResumeTimer, resetInteractions]);

  useEffect(() => clearTimelineResumeTimer, [clearTimelineResumeTimer]);

  useEffect(() => {
    if (!controls?.target || !camera) return;
    if (prevSelectedIdRef.current === selectedId) return;
    const prev = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;

    const flight = flightRef.current;
    clearFlightTarget(flight);
    flight.settledOnNewNode = false;

    if (selectedId) {
      initSelectedNodeFlight(flight, controls, camera);
      userInteractedRef.current = false;
      isFittingRef.current = false;
    } else if (prev !== null) {
      flight.phase = 'idle';
      userInteractedRef.current = true;
      isFittingRef.current = false;
    }
  }, [selectedId, controls, camera]);

  const prevInteractingRef = useRef(false);
  useEffect(() => {
    const interacting = Boolean(rotated || zoomed || moved);
    if (interacting && !prevInteractingRef.current) {
      if (isFittingRef.current) {
        isFittingRef.current = false;
        isSlowFittingRef.current = false;
      }
      const phase = flightRef.current.phase;
      if (phase === 'idle' || phase === 'tracking-node') {
        userInteractedRef.current = true;
        timelineSpringRef.current.followPaused = true;
        resetTimelineVelocities(timelineSpringRef.current);
      }
    }
    prevInteractingRef.current = interacting;

    if (timelineMode && interacting) {
      scheduleTimelineResume();
    }
  }, [timelineMode, rotated, zoomed, moved, scheduleTimelineResume]);

  const autoFitToScreenRef = useRef(settings.autoFitToScreen);
  autoFitToScreenRef.current = settings.autoFitToScreen;

  useEffect(() => {
    const flight = flightRef.current;
    clearFlightTarget(flight);
    flight.settledOnNewNode = false;
    userInteractedRef.current = false;
    isFittingRef.current = Boolean(autoFitToScreenRef.current);
    isExplicitFitRef.current = false;
    smoothedFrontierXZRef.current.initialized = false;
    smoothedFrontierXZRef.current.angularVelocity = 0;
    resetInteractions();
  }, [settings.viewMode, resetInteractions]);

  useStarBloomEvent<{ preview?: boolean; slow?: boolean }>('starbloom:fitcamera', (detail) => {
    if (detail?.preview && userInteractedRef.current) return;
    if (selectedId !== null) handleSelect(null);
    if (timelineMode) {
      clearTimelineResumeTimer();
      timelineSpringRef.current.followPaused = true;
      resetTimelineVelocities(timelineSpringRef.current);
    }
    const flight = flightRef.current;
    clearFlightTarget(flight);
    flight.settledOnNewNode = false;
    userInteractedRef.current = false;
    isFittingRef.current = true;
    isExplicitFitRef.current = true;
    isSlowFittingRef.current = Boolean(detail?.slow);
    smoothedFrontierXZRef.current.initialized = false;
    smoothedFrontierXZRef.current.angularVelocity = 0;
    resetInteractions();
  });

  useStarBloomEvent<FlyToNodeDetail>('starbloom:flyntonode', (detail) => {
    const flight = flightRef.current;
    if (!detail?.nodeId || !controls?.target || !camera) return;
    if (selectedId !== null) return;
    if (simTimeRef.current - lastUserInteractionSimTimeRef.current < FLY_TO_NODE_COOLDOWN_S) return;
    if (flight.phase === 'flying-to-node' || flight.phase === 'tracking-node') return;

    if (initOrbitalClusterFlight(flight, controls, camera, detail, positions)) {
      userInteractedRef.current = false;
      isFittingRef.current = false;
      isExplicitFitRef.current = false;
    }
  });

  useStarBloomEvent<{ resizing: boolean }>('starbloom:panelresizing', (detail) => {
    isPanelResizingRef.current = Boolean(detail?.resizing);
  });

  const handleManualControlInterruption = useCallback(
    (alwaysCancelFit: boolean) => {
      const flight = flightRef.current;
      if (flight.flyTargetNodeId !== null) {
        clearFlightTarget(flight);
      }
      flight.settledOnNewNode = false;
      userInteractedRef.current = true;
      lastUserInteractionSimTimeRef.current = simTimeRef.current;
      frontierOrbitUntilSimTimeRef.current = 0;
      smoothedFrontierXZRef.current.angularVelocity = 0;
      timelineSpringRef.current.followPaused = true;
      resetTimelineVelocities(timelineSpringRef.current);
      scheduleTimelineResume();
      if (alwaysCancelFit || isFittingRef.current) {
        isFittingRef.current = false;
        isExplicitFitRef.current = false;
        isSlowFittingRef.current = false;
      }
      if (isPresentationActiveRef.current) {
        setIsPresentationActive(false);
        emit('starbloom:presentationtoggle', { active: false });
      }
    },
    [scheduleTimelineResume, isPresentationActiveRef, setIsPresentationActive],
  );

  useStarBloomEvent('starbloom:usercamerainteraction', () => handleManualControlInterruption(false));
  useStarBloomEvent('starbloom:camerapan', () => handleManualControlInterruption(true));

  useStarBloomEvent<{ playing?: boolean }>('starbloom:timelineplay', (detail) => {
    const spring = timelineSpringRef.current;
    spring.playing = Boolean(detail?.playing);
    resetTimelineVelocities(spring);
    clearTimelineResumeTimer();
    if (detail?.playing) {
      spring.followPaused = false;
      userInteractedRef.current = false;
      isSlowFittingRef.current = false;
      resetInteractions();
    }
  });

  useStarBloomEvent<DiffSubgraphFocusDetail>('starbloom:diffsubgraphfocus', (detail) => {
    if (!controls?.target || !camera) return;
    const layer = detail?.layer ?? diffLayerRef.current;
    const layerIds =
      layer === 'added'
        ? addedIds
        : layer === 'modified'
          ? modifiedIds
          : layer === 'removed'
            ? removedIds
            : [...addedIds, ...removedIds, ...modifiedIds];

    const result = initDiffSubgraphFlight(flightRef.current, controls, camera, layerIds, positions, scale, positionY);
    if (!result) return;

    diffCenterTargetRef.current.set(result.centerX, result.centerY, result.centerZ);
    diffDesiredDistRef.current = result.desiredDist;
    userInteractedRef.current = false;
    isFittingRef.current = false;
  });

  useEffect(() => {
    emit('starbloom:graphmetrics', {
      nodesCount: visibleNodes.length,
      linksCount: visibleLinksCount,
      isPhysicsFrozen: isFrozen(),
      fitDistance: fitDistanceRef.current,
    });
  }, [visibleNodes.length, visibleLinksCount, isFrozen]);

  useEffect(() => {
    framingCacheRef.current = null;
    timelineSpringRef.current.graphPosSize = 0;
  }, [settledVersion, layoutResetKey]);

  const broadcastMinimapNodes = useCallback(() => {
    emitMinimapNodesSnapshot(visibleNodes, positions, scale, positionY, effectiveLayoutData);
  }, [visibleNodes, positions, scale, positionY, effectiveLayoutData]);

  useEffect(() => {
    broadcastMinimapNodes();
  }, [broadcastMinimapNodes]);

  useFrame((_, delta) => {
    simTimeRef.current += delta;
    if (creationFrontierVersionRef && creationFrontierVersionRef.current !== lastSeenFrontierVersionRef.current) {
      lastSeenFrontierVersionRef.current = creationFrontierVersionRef.current;
      frontierOrbitUntilSimTimeRef.current = simTimeRef.current + FRONTIER_ORBIT_TAIL_S;
    }

    const currentFrozen = isFrozen();
    if (currentFrozen !== wasFrozenRef.current) {
      wasFrozenRef.current = currentFrozen;
      emit('starbloom:graphmetrics', {
        nodesCount: visibleNodes.length,
        linksCount: visibleLinksCount,
        isPhysicsFrozen: currentFrozen,
        fitDistance: fitDistanceRef.current,
      });
      if (currentFrozen) broadcastMinimapNodes();
    }

    if (!currentFrozen) {
      minimapFrameRef.current = (minimapFrameRef.current + 1) % 24;
      if (minimapFrameRef.current === 0) broadcastMinimapNodes();
    }

    if (controls?.target && camera) {
      const target = controls.target;
      if (
        camera.position.distanceToSquared(lastBroadcastCamPos.current) > 0.04 ||
        target.distanceToSquared(lastBroadcastTarget.current) > 0.04
      ) {
        lastBroadcastCamPos.current.copy(camera.position);
        lastBroadcastTarget.current.copy(target);
        emitCameraUpdate(camera, target);
      }
    }

    if (isPresentationActiveRef.current || isSettling) return;

    const flight = flightRef.current;
    const recenteringForPanel = panelRecenterRef.current && selectedId === null && flight.phase === 'idle';

    if (
      userInteractedRef.current &&
      !isFittingRef.current &&
      flight.phase === 'idle' &&
      !isPanelResizingRef.current &&
      !recenteringForPanel
    ) {
      if (selectedId === null || !controls?.target) return;
      initTrackingNodeFromView(flight, controls, camera);
      return;
    }

    if (!camera || !controls?.target) return;

    const isOrtho =
      'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);
    const orthoCam = isOrtho ? (camera as THREE.OrthographicCamera) : null;
    const perspCam = !isOrtho && 'isPerspectiveCamera' in camera ? (camera as THREE.PerspectiveCamera) : null;
    if (!perspCam && !orthoCam) return;

    const activeNodes = revealedIds ? visibleNodes : renderNodes;
    if (activeNodes.length === 0) return;

    const s = scale ?? 0.5;
    const py = positionY ?? -4;
    const visWidth = size.width > 0 ? Math.max(320, size.width - settingsWidthRef.current) : 1200;
    const isVideoStage = typeof window !== 'undefined' && window.location.pathname === '/video';
    const verticalChrome = isVideoStage ? 0 : HEADER_BAR_HEIGHT + footerHeightRef.current + timelineHeightRef.current;
    const visHeight = size.height > 0 ? Math.max(200, size.height - verticalChrome) : 800;
    const bounds = resolveFramingBounds(
      framingCacheRef,
      currentFrozen,
      activeNodes,
      positions,
      s,
      py,
      perspCam,
      visWidth,
      visHeight,
    );
    if (!bounds) return;

    const { minX, maxX, minY, maxY, centerWorldX, centerWorldY, centerWorldZ, maxDistNeeded } = bounds;

    const desiredZoom = orthoCam
      ? computeOrthoDesiredZoom({ minX, maxX, minY, maxY }, orthoCam, size.width, visHeight, settingsWidthRef.current)
      : 20;

    let desiredDistance = orthoCam
      ? VIRTUAL_ORTHO_CONSTANT / desiredZoom
      : Math.min(1200, Math.max(25, maxDistNeeded * 1.3));

    const maxZoomDistance = 1200 / (settings.autoFitMaxZoom / 100);
    desiredDistance = Math.min(desiredDistance, maxZoomDistance);

    let framingCenterY = centerWorldY;
    if (perspCam) {
      const currentTarget = controls.target;
      const curDist = camera.position.distanceTo(currentTarget);
      let dirX = camera.position.x - currentTarget.x;
      let dirY = camera.position.y - currentTarget.y;
      let dirZ = camera.position.z - currentTarget.z;
      if (dirX * dirX + dirY * dirY + dirZ * dirZ < 0.0001) {
        dirX = 0;
        dirY = Math.sin(DEFAULT_CAMERA_ELEVATION_RAD);
        dirZ = Math.cos(DEFAULT_CAMERA_ELEVATION_RAD);
      }
      const effectiveDist =
        (isPanelResizingRef.current || panelRecenterRef.current) && !isFittingRef.current
          ? curDist
          : isFittingRef.current
            ? desiredDistance
            : Math.max(curDist, desiredDistance);
      framingCenterY = computeProjectedVerticalCenterY(
        activeNodes,
        positions,
        s,
        py,
        centerWorldX,
        centerWorldY,
        centerWorldZ,
        dirX,
        dirY,
        dirZ,
        effectiveDist,
      );
    }

    if (!timelineMode) {
      setLatestProjectFraming(centerWorldX, framingCenterY, centerWorldZ, desiredDistance);
    }

    if (isPanelResizingRef.current && selectedId === null && flight.phase === 'idle') {
      snapPanelResizeOffset(controls, camera, centerWorldX, framingCenterY);
      return;
    }

    if (
      stepFlightOrTracking({
        flight,
        camera,
        controls,
        orthoCam,
        delta,
        focusFlightDuration: settings.cinematicFlightDuration,
        userInteracted: userInteractedRef.current,
        selectedId,
        positions,
        nodeScales,
        rawLayoutData,
        s,
        py,
        centerWorldX,
        centerWorldY: framingCenterY,
        centerWorldZ,
        desiredDistance,
      })
    ) {
      return;
    }

    if (Math.abs(desiredDistance - fitDistanceRef.current) > 1.5) {
      fitDistanceRef.current = desiredDistance;
      emit('starbloom:graphmetrics', {
        nodesCount: visibleNodes.length,
        linksCount: visibleLinksCount,
        isPhysicsFrozen: currentFrozen,
        fitDistance: desiredDistance,
      });
    }

    const spring = timelineSpringRef.current;
    if (
      timelineMode &&
      diffBaseRef !== 'EMPTY_ROOT' &&
      settings.timelineCameraFollow &&
      settings.showTimelineAvatar &&
      !spring.followPaused &&
      !userInteractedRef.current &&
      selectedId === null &&
      !isFittingRef.current &&
      flight.phase === 'idle' &&
      !recenteringForPanel
    ) {
      const handled = stepTimelineDirector({
        spring,
        positions,
        computedTargetActions,
        targetNodeIds,
        activeLaserNodeIdsRef,
        camera,
        controls,
        orthoCam,
        s,
        py,
        delta,
      });
      if (handled) return;
    }

    if (
      selectedId !== null ||
      ((userInteractedRef.current || flight.settledOnNewNode || !settings.autoFitToScreen) &&
        !isFittingRef.current &&
        !recenteringForPanel)
    ) {
      return;
    }

    const canOrbitOrCoast =
      !timelineMode &&
      settings.cameraFollowNewNodes &&
      !userInteractedRef.current &&
      !isExplicitFitRef.current &&
      !recenteringForPanel;
    const shouldOrbitFrontier =
      canOrbitOrCoast && (isAssembling || simTimeRef.current < frontierOrbitUntilSimTimeRef.current);
    const shouldCoastFrontier =
      canOrbitOrCoast && !shouldOrbitFrontier && Math.abs(smoothedFrontierXZRef.current.angularVelocity) > 0.0008;

    stepAutoFramingAndPanelRecenter({
      controls,
      camera,
      orthoCam,
      delta,
      centerWorldX,
      centerWorldY: framingCenterY,
      centerWorldZ,
      desiredZoom,
      desiredDistance,
      isFittingRef,
      isSlowFittingRef,
      panelRecenterRef,
      isPanelResizingRef,
      orbitFrontierIds: shouldOrbitFrontier ? creationFrontierIdsRef?.current : null,
      coastFrontierOrbit: shouldCoastFrontier,
      positions,
      scale: s,
      smoothedFrontierXZ: smoothedFrontierXZRef.current,
    });

    if (!isFittingRef.current) {
      isExplicitFitRef.current = false;
    }
  });
}
