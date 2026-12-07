import { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';
import * as THREE from 'three';

import Camera from './Camera';
import Camera2D from './Camera2D';
import ScreenshotCapture from './ScreenshotCapture';
import PerfProbe from './PerfProbe';
import { unfreezePhysics, isProgrammaticCameraActive, setProgrammaticCamera } from './physicsControl';
import { useInteractions } from '@/context/InteractionContext';
import { useSettings, SettingsContext, ThemePreset } from '@/context/SettingsContext';
import type { CameraZoomDetail, GraphMetricsDetail } from '@/components/dom/StatusBar';
import type { CameraPanDetail } from '@/components/dom/Minimap';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import {
  recordAdaptiveFrame,
  getAdaptiveTier,
  type PerformanceTier,
  type AdaptivePerfMetrics,
} from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

export interface ThemeVisualConfig {
  bg: string;
  ambient: string;
  ambientIntensity: number;
  dirLight: string;
  dirLightIntensity: number;
  point1: string;
  point1Intensity: number;
  point2: string;
  point2Intensity: number;
}

export const THEME_CONFIGS: Record<ThemePreset, ThemeVisualConfig> = {
  'deep-space': {
    bg: '#070a18',
    ambient: '#7dd3fc',
    ambientIntensity: 0.16,
    dirLight: '#ffffff',
    dirLightIntensity: 0.5,
    point1: '#38bdf8',
    point1Intensity: 0.45,
    point2: '#1e40af',
    point2Intensity: 0.3,
  },
  obsidian: {
    bg: '#000000',
    ambient: '#ffffff',
    ambientIntensity: 0.08,
    dirLight: '#f8fafc',
    dirLightIntensity: 0.65,
    point1: '#ffffff',
    point1Intensity: 0.45,
    point2: '#475569',
    point2Intensity: 0.2,
  },
  'midnight-emerald': {
    bg: '#021a12',
    ambient: '#34d399',
    ambientIntensity: 0.24,
    dirLight: '#6ee7b7',
    dirLightIntensity: 0.55,
    point1: '#10b981',
    point1Intensity: 0.55,
    point2: '#047857',
    point2Intensity: 0.35,
  },
  'minimal-slate': {
    bg: '#14161b',
    ambient: '#e4e4e7',
    ambientIntensity: 0.34,
    dirLight: '#fafafa',
    dirLightIntensity: 0.72,
    point1: '#a1a1aa',
    point1Intensity: 0.42,
    point2: '#52525b',
    point2Intensity: 0.28,
  },
};

/**
 * Smooth cubic ease-in-out curve.
 * Starts slow, reaches maximum acceleration/velocity at midpoint (t = 0.5),
 * and smoothly decelerates until settling.
 */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CameraViewportOffset({ viewMode, fov }: { viewMode: string; fov: number }) {
  const { camera, size } = useThree();
  const [offsetWidth, setOffsetWidth] = useState(0);

  const currentOffsetRef = useRef(0);
  const startOffsetRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const animStartTimeRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const isResizingRef = useRef(false);
  const appliedOffsetRef = useRef(-1);
  const appliedSizeRef = useRef({ width: 0, height: 0 });

  const applyCameraOffset = useCallback(
    (cam: THREE.PerspectiveCamera | THREE.OrthographicCamera, width: number, height: number, cur: number) => {
      if (cur > 0.5 && width > cur * 2 + 20 && typeof cam.setViewOffset === 'function') {
        cam.setViewOffset(width, height, cur, 0, width, height);
      } else if (typeof cam.clearViewOffset === 'function') {
        cam.clearViewOffset();
      }
      if (typeof cam.updateProjectionMatrix === 'function') {
        cam.updateProjectionMatrix();
      }
      appliedOffsetRef.current = cur;
      appliedSizeRef.current.width = width;
      appliedSizeRef.current.height = height;
    },
    [],
  );

  useEffect(() => {
    const readCssVar = () => {
      if (typeof window === 'undefined') return 0;
      const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width'));
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    setOffsetWidth(readCssVar());

    const handleLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      if (detail && typeof detail.width === 'number') {
        setOffsetWidth(detail.width);
      } else {
        setOffsetWidth(readCssVar());
      }
    };

    const handleResizing = (e: Event) => {
      const detail = (e as CustomEvent<{ resizing?: boolean }>).detail;
      isResizingRef.current = Boolean(detail?.resizing);
    };

    window.addEventListener('grove:settingslayout', handleLayout);
    window.addEventListener('grove:panellayout', handleLayout);
    window.addEventListener('grove:panelresizing', handleResizing);
    return () => {
      window.removeEventListener('grove:settingslayout', handleLayout);
      window.removeEventListener('grove:panellayout', handleLayout);
      window.removeEventListener('grove:panelresizing', handleResizing);
    };
  }, []);

  // Update animation target whenever offsetWidth or viewport size changes
  useEffect(() => {
    const target = offsetWidth > 0 && size.width > offsetWidth + 20 ? Math.round(offsetWidth / 2) : 0;

    if (Math.abs(targetOffsetRef.current - target) > 0.5) {
      startOffsetRef.current = currentOffsetRef.current;
      targetOffsetRef.current = target;

      if (isResizingRef.current || prefersReducedMotion()) {
        // Immediate tracking during user pointer drag or reduced motion
        currentOffsetRef.current = target;
        isAnimatingRef.current = false;
        if (camera) {
          applyCameraOffset(
            camera as THREE.PerspectiveCamera | THREE.OrthographicCamera,
            size.width,
            size.height,
            target,
          );
        }
      } else {
        // Smooth ease-in-out transition for navigation and toggle
        animStartTimeRef.current = performance.now();
        isAnimatingRef.current = true;
      }
    }
  }, [offsetWidth, size.width, size.height, camera, applyCameraOffset]);

  useFrame(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;

    if (isResizingRef.current) {
      currentOffsetRef.current = targetOffsetRef.current;
      isAnimatingRef.current = false;
    } else if (isAnimatingRef.current) {
      const elapsed = (performance.now() - animStartTimeRef.current) / 1000;
      const duration = 0.55; // 550ms ease-in-out glide

      if (elapsed >= duration) {
        currentOffsetRef.current = targetOffsetRef.current;
        isAnimatingRef.current = false;
      } else {
        const progress = Math.max(0, Math.min(1, elapsed / duration));
        const eased = easeInOutCubic(progress);
        currentOffsetRef.current = startOffsetRef.current + (targetOffsetRef.current - startOffsetRef.current) * eased;
      }
    }

    const cur = currentOffsetRef.current;
    if (
      Math.abs(appliedOffsetRef.current - cur) > 0.01 ||
      appliedSizeRef.current.width !== size.width ||
      appliedSizeRef.current.height !== size.height
    ) {
      applyCameraOffset(anyCam, size.width, size.height, cur);
    }
  });

  // Re-apply projection matrix when viewMode or fov changes
  useEffect(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    applyCameraOffset(anyCam, size.width, size.height, currentOffsetRef.current);
  }, [camera, size.width, size.height, viewMode, fov, applyCameraOffset]);

  return null;
}

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

