import { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';
import * as THREE from 'three';

import Camera from './Camera';
import Camera2D from './Camera2D';
import ScreenshotCapture from './ScreenshotCapture';
import { unfreezePhysics, isProgrammaticCameraActive, setProgrammaticCamera } from './physicsControl';
import { useInteractions } from '@/context/InteractionContext';
import { useSettings, SettingsContext, ThemePreset } from '@/context/SettingsContext';
import type { CameraZoomDetail, GraphMetricsDetail } from '@/components/dom/StatusBar';
import type { CameraPanDetail } from '@/components/dom/Minimap';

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
    bg: '#0f172a',
    ambient: '#cbd5e1',
    ambientIntensity: 0.32,
    dirLight: '#f1f5f9',
    dirLightIntensity: 0.7,
    point1: '#94a3b8',
    point1Intensity: 0.4,
    point2: '#475569',
    point2Intensity: 0.25,
  },
};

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
  window.dispatchEvent(
    new CustomEvent('grove:cameraupdate', {
      detail: {
        camX: cam.position.x,
        camY: cam.position.y,
        camZ: cam.position.z,
        targetX: controls.target.x,
        targetY: controls.target.y,
        targetZ: controls.target.z,
        fov: isPersp ? perspCam.fov : 45,
        aspect: isPersp ? perspCam.aspect : 1.6,
      },
    }),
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

  // Snapshot initial camera state once controls mount (child effects run first)
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    writeSnapshot(controls, prevSnapshotRef.current!);
    hasPrevRef.current = true;
    window.dispatchEvent(
      new CustomEvent('grove:cameradistance', {
        detail: { distance: prevSnapshotRef.current!.distance },
      }),
    );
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
            window.dispatchEvent(
              new CustomEvent('grove:cameradistance', {
                detail: { distance: updatedDist },
              }),
            );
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
        window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));
        setProgrammaticCamera(true);
        try {
          controls.update();
          const updatedDist = controls.object.position.distanceTo(controls.target);
          window.dispatchEvent(
            new CustomEvent('grove:cameradistance', {
              detail: { distance: updatedDist },
            }),
          );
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

      window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));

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

    const handleMetrics = (event: Event) => {
      const detail = (event as CustomEvent<GraphMetricsDetail>).detail;
      if (detail?.fitDistance) {
        lastFitDistRef.current = detail.fitDistance;
      }
    };

    window.addEventListener('grove:camerazoom', handleCameraZoom);
    window.addEventListener('grove:graphmetrics', handleMetrics);
    window.addEventListener('grove:camerapan', handleCameraPan);
    return () => {
      window.removeEventListener('grove:camerazoom', handleCameraZoom);
      window.removeEventListener('grove:graphmetrics', handleMetrics);
      window.removeEventListener('grove:camerapan', handleCameraPan);
    };
  }, []);

  const handleOrbitStart = () => {
    if (!isProgrammaticCameraActive()) {
      window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));
    }
  };

  const handleOrbitChange = () => {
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
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: current.distance },
          }),
        );
        isUserInteraction = true;
      }
      if (current.target.distanceTo(prev.target) > EPS_DISTANCE) {
        markInteraction('move');
        isUserInteraction = true;
      }
      if (isUserInteraction) {
        window.dispatchEvent(new CustomEvent('grove:usercamerainteraction'));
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

  // Sincroniza configuração de controles entre modo 2D e 3D:
  // No 2D, clique com botão esquerdo arrasta a cena (PAN) em vez de rotação.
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
  }, [is3D]);

  // Sincroniza variável CSS global com a cor de fundo do tema
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--grove-theme-bg', currentTheme.bg);
    }
  }, [currentTheme.bg]);

  return (
    // Shadow maps are intentionally disabled: no lights cast shadows in the grove,
    // avoiding unnecessary shadow map passes, depth buffers and shader variants
    // across large force-directed graphs.
    <Canvas
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      {...props}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: 'calc(100vw - var(--grove-settings-width, 0px))',
        height: '100vh',
        ...((props['style'] as React.CSSProperties) || {}),
      }}
    >
      <ScreenshotCapture />
      <color attach='background' args={[currentTheme.bg]} />
      {settings.viewMode === '2d' ? (
        <Camera2D position={[0, 0, 25]} zoom={20} />
      ) : settings.viewMode === 'isometric' ? (
        <Camera2D position={[25, 25, 25]} zoom={20} />
      ) : (
        <Camera fov={settings.cameraFov} />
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
      {settings.starCount > 0 && (
        <Stars
          radius={300}
          depth={100}
          count={settings.starCount}
          factor={4}
          saturation={0}
          fade
          speed={settings.starSpeed}
        />
      )}
      <SettingsContext.Provider value={settingsCtx}>{children}</SettingsContext.Provider>
    </Canvas>
  );
}
