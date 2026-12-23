import { useEffect, useRef, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import TimelineTree from '@/components/canvas/TimelineTree';
import HomeTree from '@/components/canvas/HomeTree';
import {
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_CAMERA_ELEVATION_RAD,
  DEFAULT_CAMERA_POSITION,
} from '@/components/canvas/Camera';
import {
  getLatestProjectFraming,
  resetVideoDiffPlayback,
  setProgrammaticCamera,
  setVirtualClockMode,
  startVideoProjectAssembly,
  stepVideoDiffPlayback,
  stepVideoProjectAssembly,
  stopVideoProjectAssembly,
  type ProjectFramingSnapshot,
} from '@/components/canvas/physicsControl';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import type { ProjectCameraPreset, VideoSource } from '@/lib/videoStudioTypes';

interface ControlsLike {
  target: THREE.Vector3;
  update: () => void;
}

const ORIGIN = new THREE.Vector3(0, 0, 0);

/**
 * Applies `dolly` or `topdown` camera poses using the real node-based framing
 * snapshot from `useTreeCamera`. When `preset === 'orbit'`, leaves the camera
 * untouched so native `HomeTree` + `useTreeCamera` drives the interactive view.
 */
export function applyProjectPresetPose(
  camera: THREE.Camera,
  controls: ControlsLike | null,
  preset: ProjectCameraPreset,
  progress: number,
  framing: Pick<ProjectFramingSnapshot, 'centerX' | 'centerY' | 'centerZ' | 'fitDistance'>,
): void {
  if (preset === 'orbit') {
    return;
  }

  const t = Math.max(0, Math.min(1, progress));
  const target = controls?.target ?? ORIGIN;
  const fitDist = Math.max(DEFAULT_CAMERA_DISTANCE, framing.fitDistance);

  setProgrammaticCamera(true);
  try {
    target.set(framing.centerX, framing.centerY, framing.centerZ);
    if (preset === 'dolly') {
      const radius = fitDist * (1.15 - t * 0.43);
      const angle = (t - 0.5) * 0.45;
      const horiz = Math.cos(DEFAULT_CAMERA_ELEVATION_RAD) * radius;
      camera.position.set(
        target.x + Math.sin(angle) * horiz,
        target.y + Math.sin(DEFAULT_CAMERA_ELEVATION_RAD) * radius,
        target.z + Math.cos(angle) * horiz,
      );
    } else {
      const angle = t * Math.PI * 1.2;
      const radius = fitDist * (1.05 - t * 0.14);
      const offset = radius * 0.2;
      camera.position.set(target.x + Math.sin(angle) * offset, target.y + radius, target.z + Math.cos(angle) * offset);
    }
    camera.lookAt(target);
    controls?.update();
  } finally {
    setProgrammaticCamera(false);
  }
}

function ProjectCameraDirector({ active, preset }: { active: boolean; preset: ProjectCameraPreset }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls as unknown as ControlsLike | null);
  const progressRef = useRef(0);
  const smoothedRef = useRef<{
    initialized: boolean;
    centerX: number;
    centerY: number;
    centerZ: number;
    fitDistance: number;
  }>({
    initialized: false,
    centerX: 0,
    centerY: 0,
    centerZ: 0,
    fitDistance: DEFAULT_CAMERA_DISTANCE,
  });

  useStarBloomEvent('starbloom:scandata', () => {
    smoothedRef.current.initialized = false;
  });

  useStarBloomEvent<{ active?: boolean; durationSec?: number; explicitDuration?: boolean }>(
    'starbloom:videorendermode',
    (detail) => {
      if (!active) return;
      smoothedRef.current.initialized = false;
      if (!detail?.active) {
        stopVideoProjectAssembly();
        return;
      }
      if (preset === 'orbit') {
        setProgrammaticCamera(true);
        try {
          controls?.target.copy(ORIGIN);
          camera.position.set(DEFAULT_CAMERA_POSITION[0], DEFAULT_CAMERA_POSITION[1], DEFAULT_CAMERA_POSITION[2]);
          camera.lookAt(controls?.target ?? ORIGIN);
          controls?.update();
        } finally {
          setProgrammaticCamera(false);
        }
        startVideoProjectAssembly(detail.explicitDuration ? detail.durationSec : undefined);
      }
    },
  );

  useStarBloomEvent<{ preset?: ProjectCameraPreset; progress?: number }>('starbloom:videoprojectcamera', (detail) => {
    if (!active || !detail || typeof detail.progress !== 'number') return;
    progressRef.current = detail.progress;
    const activePreset = detail.preset ?? preset;
    if (activePreset === 'orbit') return;

    const measured = getLatestProjectFraming();
    const state = smoothedRef.current;
    if (measured.ready) {
      if (!state.initialized) {
        state.centerX = measured.centerX;
        state.centerY = measured.centerY;
        state.centerZ = measured.centerZ;
        state.fitDistance = measured.fitDistance;
        state.initialized = true;
      } else {
        state.centerX += (measured.centerX - state.centerX) * 0.15;
        state.centerY += (measured.centerY - state.centerY) * 0.15;
        state.centerZ += (measured.centerZ - state.centerZ) * 0.15;
        state.fitDistance += (measured.fitDistance - state.fitDistance) * 0.15;
      }
    }
    applyProjectPresetPose(camera, controls, activePreset, detail.progress, state);
  });

  useEffect(() => {
    if (!active) return;
    if (preset === 'orbit') {
      setProgrammaticCamera(true);
      try {
        controls?.target.copy(ORIGIN);
        camera.position.set(DEFAULT_CAMERA_POSITION[0], DEFAULT_CAMERA_POSITION[1], DEFAULT_CAMERA_POSITION[2]);
        camera.lookAt(controls?.target ?? ORIGIN);
        controls?.update();
      } finally {
        setProgrammaticCamera(false);
      }
      startVideoProjectAssembly(undefined);
      return;
    }
    smoothedRef.current.initialized = false;
    const measured = getLatestProjectFraming();
    if (measured.ready) {
      smoothedRef.current.centerX = measured.centerX;
      smoothedRef.current.centerY = measured.centerY;
      smoothedRef.current.centerZ = measured.centerZ;
      smoothedRef.current.fitDistance = measured.fitDistance;
      smoothedRef.current.initialized = true;
    }
    applyProjectPresetPose(camera, controls, preset, progressRef.current, smoothedRef.current);
  }, [active, preset, camera, controls]);

  return null;
}

