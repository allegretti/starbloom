import { useRef, useEffect, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';
import * as THREE from 'three';

import Camera from './Camera';
import Camera2D from './Camera2D';
import { CameraViewportOffset } from './CameraViewportOffset';
import PerfProbe from './PerfProbe';
import { ReferenceGrid } from './ReferenceGrid';
import { unfreezePhysics, isProgrammaticCameraActive, setProgrammaticCamera } from './physicsControl';
import { useInteractions } from '@/context/InteractionContext';
import { useSettings, SettingsContext, ThemePreset } from '@/context/SettingsContext';
import type { CameraZoomDetail, GraphMetricsDetail } from '@/components/dom/StatusBar';
import type { CameraPanDetail } from '@/components/dom/Minimap';
import { emit, useStarBloomEvent, type ViewportControlMode, type ViewportModeDetail } from '@/lib/starbloomEvents';
import { useVideoStageRect } from '@/lib/videoStageLayout';
import {
  recordAdaptiveFrame,
  getAdaptiveTier,
  type PerformanceTier,
  type AdaptivePerfMetrics,
} from '@/lib/adaptivePerformance';

export { CameraViewportOffset };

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
  'light-studio': {
    bg: '#e8ecf2',
    ambient: '#ffffff',
    ambientIntensity: 0.65,
    dirLight: '#ffffff',
    dirLightIntensity: 0.95,
    point1: '#0284c7',
    point1Intensity: 0.35,
    point2: '#94a3b8',
    point2Intensity: 0.25,
  },
  'tokyo-night': {
    bg: '#1a1b26',
    ambient: '#7aa2f7',
    ambientIntensity: 0.22,
    dirLight: '#c0caf5',
    dirLightIntensity: 0.58,
    point1: '#bb9af7',
    point1Intensity: 0.48,
    point2: '#7dcfff',
    point2Intensity: 0.34,
  },
  catppuccin: {
    bg: '#1e1e2e',
    ambient: '#cba6f7',
    ambientIntensity: 0.24,
    dirLight: '#cdd6f4',
    dirLightIntensity: 0.58,
    point1: '#89b4fa',
    point1Intensity: 0.46,
    point2: '#f5c2e7',
    point2Intensity: 0.32,
  },
  nord: {
    bg: '#2e3440',
    ambient: '#88c0d0',
    ambientIntensity: 0.26,
    dirLight: '#eceff4',
    dirLightIntensity: 0.62,
    point1: '#81a1c1',
    point1Intensity: 0.44,
    point2: '#5e81ac',
    point2Intensity: 0.3,
  },
  gruvbox: {
    bg: '#282828',
    ambient: '#fabd2f',
    ambientIntensity: 0.24,
    dirLight: '#ebdbb2',
    dirLightIntensity: 0.62,
    point1: '#fe8019',
    point1Intensity: 0.44,
    point2: '#b8bb26',
    point2Intensity: 0.3,
  },
  'rose-pine': {
    bg: '#191724',
    ambient: '#ebbcba',
    ambientIntensity: 0.24,
    dirLight: '#e0def4',
    dirLightIntensity: 0.58,
    point1: '#c4a7e7',
    point1Intensity: 0.46,
    point2: '#9ccfd8',
    point2Intensity: 0.32,
  },
  dracula: {
    bg: '#282a36',
    ambient: '#bd93f9',
    ambientIntensity: 0.24,
    dirLight: '#f8f8f2',
    dirLightIntensity: 0.58,
    point1: '#ff79c6',
    point1Intensity: 0.46,
    point2: '#8be9fd',
    point2Intensity: 0.32,
  },
};

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

