import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';

const sharedDefaultSphereGeometry = new THREE.SphereGeometry(1.1, 20, 20);
const defaultMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

function getDefaultMaterial(primary: string, isWireframe: boolean, hq: boolean, active: boolean) {
  const key = `${primary}|${isWireframe ? 1 : 0}|${hq ? 1 : 0}|${active ? 1 : 0}`;
  let mat = defaultMaterialCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primary),
      wireframe: isWireframe,
      emissive: new THREE.Color(primary),
      emissiveIntensity: active ? 0.65 : 0.08,
      roughness: hq ? 0.35 : 0.9,
      metalness: hq ? 0.3 : 0,
    });
    defaultMaterialCache.set(key, mat);
  }
  return mat;
}

export function DefaultIcon({
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  hovered = false,
  selected = false,
  iconStyle = 'sandwich',
}: IconComponentProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { settings } = useSettings();
  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe' || iconStyle === 'sandwich';
  const isActive = Boolean(hovered || selected);

  const material = useMemo(
    () => getDefaultMaterial(theme.primary, isWireframe, hq, isActive),
    [theme.primary, isWireframe, hq, isActive],
  );

  useFrame((_, delta) => {
    if (meshRef.current && settings?.rotateOrbitals !== false) {
      meshRef.current.rotation.y += delta * (isActive ? 0.24 : 0.08);
    }
  });

  const numScale = typeof scale === 'number' ? scale : 1;
  const meshScale: [number, number, number] =
    iconStyle === 'flat' ? [numScale, numScale, numScale * 0.1] : [numScale, numScale, numScale];

  return (
    <mesh
      ref={meshRef}
      geometry={sharedDefaultSphereGeometry}
      material={material}
      position={position}
      scale={meshScale}
      {...(onClick ? { onClick } : undefined)}
    />
  );
}

export default DefaultIcon;
