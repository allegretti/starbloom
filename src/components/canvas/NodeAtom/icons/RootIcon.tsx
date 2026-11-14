import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

const CUBE_SIZE = 2.4;
const bodyMat = new THREE.MeshStandardMaterial({
  color: '#FFFFFF',
  roughness: 0.35,
  metalness: 0.05,
});
const edgeMat = new THREE.LineBasicMaterial({ color: '#94A3B8' });
const bodyGeo = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
const edgeGeo = new THREE.EdgesGeometry(bodyGeo);

export function RootIcon({ position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { settings } = useSettings();

  useFrame((_, delta) => {
    if (
      groupRef.current &&
      settings?.rotateOrbitals !== false &&
      getAdaptiveTier() === 0 &&
      !prefersReducedMotion()
    ) {
      groupRef.current.rotation.y += delta * 0.3;
      groupRef.current.rotation.x += delta * 0.15;
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale} {...(onClick ? { onClick } : undefined)}>
      <mesh geometry={bodyGeo} material={bodyMat} />
      <lineSegments geometry={edgeGeo} material={edgeMat} />
    </group>
  );
}

export default RootIcon;
