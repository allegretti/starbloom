import { useEffect, useRef, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import TimelineTree from '@/components/canvas/TimelineTree';
import HomeTree from '@/components/canvas/HomeTree';
import { setProgrammaticCamera } from '@/components/canvas/physicsControl';
import { useStarBloomEvent } from '@/lib/starbloomEvents';
import type { ProjectCameraPreset, VideoSource } from '@/lib/videoStudioTypes';

interface ControlsLike {
  target: THREE.Vector3;
  update: () => void;
}

const ORIGIN = new THREE.Vector3(0, 0, 0);

function applyProjectPresetPose(
  camera: THREE.Camera,
  controls: ControlsLike | null,
  preset: ProjectCameraPreset,
  progress: number,
) {
  const t = Math.max(0, Math.min(1, progress));
  const target = controls?.target ?? ORIGIN;

  setProgrammaticCamera(true);
  try {
    if (preset === 'orbit') {
      const angle = t * Math.PI * 2;
      const radius = 24;
      camera.position.set(
        target.x + Math.sin(angle) * radius,
        target.y + 4.5 + Math.sin(t * Math.PI * 2) * 1.5,
        target.z + Math.cos(angle) * radius,
      );
    } else if (preset === 'dolly') {
      const radius = 34 - t * 18;
      const angle = (t - 0.5) * 0.45;
      camera.position.set(
        target.x + Math.sin(angle) * radius,
        target.y + 5.5 - t * 2,
        target.z + Math.cos(angle) * radius,
      );
    } else {
      const angle = t * Math.PI * 1.2;
      const radius = 28 - t * 4;
      camera.position.set(target.x + Math.sin(angle) * 6, target.y + radius, target.z + Math.cos(angle) * 6);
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

  useStarBloomEvent<{ preset?: ProjectCameraPreset; progress?: number }>('starbloom:videoprojectcamera', (detail) => {
    if (!active || !detail || typeof detail.progress !== 'number') return;
    progressRef.current = detail.progress;
    applyProjectPresetPose(camera, controls, detail.preset ?? preset, detail.progress);
  });

  useEffect(() => {
    if (!active) return;
    applyProjectPresetPose(camera, controls, preset, progressRef.current);
  }, [active, preset, camera, controls]);

  return null;
}

function VideoClockController({ source }: { source: VideoSource }) {
  const gl = useThree((s) => s.gl);
  const clock = useThree((s) => s.clock);
  const setFrameloop = useThree((s) => s.setFrameloop);
  const advance = useThree((s) => s.advance);

  const isRenderingRef = useRef(false);
  const isPreparingRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSettleTimer = () => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  const paintStaticOnce = useRef(() => {});
  paintStaticOnce.current = () => {
    requestAnimationFrame(() => {
      if (isRenderingRef.current) return;
      setFrameloop('never');
      advance(clock.elapsedTime + 0.0001);
    });
  };

  // Start in static locked frameloop and always restore 'always' when leaving /video
  useEffect(() => {
    setFrameloop('never');
    requestAnimationFrame(() => {
      advance(clock.elapsedTime + 0.0001);
    });
    return () => {
      clearSettleTimer();
      setFrameloop('always');
    };
  }, [setFrameloop, advance, clock]);

  useStarBloomEvent<{ active?: boolean }>('starbloom:videorendermode', (detail) => {
    const active = Boolean(detail?.active);
    isRenderingRef.current = active;
    clearSettleTimer();
    setFrameloop('never');
    if (!active && !isPreparingRef.current) {
      paintStaticOnce.current();
    }
  });

  useStarBloomEvent<{ preparing?: boolean }>('starbloom:timelinebaseline', (detail) => {
    const preparing = Boolean(detail?.preparing);
    isPreparingRef.current = preparing;
    if (isRenderingRef.current) return;
    clearSettleTimer();
    if (preparing) {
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

  // Allow HomeTree initial layout burst when switching to Project while idle, then freeze statically
  useStarBloomEvent('starbloom:scandata', () => {
    if (isRenderingRef.current || source !== 'project') return;
    clearSettleTimer();
    setFrameloop('always');
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      if (!isRenderingRef.current) {
        paintStaticOnce.current();
      }
    }, 900);
  });

  useStarBloomEvent('starbloom:videoprojectcamera', () => {
    if (!isRenderingRef.current) {
      paintStaticOnce.current();
    }
  });

  useStarBloomEvent<{ dtSec?: number; onRendered?: (canvas: HTMLCanvasElement) => void }>(
    'starbloom:videostepframe',
    (detail) => {
      setFrameloop('never');
      const dtSec = Math.max(0.0001, detail?.dtSec ?? 1 / 60);
      advance(clock.elapsedTime + dtSec);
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

  useStarBloomEvent<{ source?: VideoSource; preset?: ProjectCameraPreset }>('starbloom:videosource', (detail) => {
    if (detail?.source === 'project' || detail?.source === 'timeline') {
      setSource(detail.source);
    }
    if (detail?.preset) {
      setPreset(detail.preset);
    }
  });

  return (
    <>
      <VideoClockController source={source} />
      <ProjectCameraDirector active={source === 'project'} preset={preset} />
      {source === 'project' ? <HomeTree /> : <TimelineTree />}
    </>
  );
}

export default VideoCanvas;
