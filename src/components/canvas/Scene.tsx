import { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';
import * as THREE from 'three';

import Camera from './Camera';
import { useInteractions } from '@/context/InteractionContext';
import { unfreezePhysics } from './physicsControl';

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

const EPS_ANGLE = 0.001;
const EPS_DISTANCE = 0.01;

interface ControlsSnapshot {
  azimuth: number;
  polar: number;
  distance: number;
  target: THREE.Vector3;
}

function snapshotControls(controls: OrbitControlsRef): ControlsSnapshot {
  return {
    azimuth: controls.getAzimuthalAngle(),
    polar: controls.getPolarAngle(),
    distance: controls.object.position.distanceTo(controls.target),
    target: controls.target.clone(),
  };
}

export default function Scene({ children, ...props }: SceneProps) {
  const controlsRef = useRef<OrbitControlsRef>(null);
  const prevSnapshotRef = useRef<ControlsSnapshot | null>(null);
  const { markInteraction } = useInteractions();

  // Snapshot initial camera state once controls mount (child effects run first)
  useEffect(() => {
    const controls = controlsRef.current;
    if (controls) prevSnapshotRef.current = snapshotControls(controls);
  }, []);

  const handleOrbitChange = () => {
    const controls = controlsRef.current;
    if (!controls) return;

    // Wake the force layout if it auto-froze while settled
    unfreezePhysics();

    const current = snapshotControls(controls);
    const prev = prevSnapshotRef.current;
    if (prev) {
      if (Math.abs(current.azimuth - prev.azimuth) > EPS_ANGLE || Math.abs(current.polar - prev.polar) > EPS_ANGLE) {
        markInteraction('rotate');
      }
      if (Math.abs(current.distance - prev.distance) > EPS_DISTANCE) {
        markInteraction('zoom');
      }
      if (current.target.distanceTo(prev.target) > EPS_DISTANCE) {
        markInteraction('move');
      }
    }
    prevSnapshotRef.current = current;
  };

  return (
    <Canvas shadows {...props}>
      <Camera {...props} />
      <directionalLight intensity={0.5} position={[5, 10, 5]} />
      <ambientLight intensity={0.1} />
      <pointLight position={[10, 10, 10]} intensity={0.3} />
      <pointLight position={[-10, 10, -10]} intensity={0.2} />
      <Preload all />
      <OrbitControls ref={controlsRef} onChange={handleOrbitChange} />
      <Stars radius={100} depth={50} count={750} factor={4} saturation={0} fade speed={0.5} />
      {children}
    </Canvas>
  );
}