export const VIRTUAL_ORTHO_CONSTANT = 500;

const EPS_ANGLE = 0.001;
const EPS_DISTANCE = 0.01;
const scratchDir = new THREE.Vector3();

interface ControlsSnapshot {
  azimuth: number;
  polar: number;
  distance: number;
  target: THREE.Vector3;
}

function makeSnapshot(): ControlsSnapshot {
  return { azimuth: 0, polar: 0, distance: 0, target: new THREE.Vector3() };
}

/**
 * Fill a preallocated snapshot in place.
 *
 * OrbitControls fires 'change' on every pointer move, so this path must not
 * allocate — hence writing into a reused buffer instead of building a new one.
 */
function writeSnapshot(controls: OrbitControlsRef, out: ControlsSnapshot): void {
  out.azimuth = controls.getAzimuthalAngle();
  out.polar = controls.getPolarAngle();
  const cam = controls.object;
  const isOrtho = 'isOrthographicCamera' in cam && Boolean((cam as THREE.OrthographicCamera).isOrthographicCamera);
  if (isOrtho) {
    const ortho = cam as THREE.OrthographicCamera;
    out.distance = VIRTUAL_ORTHO_CONSTANT / (ortho.zoom > 0 ? ortho.zoom : 20);
  } else {
    out.distance = controls.object.position.distanceTo(controls.target);
  }
  out.target.copy(controls.target);
}

