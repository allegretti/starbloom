import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getOrCreateMaterials } from './materials/factory';

function createAlignedTetrahedronGeometry(radius = 1.35) {
  const geom = new THREE.TetrahedronGeometry(radius, 0);
  // Rotate so apex (1, 1, 1) points straight UP along +Y
  const apex = new THREE.Vector3(1, 1, 1).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(apex, up);
  geom.applyQuaternion(q);

  // Rotate around Y so the front base edge is aligned horizontally with the label plate (X axis)
  geom.rotateY((75 * Math.PI) / 180);

  // Center geometry vertically so base and apex are balanced around (0, 0, 0)
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

// Shared module-level geometries for zero-allocation rendering across thousands of nodes
export const sharedTetrahedronGeometry = createAlignedTetrahedronGeometry(1.35);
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
      if (isCube) {
        meshRef.current.rotation.y += delta * (hovered || selected ? 0.9 : 0.32);
        meshRef.current.rotation.x += delta * (hovered || selected ? 0.5 : 0.18);
      }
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
      {...(onClick ? { onClick } : undefined)}
    />
  );
}

export default MinimalNodeIcon;
