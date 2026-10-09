import { useFrame } from '@react-three/fiber';
import { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';

export function useCameraLocal(
  groupRef: React.RefObject<THREE.Group>
): { cameraLocalZ: number; yawDeg: number; isRotating: boolean } {
  const [cameraLocalZ, setCameraLocalZ] = useState(0);
  const [yawDeg, setYawDeg] = useState(0);
  const [isRotating, setIsRotating] = useState(false);
  const invMatrixRef = useRef(new THREE.Matrix4());
  const prevYawRef = useRef<number>(0);
  const initializedRef = useRef(false);
  const frameCountRef = useRef(0);
  const rotationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useFrame(({ camera }) => {
    if (!groupRef.current) return;

    invMatrixRef.current.copy(groupRef.current.matrixWorld).invert();
    const local = camera.position.clone().applyMatrix4(invMatrixRef.current);
    
    setCameraLocalZ(local.z);
    const yaw = Math.atan2(local.x, -local.z) * 180 / Math.PI;
    setYawDeg(yaw);

    frameCountRef.current += 1;

    // Skip first 30 frames to let OrbitControls stabilize completely
    if (frameCountRef.current < 30) {
      return;
    }

    // Initialize prevYawRef on first valid frame after stabilization
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevYawRef.current = yaw;
      return;
    }

    // Calculate rotation velocity - prevYawRef is guaranteed to be set after initialization
    const velocity = Math.abs(yaw - prevYawRef.current);
    prevYawRef.current = yaw;

    // Detect rotation start (velocity > threshold AND sustained)
    const isReallyRotating = velocity > 0.03 && !isRotating;
    if (isReallyRotating) {
      setIsRotating(true);
      console.log('🎥 Camera rotation STARTED');
    }

    // Detect rotation stop (velocity <= threshold AND sustained)
    const isReallyStopped = velocity < 0.03 && isRotating;
    if (isReallyStopped) {
      setIsRotating(false);
      console.log('🎥 Camera rotation STOPPED');
    }
  });

  return { cameraLocalZ, yawDeg, isRotating };
}

export function getYawDeg(groupRef: React.RefObject<THREE.Group>, camera: THREE.Camera): number {
  if (!groupRef.current) return 0;
  const invMatrix = new THREE.Matrix4().copy(groupRef.current.matrixWorld).invert();
  const local = camera.position.clone().applyMatrix4(invMatrix);
  return Math.atan2(local.x, -local.z) * 180 / Math.PI;
}
