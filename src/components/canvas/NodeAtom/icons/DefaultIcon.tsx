import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';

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
  const glowTargetRef = useRef(0);
  const { settings } = useSettings();
  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe' || iconStyle === 'sandwich';

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.primary),
        wireframe: isWireframe,
        emissive: new THREE.Color(theme.primary),
        emissiveIntensity: 0.08,
        roughness: hq ? 0.35 : 0.9,
        metalness: hq ? 0.3 : 0,
      }),
    [theme.primary, isWireframe, hq],
  );

  useEffect(() => {
    material.wireframe = isWireframe;
    material.roughness = hq ? 0.35 : 0.9;
    material.metalness = hq ? 0.3 : 0;
    material.needsUpdate = true;
  }, [material, isWireframe, hq]);

  useFrame((_, delta) => {
    glowTargetRef.current = hovered || selected ? 0.65 : 0.08;
    material.emissiveIntensity = THREE.MathUtils.lerp(
      material.emissiveIntensity,
      glowTargetRef.current,
      Math.min(delta * 8, 1),
    );
    if (meshRef.current && settings?.rotateOrbitals !== false) {
      meshRef.current.rotation.y += delta * (hovered || selected ? 0.7 : 0.22);
    }
  });

  const numScale = typeof scale === 'number' ? scale : 1;
  const meshScale: [number, number, number] =
    iconStyle === 'flat' ? [numScale, numScale, numScale * 0.1] : [numScale, numScale, numScale];

  return (
    <mesh ref={meshRef} position={position} scale={meshScale} onClick={onClick}>
      <sphereGeometry args={[1.1, 20, 20]} />
      <primitive object={material} attach='material' />
    </mesh>
  );
}

export default DefaultIcon;
