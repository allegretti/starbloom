import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { setProgrammaticCamera, isProgrammaticCameraActive } from './physicsControl';
import { prefersReducedMotion } from '@/lib/motion';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { DEFAULT_LOCALE, translate, type MessageKey, type TranslationVars } from '@/i18n';

export interface TourWaypoint {
  id: string;
  label: string;
  kind: string;
  description: string;
  nodeId?: string;
  isOverview?: boolean;
}

export interface PresentationStateDetail {
  active: boolean;
  paused: boolean;
  currentWaypointIndex: number;
  totalWaypoints: number;
  currentWaypoint: TourWaypoint | null;
  phase: 'dwell' | 'transit';
  progress: number;
}

export interface PresentationNavDetail {
  action: 'next' | 'prev' | 'pause' | 'resume' | 'togglePause' | 'stop' | 'jump';
  index?: number;
}

export interface PresentationModeProps {
  /** Map of all node positions in force layout space. */
  positions: Map<string, THREE.Vector3>;
  /** Map of node ID to TechConfig. */
  data: Record<string, TechConfig>;
  /** Scale factor applied to the grove (default 0.5). */
  scale?: number;
  /** Y-position offset applied to the grove (default -4). */
  positionY?: number;
  /** Controlled active state (optional). */
  active?: boolean;
  /** Callback when active state changes. */
  onActiveChange?: (active: boolean) => void;
  /** Callback when a node is highlighted or selected by the tour. */
  onSelectNode?: (nodeId: string | null) => void;
}

// Module-level reusable scratch objects to avoid any allocation in useFrame
const scratchCamPos = new THREE.Vector3();
const scratchLookAt = new THREE.Vector3();
const scratchStartCam = new THREE.Vector3();
const scratchEndCam = new THREE.Vector3();
const scratchStartLookAt = new THREE.Vector3();
const scratchEndLookAt = new THREE.Vector3();
const scratchMid = new THREE.Vector3();
const scratchP1 = new THREE.Vector3();
const scratchP3 = new THREE.Vector3();
const scratchDir = new THREE.Vector3();
const scratchControlPoints = [
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
];
let scratchSpline = new THREE.CatmullRomCurve3(scratchControlPoints, false, 'centripetal', 0.5);

