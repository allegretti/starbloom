import { useFrame } from '@react-three/fiber';
import { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';

export function useCameraLocal(
  groupRef: React.RefObject<THREE.Group>
): { cameraLocalZ: number; yawDeg: number } {
  const [cameraLocalZ, setCameraLocalZ] = useState(0);
  const [yawDeg, setYawDeg] = useState(0);
  const invMatrixRef = useRef(new THREE.Matrix4());

  useFrame(({ camera }) => {
    if (!groupRef.current) return;

    invMatrixRef.current.copy(groupRef.current.matrixWorld).invert();
    const local = camera.position.clone().applyMatrix4(invMatrixRef.current);
    
    setCameraLocalZ(local.z);
    const yaw = Math.atan2(local.x, -local.z) * 180 / Math.PI;
    setYawDeg(yaw);
  });

  return { cameraLocalZ, yawDeg };
}

export function getYawDeg(groupRef: React.RefObject<THREE.Group>, camera: THREE.Camera): number {
  if (!groupRef.current) return 0;
  const invMatrix = new THREE.Matrix4().copy(groupRef.current.matrixWorld).invert();
  const local = camera.position.clone().applyMatrix4(invMatrix);
  return Math.atan2(local.x, -local.z) * 180 / Math.PI;
}