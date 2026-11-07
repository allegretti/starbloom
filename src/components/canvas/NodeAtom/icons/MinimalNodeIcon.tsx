import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getOrCreateMaterials } from './materials/factory';

// Shared module-level geometries for zero-allocation rendering across thousands of nodes
export const sharedTetrahedronGeometry = new THREE.TetrahedronGeometry(1.35, 0);
export const sharedCubeGeometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);

export function MinimalNodeIcon({
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  hovered = false,
  selected = false,
  iconStyle = 'tetrahedron',
}: IconComponentProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowTargetRef = useRef(0.08);
  const { settings } = useSettings();
  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe';
  const isCube = iconStyle === 'cube';

  const materials = useMemo(() => getOrCreateMaterials(theme, hq), [theme, hq]);
  const material = materials.primaryMaterial;

  useEffect(() => {
    material.wireframe = isWireframe;
    material.needsUpdate = true;
  }, [material, isWireframe]);

  useFrame((_, delta) => {
    glowTargetRef.current = hovered || selected ? 0.65 : 0.08;
    material.emissiveIntensity = THREE.MathUtils.lerp(
      material.emissiveIntensity,
      glowTargetRef.current,
      Math.min(delta * 8, 1),
    );

    if (meshRef.current && settings?.rotateOrbitals !== false) {
      meshRef.current.rotation.y += delta * (hovered || selected ? 0.9 : 0.32);
      meshRef.current.rotation.x += delta * (hovered || selected ? 0.5 : 0.18);
    }
  });

  const numScale = typeof scale === 'number' ? scale : 1;
  const geometry = isCube ? sharedCubeGeometry : sharedTetrahedronGeometry;

  return (
    <mesh
      ref={meshRef}
      position={position}
      scale={numScale}
      geometry={geometry}
      material={material}
      onClick={onClick}
    />
  );
}

export default MinimalNodeIcon;

