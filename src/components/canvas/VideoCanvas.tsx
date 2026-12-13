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
      // topdown flyover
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
  const playingPreviewRef = useRef(false);
  const progressRef = useRef(0);

  useStarBloomEvent<{ playing?: boolean }>('starbloom:videoprojectplay', (detail) => {
    playingPreviewRef.current = Boolean(detail?.playing);
  });

  useStarBloomEvent<{ preset?: ProjectCameraPreset; progress?: number }>('starbloom:videoprojectcamera', (detail) => {
    if (!active || !detail || typeof detail.progress !== 'number') return;
    progressRef.current = detail.progress;
    applyProjectPresetPose(camera, controls, detail.preset ?? preset, detail.progress);
  });

  useEffect(() => {
    if (!active) return;
    applyProjectPresetPose(camera, controls, preset, progressRef.current);
  }, [active, preset, camera, controls]);

  useFrame((_, delta) => {
    if (!active || !playingPreviewRef.current) return;
    progressRef.current = (progressRef.current + delta * 0.06) % 1;
    applyProjectPresetPose(camera, controls, preset, progressRef.current);
  });

  return null;
}

/**
 * Canvas switcher for `/video`, seamlessly hosting either the interactive Project bloom
 * (`HomeTree`) or the chronological Git replay (`TimelineTree`) inside the persistent Scene.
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
      <ProjectCameraDirector active={source === 'project'} preset={preset} />
      {source === 'project' ? <HomeTree /> : <TimelineTree />}
    </>
  );
}

export default VideoCanvas;