export function quinticEaseInOut(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

/**
 * Discovers tour waypoints based on the project's node data and active simulated positions.
 */
export type TourTranslator = (key: MessageKey, vars?: TranslationVars) => string;

const defaultTourTranslator: TourTranslator = (key, vars) => translate(DEFAULT_LOCALE, key, vars);

export function getTourWaypoints(
  data: Record<string, TechConfig>,
  positions: Map<string, THREE.Vector3>,
  t: TourTranslator = defaultTourTranslator,
): TourWaypoint[] {
  const waypoints: TourWaypoint[] = [];

  // 1. Overview Waypoint
  waypoints.push({
    id: 'overview',
    label: t('tour.overview.label'),
    kind: 'overview',
    description: t('tour.overview.desc'),
    isOverview: true,
  });

  // 2. Project Root
  if (data['root'] && positions.has('root')) {
    waypoints.push({
      id: 'root',
      label: data['root']?.label || t('tour.root.label'),
      kind: 'root',
      description: t('tour.root.desc'),
      nodeId: 'root',
    });
  }

  // 3. Dependencies
  if (data['deps'] && positions.has('deps')) {
    waypoints.push({
      id: 'deps',
      label: t('tour.deps.label'),
      kind: 'dep',
      description: t('tour.deps.desc'),
      nodeId: 'deps',
    });
  }

  // 4. Dev Dependencies
  if (data['devDeps'] && positions.has('devDeps')) {
    waypoints.push({
      id: 'devDeps',
      label: t('tour.devDeps.label'),
      kind: 'devDep',
      description: t('tour.devDeps.desc'),
      nodeId: 'devDeps',
    });
  }

  // 5. Configs
  if (data['configs'] && positions.has('configs')) {
    waypoints.push({
      id: 'configs',
      label: t('tour.configs.label'),
      kind: 'config',
      description: t('tour.configs.desc'),
      nodeId: 'configs',
    });
  }

  // 6. NPM Scripts
  if (data['npm-scripts'] && positions.has('npm-scripts')) {
    waypoints.push({
      id: 'npm-scripts',
      label: t('tour.scripts.label'),
      kind: 'group',
      description: t('tour.scripts.desc'),
      nodeId: 'npm-scripts',
    });
  }

  // 7. Prominent Directory Folders (e.g. src)
  const folderEntries = Object.entries(data).filter(
    ([id, cfg]) => cfg.kind === 'folder' && id !== 'root' && positions.has(id),
  );

  // Prioritize 'src' if present
  folderEntries.sort(([a], [b]) => {
    if (a === 'src') return -1;
    if (b === 'src') return 1;
    return a.localeCompare(b);
  });

  for (let i = 0; i < Math.min(2, folderEntries.length); i++) {
    const entry = folderEntries[i];
    if (entry) {
      const [id, cfg] = entry;
      waypoints.push({
        id,
        label: cfg.label || id,
        kind: 'folder',
        description: t('tour.folder.desc', { id }),
        nodeId: id,
      });
    }
  }

  return waypoints;
}

export function PresentationMode({
  positions,
  data,
  scale = 0.5,
  positionY = -4,
  active: controlledActive,
  onActiveChange,
  onSelectNode,
}: PresentationModeProps) {
  const { t } = useTranslation();
  const { camera } = useThree();
  const controls = useThree((state) => (state as { controls?: any }).controls);

  const [internalActive, setInternalActive] = useState(false);
  const isActive = controlledActive !== undefined ? controlledActive : internalActive;

  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const waypoints = useMemo(() => getTourWaypoints(data, positions, t), [data, positions, t]);

  const [waypointIndex, setWaypointIndex] = useState(0);
  const waypointIndexRef = useRef(0);
  waypointIndexRef.current = waypointIndex;

  const phaseRef = useRef<'dwell' | 'transit'>('dwell');
  const transitProgressRef = useRef(0);
  const dwellTimeRef = useRef(0);
  const orbitalAngleRef = useRef(0);

  // Transition & Dwell timings
  const TRANSIT_DURATION = prefersReducedMotion() ? 5.0 : 3.5;
  const DWELL_DURATION = prefersReducedMotion() ? 7.0 : 5.0;

  // Track position of the active cluster in world space for the glowing 3D beacon
  const [activeBeaconPos, setActiveBeaconPos] = useState<[number, number, number] | null>(null);

  const calculateWaypointWorldTarget = useCallback(
    (wp: TourWaypoint, outTarget: THREE.Vector3): { target: THREE.Vector3; radius: number } => {
      if (wp.isOverview || !wp.nodeId) {
        // Calculate bounding center of all positions
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;

        positions.forEach((pos) => {
          const wx = pos.x * scale;
          const wy = positionY + pos.y * scale;
          const wz = (pos.z ?? 0) * scale;
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wy < minY) minY = wy;
          if (wy > maxY) maxY = wy;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        });

        if (minX === Infinity) {
          outTarget.set(0, positionY, 0);
          return { target: outTarget, radius: 45 };
        }

        outTarget.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
        const spanX = maxX - minX;
        const spanY = maxY - minY;
        const radius = Math.max(38, Math.hypot(spanX, spanY) * 0.7);
        return { target: outTarget, radius };
      }

      const pos = positions.get(wp.nodeId);
      if (!pos) {
        outTarget.set(0, positionY, 0);
        return { target: outTarget, radius: 18 };
      }

      outTarget.set(pos.x * scale, positionY + pos.y * scale, (pos.z ?? 0) * scale);
      const nodeScale = data[wp.nodeId]?.scale ?? 1;
      let clusterRadius = Math.max(14, nodeScale * 14);
      if (wp.id === 'deps' || wp.id === 'devDeps') clusterRadius = 22;
      return { target: outTarget, radius: clusterRadius };
    },
    [positions, scale, positionY, data],
  );

  const initTransitToWaypoint = useCallback(
    (nextIndex: number) => {
      if (!camera || waypoints.length === 0) return;

      const targetWp = waypoints[nextIndex];
      if (!targetWp) return;

      setWaypointIndex(nextIndex);
      waypointIndexRef.current = nextIndex;

      // Start position is the camera's current actual position
      scratchStartCam.copy(camera.position);
      if (controls && 'target' in controls) {
        scratchStartLookAt.copy(controls.target as THREE.Vector3);
      } else {
        scratchStartLookAt.set(0, 0, 0);
      }

      // Destination target and orbital radius
      const { target: destTarget, radius: destRadius } = calculateWaypointWorldTarget(targetWp, scratchEndLookAt);

      // Determine arrival camera position: approaching at a pleasing elevation
      scratchDir.subVectors(scratchStartCam, destTarget);
      scratchDir.y = 0;
      if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0, 1);
      scratchDir.normalize();

      // Slightly offset azimuth by ~25 degrees for dynamic perspective
      const cosA = Math.cos(0.4);
      const sinA = Math.sin(0.4);
      const rotatedX = scratchDir.x * cosA - scratchDir.z * sinA;
      const rotatedZ = scratchDir.x * sinA + scratchDir.z * cosA;
      scratchDir.x = rotatedX;
      scratchDir.z = rotatedZ;

      const elevRad = targetWp.isOverview ? 0.65 : 0.45; // ~37° for overview, ~26° for clusters
      const groundRadius = destRadius * Math.cos(elevRad);
      const height = destRadius * Math.sin(elevRad);

      scratchEndCam.set(
        destTarget.x + scratchDir.x * groundRadius,
        destTarget.y + height,
        destTarget.z + scratchDir.z * groundRadius,
      );

      orbitalAngleRef.current = Math.atan2(scratchDir.x, scratchDir.z);

      // Construct Catmull-Rom spline with high arc midpoint
      const dist = scratchStartCam.distanceTo(scratchEndCam);
      const arcHeight = Math.max(6, dist * 0.22);

      scratchMid.addVectors(scratchStartCam, scratchEndCam).multiplyScalar(0.5);
      scratchMid.y += arcHeight;

      // Tangent helpers
      scratchP1.copy(scratchStartCam).lerp(scratchMid, 0.4);
      scratchP3.copy(scratchMid).lerp(scratchEndCam, 0.6);

      scratchControlPoints[0]!.copy(scratchStartCam);
      scratchControlPoints[1]!.copy(scratchP1);
      scratchControlPoints[2]!.copy(scratchMid);
      scratchControlPoints[3]!.copy(scratchP3);
      scratchControlPoints[4]!.copy(scratchEndCam);

      scratchSpline = new THREE.CatmullRomCurve3(scratchControlPoints, false, 'centripetal', 0.5);

      transitProgressRef.current = 0;
      dwellTimeRef.current = 0;
      phaseRef.current = 'transit';

      if (targetWp.nodeId && positions.has(targetWp.nodeId)) {
        onSelectNode?.(targetWp.nodeId);
        const p = positions.get(targetWp.nodeId)!;
        setActiveBeaconPos([p.x, p.y, p.z ?? 0]);
      } else {
        onSelectNode?.(null);
        setActiveBeaconPos(null);
      }

      window.dispatchEvent(
        new CustomEvent<PresentationStateDetail>('grove:presentationstate', {
          detail: {
            active: true,
            paused: isPausedRef.current,
            currentWaypointIndex: nextIndex,
            totalWaypoints: waypoints.length,
            currentWaypoint: targetWp,
            phase: 'transit',
            progress: 0,
          },
        }),
      );
    },
    [camera, controls, waypoints, calculateWaypointWorldTarget, onSelectNode, positions],
  );

  // Toggle or stop active state
  const handleSetActive = useCallback(
    (nextActive: boolean) => {
      if (controlledActive === undefined) {
        setInternalActive(nextActive);
      }
      onActiveChange?.(nextActive);

      if (!nextActive) {
        setActiveBeaconPos(null);
        window.dispatchEvent(
          new CustomEvent<PresentationStateDetail>('grove:presentationstate', {
            detail: {
              active: false,
              paused: false,
              currentWaypointIndex: waypointIndexRef.current,
              totalWaypoints: waypoints.length,
              currentWaypoint: null,
              phase: 'dwell',
              progress: 0,
            },
          }),
        );
      } else {
        initTransitToWaypoint(0);
      }
    },
    [controlledActive, onActiveChange, waypoints.length, initTransitToWaypoint],
  );

  const prevActiveRef = useRef(false);
  const initializedMountRef = useRef(false);
  useEffect(() => {
    if (isActive && (!initializedMountRef.current || !prevActiveRef.current)) {
      initializedMountRef.current = true;
      initTransitToWaypoint(0);
    } else if (!isActive && prevActiveRef.current) {
      setActiveBeaconPos(null);
    }
    prevActiveRef.current = isActive;
  }, [isActive, initTransitToWaypoint]);

  // Disarm presentation mode immediately when user interacts manually with the camera (zoom, rotate, move with shift)
  useEffect(() => {
    if (!isActive) return;

    const handleUserInteraction = () => {
      if (!isProgrammaticCameraActive()) {
        handleSetActive(false);
      }
    };

    window.addEventListener('grove:usercamerainteraction', handleUserInteraction);
    if (controls && typeof controls.addEventListener === 'function') {
      controls.addEventListener('start', handleUserInteraction);
    }

    return () => {
      window.removeEventListener('grove:usercamerainteraction', handleUserInteraction);
      if (controls && typeof controls.removeEventListener === 'function') {
        controls.removeEventListener('start', handleUserInteraction);
      }
    };
  }, [isActive, controls, handleSetActive]);

  // Listen to external toggle events (e.g. shortcut P or StatusBar button)
  useEffect(() => {
    const handleToggle = (e: Event) => {
      const detail = (e as CustomEvent<{ active?: boolean }>).detail;
      const next = detail?.active !== undefined ? detail.active : !isActive;
      handleSetActive(next);
    };

    const handleNav = (e: Event) => {
      const detail = (e as CustomEvent<PresentationNavDetail>).detail;
      if (!detail || !isActive) return;

      if (detail.action === 'stop') {
        handleSetActive(false);
      } else if (detail.action === 'pause') {
        setIsPaused(true);
      } else if (detail.action === 'resume') {
        setIsPaused(false);
      } else if (detail.action === 'togglePause') {
        setIsPaused((p) => !p);
      } else if (detail.action === 'next') {
        const nextIdx = (waypointIndexRef.current + 1) % waypoints.length;
        initTransitToWaypoint(nextIdx);
      } else if (detail.action === 'prev') {
        const prevIdx = (waypointIndexRef.current - 1 + waypoints.length) % waypoints.length;
        initTransitToWaypoint(prevIdx);
      } else if (detail.action === 'jump' && typeof detail.index === 'number') {
        const jumpIdx = Math.max(0, Math.min(waypoints.length - 1, detail.index));
        initTransitToWaypoint(jumpIdx);
      }
    };

    window.addEventListener('grove:presentationtoggle', handleToggle);
    window.addEventListener('grove:presentationnav', handleNav);
    return () => {
      window.removeEventListener('grove:presentationtoggle', handleToggle);
      window.removeEventListener('grove:presentationnav', handleNav);
    };
  }, [isActive, handleSetActive, waypoints.length, initTransitToWaypoint]);

  // Main 60fps cinematic animation loop
  useFrame((_, delta) => {
    if (!isActive || !camera) return;

    const currentWp = waypoints[waypointIndexRef.current];
    if (!currentWp) return;

    const targetVector = (controls && 'target' in controls ? controls.target : scratchLookAt) as THREE.Vector3;

    // Handle Paused State (slow micro-orbiting around current target)
    if (isPausedRef.current) {
      orbitalAngleRef.current += delta * 0.04;
      const { target: destTarget, radius } = calculateWaypointWorldTarget(currentWp, scratchLookAt);
      const elevRad = currentWp.isOverview ? 0.65 : 0.45;
      const rGround = radius * Math.cos(elevRad);
      const h = radius * Math.sin(elevRad);

      camera.position.set(
        destTarget.x + Math.sin(orbitalAngleRef.current) * rGround,
        destTarget.y + h,
        destTarget.z + Math.cos(orbitalAngleRef.current) * rGround,
      );
      targetVector.copy(destTarget);

      if (controls && typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }
      return;
    }

    // 1. TRANSIT PHASE (Gliding along 3D Catmull-Rom spline)
    if (phaseRef.current === 'transit') {
      transitProgressRef.current = Math.min(1, transitProgressRef.current + delta / TRANSIT_DURATION);
      const u = transitProgressRef.current;
      const t = quinticEaseInOut(u);

      scratchSpline.getPoint(t, scratchCamPos);
      camera.position.copy(scratchCamPos);

      scratchLookAt.lerpVectors(scratchStartLookAt, scratchEndLookAt, t);
      targetVector.copy(scratchLookAt);

      if (controls && typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }

      const curDist = camera.position.distanceTo(targetVector);
      window.dispatchEvent(new CustomEvent('grove:cameradistance', { detail: { distance: curDist } }));

      if (u >= 1) {
        phaseRef.current = 'dwell';
        dwellTimeRef.current = 0;
        window.dispatchEvent(
          new CustomEvent<PresentationStateDetail>('grove:presentationstate', {
            detail: {
              active: true,
              paused: false,
              currentWaypointIndex: waypointIndexRef.current,
              totalWaypoints: waypoints.length,
              currentWaypoint: currentWp,
              phase: 'dwell',
              progress: 0,
            },
          }),
        );
      }
      return;
    }

    // 2. DWELL / ORBITAL INSPECTION PHASE
    if (phaseRef.current === 'dwell') {
      dwellTimeRef.current += delta;
      const dwellProgress = Math.min(1, dwellTimeRef.current / DWELL_DURATION);

      // Smooth orbital rotation around cluster
      const orbitSpeed = currentWp.isOverview ? 0.08 : 0.16;
      orbitalAngleRef.current += delta * orbitSpeed;

      const { target: destTarget, radius } = calculateWaypointWorldTarget(currentWp, scratchLookAt);
      const elevRad = currentWp.isOverview ? 0.65 : 0.45;
      const rGround = radius * Math.cos(elevRad);
      const h = radius * Math.sin(elevRad);

      camera.position.set(
        destTarget.x + Math.sin(orbitalAngleRef.current) * rGround,
        destTarget.y + h,
        destTarget.z + Math.cos(orbitalAngleRef.current) * rGround,
      );

      // Follow cluster target in real-time (even if forces are settling)
      targetVector.lerp(destTarget, Math.min(1, delta * 6));

      if (controls && typeof controls.update === 'function') {
        setProgrammaticCamera(true);
        try {
          controls.update();
        } finally {
          setProgrammaticCamera(false);
        }
      }

      if (dwellProgress >= 1) {
        const nextIdx = (waypointIndexRef.current + 1) % waypoints.length;
        initTransitToWaypoint(nextIdx);
      }
    }
  });

  if (!isActive) return null;

  return (
    <group name='presentation-mode-3d-visuals'>
      {activeBeaconPos && (
        <group position={activeBeaconPos}>
          {/* Subtle glowing holographic cluster ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
            <ringGeometry args={[6.5, 7.2, 64]} />
            <meshBasicMaterial color='#818cf8' transparent opacity={0.35} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
            <ringGeometry args={[7.8, 8.1, 64]} />
            <meshBasicMaterial color='#38bdf8' transparent opacity={0.18} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export default PresentationMode;
