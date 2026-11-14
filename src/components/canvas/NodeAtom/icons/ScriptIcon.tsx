import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

const PAGES = 0xf5f0e0;
const SPINE_GOLD = 0xc9a84c;

const pagesMat = new THREE.MeshStandardMaterial({ color: PAGES, roughness: 0.95, metalness: 0 });
const spineMat = new THREE.MeshStandardMaterial({ color: SPINE_GOLD, roughness: 0.4, metalness: 0.3 });
const coverGeo = new THREE.BoxGeometry(2.8, 0.45, 2.0);
const pagesGeo = new THREE.BoxGeometry(2.5, 0.55, 1.85);
const spineGeo = new THREE.BoxGeometry(0.15, 0.85, 2.0);
const coverMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getCoverMaterial(primary: string) {
  let mat = coverMatCache.get(primary);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(primary), roughness: 0.8, metalness: 0 });
    coverMatCache.set(primary, mat);
  }
  return mat;
}

export function ScriptIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { settings } = useSettings();
  const coverMat = useMemo(() => getCoverMaterial(theme.primary), [theme.primary]);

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
    <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
      <mesh geometry={coverGeo} material={coverMat} />
      <mesh geometry={pagesGeo} material={pagesMat} position={[0.07, 0, 0]} />
      <mesh geometry={spineGeo} material={spineMat} position={[-1.1, 0, 0]} />
    </group>
  );
}

export default ScriptIcon;
