import { useFrame } from '@react-three/fiber';
import { useRef, useEffect } from 'react';
import * as THREE from 'three';

export function useCameraLocal(groupRef: React.RefObject<THREE.Group>) {
  const cameraLocalZRef = useRef(0);
  const yawDegRef = useRef(0);
  const isRotatingRef = useRef(false);

  const invMatrixRef = useRef(new THREE.Matrix4());
  const prevYawRef = useRef<number>(0);
  const initializedRef = useRef(false);
  const frameCountRef = useRef(0);
  const rotationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMouseDownRef = useRef(false);

  // Track mouse interaction to only detect intentional user rotation
  useEffect(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;

    const handleMouseDown = () => {
      isMouseDownRef.current = true;
    };
    const handleMouseUp = () => {
      isMouseDownRef.current = false;
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mouseleave', () => {
      isMouseDownRef.current = false;
    });

    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mouseleave', () => {});
    };
  }, []);

  useFrame(({ camera }) => {
    if (!groupRef.current) return;

    invMatrixRef.current.copy(groupRef.current.matrixWorld).invert();
    const local = camera.position.clone().applyMatrix4(invMatrixRef.current);

    // Store values in refs - NO setState, NO re-renders
    cameraLocalZRef.current = local.z;
    const yaw = (Math.atan2(local.x, -local.z) * 180) / Math.PI;
    yawDegRef.current = yaw;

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

    // Only track rotation when user is actually dragging (mouse down)
    if (!isMouseDownRef.current) {
      return;
    }

    // Detect rotation start (velocity > threshold AND sustained)
    if (velocity > 1.0 && !isRotatingRef.current) {
      isRotatingRef.current = true;
      // console.log('🎥 Camera rotation STARTED');
    }

    // Clear previous timeout
    if (rotationTimeoutRef.current) {
      clearTimeout(rotationTimeoutRef.current);
    }

    // Detect rotation stop (velocity below threshold for 300ms)
    // Use higher threshold (0.3) to account for OrbitControls damping
    if (velocity < 0.3) {
      rotationTimeoutRef.current = setTimeout(() => {
        if (isRotatingRef.current) {
          isRotatingRef.current = false;
          // console.log('🛑 Camera rotation STOPPED');
        }
      }, 300);
    }
  });

  // Return latest values via refs - no React re-renders
  const cameraLocalZ = cameraLocalZRef.current;
  const yawDeg = yawDegRef.current;
  const isRotating = isRotatingRef.current;

  return { cameraLocalZ, yawDeg, isRotating };
}

export function getYawDeg(groupRef: React.RefObject<THREE.Group>, camera: THREE.Camera): number {
  if (!groupRef.current) return 0;
  const invMatrix = new THREE.Matrix4().copy(groupRef.current.matrixWorld).invert();
  const local = camera.position.clone().applyMatrix4(invMatrix);
  return (Math.atan2(local.x, -local.z) * 180) / Math.PI;
}