function broadcastCameraUpdate(controls: OrbitControlsRef): void {
  const cam = controls.object;
  const isPersp = 'isPerspectiveCamera' in cam && Boolean((cam as THREE.PerspectiveCamera).isPerspectiveCamera);
  const perspCam = cam as THREE.PerspectiveCamera;
  emit('grove:cameraupdate', {
    camX: cam.position.x,
    camY: cam.position.y,
    camZ: cam.position.z,
    targetX: controls.target.x,
    targetY: controls.target.y,
    targetZ: controls.target.z,
    fov: isPersp ? perspCam.fov : 45,
    aspect: isPersp ? perspCam.aspect : 1.6,
  });
}

function broadcastCameraDistance(distance: number): void {
  emit('grove:cameradistance', { distance });
}

function AdaptivePerformanceLoop() {
  useFrame((_, delta) => {
    recordAdaptiveFrame(delta);
  });
  return null;
}

function AdaptiveStars({ starCount, starSize, starSpeed }: { starCount: number; starSize: number; starSpeed: number }) {
  const [tier, setTier] = useState<PerformanceTier>(() => getAdaptiveTier());

  useGroveEvent<AdaptivePerfMetrics>('grove:adaptiveperf', (detail) => {
    if (detail && detail.tier !== tier) {
      setTier(detail.tier);
    }
  });

  const effectiveCount = useMemo(() => {
    if (starCount <= 0) return 0;
    if (tier === 2) return 0;
    if (tier === 1) return Math.max(50, Math.round(starCount * 0.4));
    return starCount;
  }, [starCount, tier]);

  if (effectiveCount <= 0) return null;

  return (
    <Stars radius={300} depth={100} count={effectiveCount} factor={starSize} saturation={0} fade speed={starSpeed} />
  );
}

