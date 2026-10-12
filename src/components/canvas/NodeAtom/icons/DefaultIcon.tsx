import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

export function DefaultIcon({ theme, position = [0, 0, 0], scale = 1, onClick, hovered = false }: IconComponentProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowTargetRef = useRef(0);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.primary),
        wireframe: true,
        emissive: new THREE.Color(theme.primary),
        emissiveIntensity: 0,
        roughness: 1,
        metalness: 0,
      }),
    [theme.primary],
  );

  useFrame((_, delta) => {
    glowTargetRef.current = hovered ? 0.6 : 0;
    material.emissiveIntensity = THREE.MathUtils.lerp(
      material.emissiveIntensity,
      glowTargetRef.current,
      Math.min(delta * 8, 1),
    );
  });

  return (
    <mesh ref={meshRef} position={position} scale={scale} onClick={onClick}>
      <sphereGeometry args={[1.1, 24, 24]} />
      <primitive object={material} attach='material' />
    </mesh>
  );
}

export default DefaultIcon;
