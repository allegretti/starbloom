import { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';
import * as THREE from 'three';

import Camera from './Camera';
import { useInteractions } from '@/context/InteractionContext';
import { useSettings } from '@/context/SettingsContext';
import { unfreezePhysics, isProgrammaticCameraActive, setProgrammaticCamera } from './physicsControl';
import type { CameraZoomDetail, GraphMetricsDetail } from '@/components/dom/StatusBar';

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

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
  out.distance = controls.object.position.distanceTo(controls.target);
  out.target.copy(controls.target);
}

export default function Scene({ children, ...props }: SceneProps) {
  const { settings } = useSettings();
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
  }, []);

  // Listen to zoom controls dispatched from StatusBar
  useEffect(() => {
    const handleCameraZoom = (event: Event) => {
      const controls = controlsRef.current;
      if (!controls) return;
      const detail = (event as CustomEvent<CameraZoomDetail>).detail;
      if (!detail) return;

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
        setProgrammaticCamera(true);
        try {
          controls.update();
          const updatedDist = controls.object.position.distanceTo(controls.target);
          window.dispatchEvent(
            new CustomEvent('grove:cameradistance', {
              detail: { distance: updatedDist },
            }),
          );
        } finally {
          setProgrammaticCamera(false);
        }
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
    return () => {
      window.removeEventListener('grove:camerazoom', handleCameraZoom);
      window.removeEventListener('grove:graphmetrics', handleMetrics);
    };
  }, []);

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
      if (Math.abs(current.azimuth - prev.azimuth) > EPS_ANGLE || Math.abs(current.polar - prev.polar) > EPS_ANGLE) {
        markInteraction('rotate');
      }
      if (Math.abs(current.distance - prev.distance) > EPS_DISTANCE) {
        markInteraction('zoom');
        window.dispatchEvent(
          new CustomEvent('grove:cameradistance', {
            detail: { distance: current.distance },
          }),
        );
      }
      if (current.target.distanceTo(prev.target) > EPS_DISTANCE) {
        markInteraction('move');
      }
    }

    // Swap buffers: the freshly written one becomes "previous" for next time.
    prevSnapshotRef.current = current;
    currentSnapshotRef.current = prev;
    hasPrevRef.current = true;
  };

  return (
    // Shadow maps are intentionally disabled: no lights cast shadows in the grove,
    // avoiding unnecessary shadow map passes, depth buffers and shader variants
    // across large force-directed graphs.
    <Canvas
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
      <Camera {...props} fov={settings.cameraFov} />
      <directionalLight intensity={0.5} position={[5, 10, 5]} />
      <ambientLight intensity={0.1} />
      <pointLight position={[10, 10, 10]} intensity={0.3} />
      <pointLight position={[-10, 10, -10]} intensity={0.2} />
      <Preload all />
      <OrbitControls makeDefault ref={controlsRef} onChange={handleOrbitChange} />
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
      {children}
    </Canvas>
  );
}
