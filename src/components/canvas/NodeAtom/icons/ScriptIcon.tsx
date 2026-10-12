import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

const PAGES = 0xf5f0e0;
const SPINE_GOLD = 0xc9a84c;

export function ScriptIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);

  const coverMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.primary), roughness: 0.8, metalness: 0 }),
    [theme.primary],
  );
  const pagesMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAGES, roughness: 0.95, metalness: 0 }), []);
  const spineMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: SPINE_GOLD, roughness: 0.4, metalness: 0.3 }),
    [],
  );

  const coverGeo = useMemo(() => new THREE.BoxGeometry(2.8, 0.45, 2.0), []);
  const pagesGeo = useMemo(() => new THREE.BoxGeometry(2.5, 0.55, 1.85), []);
  const spineGeo = useMemo(() => new THREE.BoxGeometry(0.15, 0.85, 2.0), []);

  useFrame((_, delta) => {
    if (groupRef.current) {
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