export default function Scene({ children, ...props }: SceneProps) {
  const settingsCtx = useSettings();
  const { settings } = settingsCtx;
  const controlsRef = useRef<OrbitControlsRef>(null);
  // Two persistent buffers, swapped on every change, so comparing the current
  // snapshot against the previous one never allocates.
  const currentSnapshotRef = useRef<ControlsSnapshot | null>(null);
  const prevSnapshotRef = useRef<ControlsSnapshot | null>(null);
  if (!currentSnapshotRef.current) currentSnapshotRef.current = makeSnapshot();
  if (!prevSnapshotRef.current) prevSnapshotRef.current = makeSnapshot();
  const hasPrevRef = useRef(false);
  const lastFitDistRef = useRef(25);
  const { markInteraction } = useInteractions();
  const [isPanelResizing, setIsPanelResizing] = useState(false);

  useGroveEvent<{ resizing: boolean }>('grove:panelresizing', (detail) => {
    setIsPanelResizing(Boolean(detail?.resizing));
  });

  // Snapshot initial camera state once controls mount (child effects run first)
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    writeSnapshot(controls, prevSnapshotRef.current!);
    hasPrevRef.current = true;
    broadcastCameraDistance(prevSnapshotRef.current!.distance);
    broadcastCameraUpdate(controls);
  }, []);

  // Listen to zoom controls dispatched from StatusBar
  useEffect(() => {
    const handleCameraZoom = (event: Event) => {
      const controls = controlsRef.current;
      if (!controls) return;
      const detail = (event as CustomEvent<CameraZoomDetail>).detail;
      if (!detail) return;

      const cam = controls.object;
      const isOrtho = 'isOrthographicCamera' in cam && Boolean((cam as THREE.OrthographicCamera).isOrthographicCamera);

      if (isOrtho) {
        const ortho = cam as THREE.OrthographicCamera;
        const currentZoom = ortho.zoom > 0 ? ortho.zoom : 20;
        const baseDist = lastFitDistRef.current > 0 ? lastFitDistRef.current : 25;
        const fitZoom = VIRTUAL_ORTHO_CONSTANT / baseDist;

        if (detail.type === 'step') {
          const step = detail.value ?? 0;
          const factor = step > 0 ? 1.22 : 0.82;
          ortho.zoom = Math.max(0.5, Math.min(200, currentZoom * factor));
          ortho.updateProjectionMatrix();
        } else if (detail.type === 'scrub') {
          const dx = detail.value ?? 0;
          const factor = 1 + dx * 0.008;
          ortho.zoom = Math.max(0.5, Math.min(200, currentZoom * factor));
          ortho.updateProjectionMatrix();
        } else if (detail.type === 'preset' && detail.value) {
          const targetPercent = detail.value;
          ortho.zoom = Math.max(0.5, Math.min(200, fitZoom * (targetPercent / 100)));
          ortho.updateProjectionMatrix();
        }

        if (detail.type !== 'fit') {
          setProgrammaticCamera(true);
          try {
            controls.update();
            const updatedDist = VIRTUAL_ORTHO_CONSTANT / ortho.zoom;
            broadcastCameraDistance(updatedDist);
            broadcastCameraUpdate(controls);
          } finally {
            setProgrammaticCamera(false);
          }
        }
        return;
      }

      scratchDir.subVectors(controls.object.position, controls.target).normalize();
      if (scratchDir.lengthSq() === 0) scratchDir.set(0, 0, 1);
      const currentDist = controls.object.position.distanceTo(controls.target);
      const baseDist = lastFitDistRef.current > 0 ? lastFitDistRef.current : 25;
      const minAllowedDist = Math.max(0.5, baseDist / 10); // 1000% zoom
      const maxAllowedDist = Math.min(2000, baseDist / 0.12); // 12% zoom

      if (detail.type === 'step') {
        const step = detail.value ?? 0;
        const factor = step > 0 ? 0.82 : 1.22;
        const newDist = Math.max(minAllowedDist, Math.min(maxAllowedDist, currentDist * factor));
        controls.object.position.copy(controls.target).addScaledVector(scratchDir, newDist);
      } else if (detail.type === 'scrub') {
        const dx = detail.value ?? 0;
        const factor = 1 - dx * 0.008;
        const newDist = Math.max(minAllowedDist, Math.min(maxAllowedDist, currentDist * factor));
        controls.object.position.copy(controls.target).addScaledVector(scratchDir, newDist);
      } else if (detail.type === 'preset' && detail.value) {
        const targetPercent = detail.value;
        const newDist = Math.max(minAllowedDist, Math.min(maxAllowedDist, baseDist / (targetPercent / 100)));
        controls.object.position.copy(controls.target).addScaledVector(scratchDir, newDist);
      }

      if (detail.type !== 'fit') {
        emit('grove:usercamerainteraction');
        setProgrammaticCamera(true);
        try {
          controls.update();
          const updatedDist = controls.object.position.distanceTo(controls.target);
          broadcastCameraDistance(updatedDist);
          broadcastCameraUpdate(controls);
        } finally {
          setProgrammaticCamera(false);
        }
      }
    };

    const handleCameraPan = (event: Event) => {
      const controls = controlsRef.current;
      if (!controls) return;
      const detail = (event as CustomEvent<CameraPanDetail>).detail;
      if (!detail) return;

      emit('grove:usercamerainteraction');

      const dx = detail.x - controls.target.x;
      const dz = detail.z - controls.target.z;

      controls.target.x = detail.x;
      controls.target.z = detail.z;
      if (detail.y !== undefined) {
        controls.target.y = detail.y;
      }
      controls.object.position.x += dx;
      controls.object.position.z += dz;

      setProgrammaticCamera(true);
      try {
        controls.update();
        broadcastCameraUpdate(controls);
      } finally {
        setProgrammaticCamera(false);
      }
    };

    window.addEventListener('grove:camerazoom', handleCameraZoom);
    window.addEventListener('grove:camerapan', handleCameraPan);
    return () => {
      window.removeEventListener('grove:camerazoom', handleCameraZoom);
      window.removeEventListener('grove:camerapan', handleCameraPan);
    };
  }, []);

  useGroveEvent<GraphMetricsDetail>('grove:graphmetrics', (detail) => {
    if (detail?.fitDistance) {
      lastFitDistRef.current = detail.fitDistance;
    }
  });

  const handleOrbitStart = () => {
    if (isPanelResizing) return;
    if (!isProgrammaticCameraActive()) {
      emit('grove:usercamerainteraction');
    }
  };

  const handleOrbitChange = () => {
    if (isPanelResizing) return;
    const controls = controlsRef.current;
    if (!controls) return;

    // Wake the force layout if it auto-froze while settled
    if (!isProgrammaticCameraActive()) {
      unfreezePhysics();
    }

    const prev = prevSnapshotRef.current!;
    const current = currentSnapshotRef.current!;
    writeSnapshot(controls, current);

    if (hasPrevRef.current && !isProgrammaticCameraActive()) {
      let isUserInteraction = false;
      if (Math.abs(current.azimuth - prev.azimuth) > EPS_ANGLE || Math.abs(current.polar - prev.polar) > EPS_ANGLE) {
        markInteraction('rotate');
        isUserInteraction = true;
      }
      if (Math.abs(current.distance - prev.distance) > EPS_DISTANCE) {
        markInteraction('zoom');
        broadcastCameraDistance(current.distance);
        isUserInteraction = true;
      }
      if (current.target.distanceTo(prev.target) > EPS_DISTANCE) {
        markInteraction('move');
        isUserInteraction = true;
      }
      if (isUserInteraction) {
        emit('grove:usercamerainteraction');
      }
    }

    // Broadcast camera state to Minimap
    broadcastCameraUpdate(controls);

    // Swap buffers: the freshly written one becomes "previous" for next time.
    prevSnapshotRef.current = current;
    currentSnapshotRef.current = prev;
    hasPrevRef.current = true;
  };

  const currentTheme = THEME_CONFIGS[settings.themePreset as ThemePreset] ?? THEME_CONFIGS['deep-space'];

  const is3D = settings.viewMode === '3d';

  // Sincroniza configuração de controles entre modo 2D, ISO e 3D:
  // No 2D/ISO, clique com botão esquerdo arrasta a cena (PAN) em vez de rotação.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.enableRotate = is3D;
    controls.screenSpacePanning = true;
    controls.mouseButtons = {
      LEFT: is3D ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.touches = {
      ONE: is3D ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    const target = controls.target;
    const cam = controls.object;
    if (cam && target) {
      setProgrammaticCamera(true);
      try {
        if (settings.viewMode === '2d') {
          cam.position.set(target.x, target.y, target.z + 80);
        } else if (settings.viewMode === 'isometric') {
          cam.position.set(target.x + 55, target.y + 45, target.z + 55);
        }
        controls.update();
      } finally {
        setProgrammaticCamera(false);
      }
    }
  }, [is3D, settings.viewMode]);

  // Sincroniza variável CSS global com a cor de fundo do tema
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--grove-theme-bg', currentTheme.bg);
    }
  }, [currentTheme.bg]);

  const handleCanvasPointerMissed = (event: MouseEvent) => {
    const target = event?.target as HTMLElement | null;
    if (
      target?.closest?.(
        'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]',
      )
    ) {
      return;
    }
    emit('grove:canvasmissed', { clientX: event?.clientX, clientY: event?.clientY });
  };

  return (
    // Shadow maps are intentionally disabled: no lights cast shadows in the grove,
    // avoiding unnecessary shadow map passes, depth buffers and shader variants
    // across large force-directed graphs.
    <Canvas
      dpr={[1, 2]}
      gl={{ preserveDrawingBuffer: false, antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={handleCanvasPointerMissed}
      {...props}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        ...((props['style'] as React.CSSProperties) || {}),
      }}>
      <ScreenshotCapture />
      <PerfProbe />
      <CameraViewportOffset viewMode={settings.viewMode} fov={settings.cameraFov} />
      <color attach='background' args={[currentTheme.bg]} />
      {settings.viewMode === '2d' ? (
        <Camera2D key='2d' position={[0, 0, 80]} zoom={20} />
      ) : settings.viewMode === 'isometric' ? (
        <Camera2D key='iso' position={[55, 45, 55]} zoom={20} />
      ) : (
        <Camera key='3d' fov={settings.cameraFov} />
      )}
      <directionalLight
        color={currentTheme.dirLight}
        intensity={currentTheme.dirLightIntensity}
        position={[5, 10, 5]}
      />
      <ambientLight color={currentTheme.ambient} intensity={currentTheme.ambientIntensity} />
      <pointLight position={[10, 10, 10]} color={currentTheme.point1} intensity={currentTheme.point1Intensity} />
      <pointLight position={[-10, 10, -10]} color={currentTheme.point2} intensity={currentTheme.point2Intensity} />
      <Preload all />
      <OrbitControls
        makeDefault
        ref={controlsRef}
        enabled={!isPanelResizing}
        enableRotate={is3D}
        screenSpacePanning
        mouseButtons={{
          LEFT: is3D ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        }}
        touches={{
          ONE: is3D ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN,
          TWO: THREE.TOUCH.DOLLY_PAN,
        }}
        onStart={handleOrbitStart}
        onChange={handleOrbitChange}
      />
      <AdaptivePerformanceLoop />
      {settings.starCount > 0 && (
        <AdaptiveStars starCount={settings.starCount} starSize={settings.starSize} starSpeed={settings.starSpeed} />
      )}
      <SettingsContext.Provider value={settingsCtx}>{children}</SettingsContext.Provider>
    </Canvas>
  );
}
