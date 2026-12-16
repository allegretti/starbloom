import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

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

const minimalMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getMinimalMaterial(primary: string, wireframe: boolean, hq: boolean, active: boolean) {
  const key = `${primary}|${wireframe ? 1 : 0}|${hq ? 1 : 0}|${active ? 1 : 0}`;
  let mat = minimalMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: hq ? 0.35 : 0.95,
      metalness: hq ? 0.25 : 0,
      wireframe,
      emissive: new THREE.Color(primary),
      emissiveIntensity: active ? 0.65 : 0.08,
    });
    minimalMatCache.set(key, mat);
  }
  return mat;
}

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
  const { settings } = useSettings();
  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe';
  const isCube = iconStyle === 'cube';
  const active = hovered || selected;

  const material = useMemo(
    () => getMinimalMaterial(theme.primary, isWireframe, hq, active),
    [theme.primary, isWireframe, hq, active],
  );

  useFrame((_, delta) => {
    if (
      meshRef.current &&
      isCube &&
      settings?.rotateOrbitals !== false &&
      getAdaptiveTier() === 0 &&
      !prefersReducedMotion()
    ) {
      meshRef.current.rotation.y += delta * (active ? 0.3 : 0.11);
      meshRef.current.rotation.x += delta * (active ? 0.17 : 0.06);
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