interface SceneProps {
  children: ReactNode;
  controlsLocked?: boolean;
  videoStageMode?: boolean;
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
  emit('starbloom:cameraupdate', {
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
  emit('starbloom:cameradistance', { distance });
}

function AdaptivePerformanceLoop() {
  useFrame((_, delta) => {
    recordAdaptiveFrame(delta);
  });
  return null;
}

function AdaptiveStars({ starCount, starSize, starSpeed }: { starCount: number; starSize: number; starSpeed: number }) {
  const [tier, setTier] = useState<PerformanceTier>(() => getAdaptiveTier());

  useStarBloomEvent<AdaptivePerfMetrics>('starbloom:adaptiveperf', (detail) => {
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

export default function Scene({ children, controlsLocked = false, videoStageMode = false, ...props }: SceneProps) {
  const settingsCtx = useSettings();
  const { settings, surfaceMode, effectiveBackground } = settingsCtx;
  const [isHeadless, setIsHeadless] = useState(false);

  useEffect(() => {
    if (!videoStageMode || typeof window === 'undefined') {
      setIsHeadless(false);
      return;
    }
    const param = new URLSearchParams(window.location.search).get('headless');
    setIsHeadless(param === '1' || param === 'true');
  }, [videoStageMode]);

  const videoStageRect = useVideoStageRect(Boolean(videoStageMode), isHeadless);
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
  const [controlMode, setControlMode] = useState<ViewportControlMode>('rotate');
  const [baselinePreparing, setBaselinePreparing] = useState(false);

  useStarBloomEvent<{ resizing: boolean }>('starbloom:panelresizing', (detail) => {
    setIsPanelResizing(Boolean(detail?.resizing));
  });

  useStarBloomEvent<ViewportModeDetail>('starbloom:viewportmode', (detail) => {
    if (detail?.mode) {
      setControlMode(detail.mode);
    }
  });

  useStarBloomEvent<{ preparing?: boolean }>('starbloom:timelinebaseline', (detail) => {
    setBaselinePreparing(Boolean(detail?.preparing));
  });

  useStarBloomEvent<{ active?: boolean }>('starbloom:videorendermode', (detail) => {
    if (detail?.active) setBaselinePreparing(false);
  });

  useEffect(() => {
    if (!controlsLocked) setBaselinePreparing(false);
  }, [controlsLocked]);

  const canvasFrameloop: 'always' | 'never' = controlsLocked && !baselinePreparing ? 'never' : 'always';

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
        emit('starbloom:usercamerainteraction');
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

      emit('starbloom:usercamerainteraction');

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

    window.addEventListener('starbloom:camerazoom', handleCameraZoom);
    window.addEventListener('starbloom:camerapan', handleCameraPan);
    return () => {
      window.removeEventListener('starbloom:camerazoom', handleCameraZoom);
      window.removeEventListener('starbloom:camerapan', handleCameraPan);
    };
  }, []);

  useStarBloomEvent<GraphMetricsDetail>('starbloom:graphmetrics', (detail) => {
    if (detail?.fitDistance) {
      lastFitDistRef.current = detail.fitDistance;
    }
  });

  const handleOrbitStart = () => {
    if (isPanelResizing) return;
    if (!isProgrammaticCameraActive()) {
      emit('starbloom:usercamerainteraction');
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
        emit('starbloom:usercamerainteraction');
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
  const isLightSurface = surfaceMode === 'light';
  const effectiveAmbientColor = isLightSurface ? '#ffffff' : currentTheme.ambient;
  const effectiveAmbientIntensity = isLightSurface ? 0.65 : currentTheme.ambientIntensity;
  const effectiveDirColor = isLightSurface ? '#ffffff' : currentTheme.dirLight;
  const effectiveDirIntensity = isLightSurface ? 0.95 : currentTheme.dirLightIntensity;

  const is3D = settings.viewMode === '3d';
  const effectiveControlMode: ViewportControlMode = !is3D && controlMode === 'rotate' ? 'pan' : controlMode;

  const leftMouseAction =
    effectiveControlMode === 'rotate'
      ? THREE.MOUSE.ROTATE
      : effectiveControlMode === 'zoom'
        ? THREE.MOUSE.DOLLY
        : THREE.MOUSE.PAN;
  const oneTouchAction =
    effectiveControlMode === 'rotate'
      ? THREE.TOUCH.ROTATE
      : effectiveControlMode === 'zoom'
        ? THREE.TOUCH.DOLLY_PAN
        : THREE.TOUCH.PAN;

  // Synchronize OrbitControls interaction mode without resetting camera position.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.enableRotate = is3D;
    controls.screenSpacePanning = true;
    controls.mouseButtons = {
      LEFT: leftMouseAction,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.touches = {
      ONE: oneTouchAction,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
  }, [is3D, leftMouseAction, oneTouchAction]);

  // Reposition camera only when viewMode changes (2D / ISO / 3D).
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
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
  }, [settings.viewMode]);

  const handleCanvasPointerMissed = (event: MouseEvent) => {
    if (controlsLocked) return;
    const target = event?.target as HTMLElement | null;
    if (
      target?.closest?.(
        'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]',
      )
    ) {
      return;
    }
    emit('starbloom:canvasmissed', { clientX: event?.clientX, clientY: event?.clientY });
  };

  return (
    // Shadow maps are intentionally disabled: no lights cast shadows in the starbloom,
    // avoiding unnecessary shadow map passes, depth buffers and shader variants
    // across large force-directed graphs.
    <>
      {videoStageMode && !isHeadless && (
        <div
          aria-hidden='true'
          className={
            isLightSurface
              ? 'pointer-events-none fixed inset-0 bg-slate-900/10'
              : 'pointer-events-none fixed inset-0 bg-black/45'
          }
        />
      )}
      <Canvas
        frameloop={canvasFrameloop}
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: false, antialias: true, powerPreference: 'high-performance' }}
        onPointerMissed={handleCanvasPointerMissed}
        {...props}
        style={
          videoStageMode
            ? {
                position: 'fixed',
                top: `${videoStageRect.top}px`,
                left: `${videoStageRect.left}px`,
                width: `${videoStageRect.width}px`,
                height: `${videoStageRect.height}px`,
                ...((props['style'] as React.CSSProperties) || {}),
              }
            : {
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                ...((props['style'] as React.CSSProperties) || {}),
              }
        }>
        <PerfProbe />
        <CameraViewportOffset
          viewMode={settings.viewMode}
          fov={settings.cameraFov}
          disabled={Boolean(videoStageMode)}
        />
        <color attach='background' args={[effectiveBackground]} />
        {settings.viewMode === '2d' ? (
          <Camera2D key='2d' position={[0, 0, 80]} zoom={20} />
        ) : settings.viewMode === 'isometric' ? (
          <Camera2D key='iso' position={[55, 45, 55]} zoom={20} />
        ) : (
          <Camera key='3d' fov={settings.cameraFov} />
        )}
        <directionalLight color={effectiveDirColor} intensity={effectiveDirIntensity} position={[5, 10, 5]} />
        <ambientLight color={effectiveAmbientColor} intensity={effectiveAmbientIntensity} />
        <pointLight position={[10, 10, 10]} color={currentTheme.point1} intensity={currentTheme.point1Intensity} />
        <pointLight position={[-10, 10, -10]} color={currentTheme.point2} intensity={currentTheme.point2Intensity} />
        <Preload all />
        <OrbitControls
          makeDefault
          ref={controlsRef}
          enabled={!isPanelResizing && !controlsLocked}
          enableRotate={is3D && !controlsLocked}
          enablePan={!controlsLocked}
          enableZoom={!controlsLocked}
          screenSpacePanning
          mouseButtons={{
            LEFT: leftMouseAction,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN,
          }}
          touches={{
            ONE: oneTouchAction,
            TWO: THREE.TOUCH.DOLLY_PAN,
          }}
          onStart={handleOrbitStart}
          onChange={handleOrbitChange}
        />
        <AdaptivePerformanceLoop />
        {settings.gridMode !== 'off' && settings.viewMode !== '2d' && (
          <ReferenceGrid mode={settings.gridMode} surfaceMode={surfaceMode} color={settings.gridColor} />
        )}
        {settings.showStars && settings.starCount > 0 && !isLightSurface && (
          <AdaptiveStars starCount={settings.starCount} starSize={settings.starSize} starSpeed={settings.starSpeed} />
        )}
        <SettingsContext.Provider value={settingsCtx}>{children}</SettingsContext.Provider>
      </Canvas>
    </>
  );
}