function VideoClockController({ source }: { source: VideoSource }) {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const clock = useThree((s) => s.clock);
  const setFrameloop = useThree((s) => s.setFrameloop);
  const advance = useThree((s) => s.advance);

  const isRenderingRef = useRef(false);
  const isPreparingRef = useRef(false);
  const virtualTimeSecRef = useRef(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSettleTimer = () => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  const lockClockForManualStep = () => {
    // Stop THREE.Clock so R3F's getDelta() in frameloop="never" cannot mix seconds into oldTime (ms).
    clock.autoStart = false;
    clock.stop();
  };

  const restoreLiveClock = () => {
    clock.autoStart = true;
    clock.start();
  };

  const paintStaticOnce = useRef(() => {});
  paintStaticOnce.current = () => {
    requestAnimationFrame(() => {
      if (isRenderingRef.current) return;
      setFrameloop('never');
      lockClockForManualStep();
      advance(clock.elapsedTime + 0.0001);
    });
  };

  // Start in static locked frameloop and always restore 'always' when leaving /video
  useEffect(() => {
    setFrameloop('never');
    clock.autoStart = false;
    clock.stop();
    requestAnimationFrame(() => {
      if (isRenderingRef.current || isPreparingRef.current) return;
      clock.autoStart = false;
      clock.stop();
      advance(clock.elapsedTime + 0.0001);
    });
    return () => {
      clearSettleTimer();
      setVirtualClockMode(false);
      clock.autoStart = true;
      clock.start();
      setFrameloop('always');
    };
  }, [setFrameloop, advance, clock]);

  useEffect(() => {
    setVirtualClockMode(isRenderingRef.current || source === 'diff');
  }, [source]);

  useEffect(() => {
    if (isRenderingRef.current || isPreparingRef.current) return;
    paintStaticOnce.current();
  }, [size.width, size.height]);

  useStarBloomEvent<{ active?: boolean }>('starbloom:videorendermode', (detail) => {
    const active = Boolean(detail?.active);
    isRenderingRef.current = active;
    setVirtualClockMode(active || source === 'diff');
    lockClockForManualStep();
    virtualTimeSecRef.current = clock.elapsedTime;
    clearSettleTimer();
    setFrameloop('never');
    if (active) {
      resetVideoDiffPlayback();
    } else if (!isPreparingRef.current) {
      paintStaticOnce.current();
    }
  });

  useStarBloomEvent<{ preparing?: boolean }>('starbloom:timelinebaseline', (detail) => {
    const preparing = Boolean(detail?.preparing);
    isPreparingRef.current = preparing;
    if (isRenderingRef.current) return;
    clearSettleTimer();
    if (preparing) {
      restoreLiveClock();
      setFrameloop('always');
    } else {
      paintStaticOnce.current();
    }
  });

  useStarBloomEvent<{ status?: string }>('starbloom:timelinescan', (detail) => {
    if (isRenderingRef.current || isPreparingRef.current) return;
    if (detail?.status === 'ready') {
      paintStaticOnce.current();
    }
  });

  // Hold HomeTree statically at Frame 0 when switching to Project/Diff while idle
  useStarBloomEvent('starbloom:scandata', () => {
    if (isRenderingRef.current || (source !== 'project' && source !== 'diff')) return;
    clearSettleTimer();
    setFrameloop('never');
    lockClockForManualStep();
    startVideoProjectAssembly(undefined);
    paintStaticOnce.current();
  });

  useStarBloomEvent('starbloom:videoprojectcamera', () => {
    if (!isRenderingRef.current) {
      paintStaticOnce.current();
    }
  });

  useStarBloomEvent<{ dtSec?: number; onRendered?: (canvas: HTMLCanvasElement) => void }>(
    'starbloom:videostepframe',
    (detail) => {
      const dtSec = Math.max(0.0001, detail?.dtSec ?? 1 / 60);
      if (isRenderingRef.current) {
        if (source === 'project' || source === 'diff') {
          stepVideoProjectAssembly(dtSec);
        }
        stepVideoDiffPlayback(dtSec);
      }
      lockClockForManualStep();
      clock.elapsedTime = virtualTimeSecRef.current;
      virtualTimeSecRef.current += dtSec;
      advance(virtualTimeSecRef.current);
      detail?.onRendered?.(gl.domElement);
    },
  );

  // Subtle idle guard so nothing spins when frozen
  useFrame(() => {});

  return null;
}

/**
 * Canvas switcher for `/video`, hosting either the static-until-rendered Project bloom
 * (`HomeTree`) or the Timeline (`TimelineTree`) under deterministic clock stepping.
 */
export function VideoCanvas() {
  const [source, setSource] = useState<VideoSource>('timeline');
  const [preset, setPreset] = useState<ProjectCameraPreset>('orbit');
  const [isRendering, setIsRendering] = useState(false);

  useStarBloomEvent<{ active?: boolean }>('starbloom:videorendermode', (detail) => {
    setIsRendering(Boolean(detail?.active));
  });

  useStarBloomEvent<{ source?: VideoSource; preset?: ProjectCameraPreset }>('starbloom:videosource', (detail) => {
    if (detail?.source === 'project' || detail?.source === 'timeline' || detail?.source === 'diff') {
      setSource(detail.source);
    }
    if (detail?.preset) {
      setPreset(detail.preset);
    }
  });

  useEffect(() => {
    emit('starbloom:videorequest');
  }, []);

  const isTreeMode = source === 'project' || source === 'diff';

  return (
    <>
      <VideoClockController source={source} />
      <ProjectCameraDirector active={isTreeMode} preset={preset} />
      {isTreeMode ? (
        <group visible={isRendering}>
          <HomeTree />
        </group>
      ) : (
        <TimelineTree />
      )}
    </>
  );
}

export default VideoCanvas;
