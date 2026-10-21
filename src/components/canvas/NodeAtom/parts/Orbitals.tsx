import * as React from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSettings } from '@/context/SettingsContext';

interface OrbitalsProps {
  material: THREE.Material;
  primaryColor: string;
  hovered?: boolean;
  diffState?: 'added' | 'removed' | 'modified' | 'unchanged';
}

export default function Orbitals({ material, primaryColor, hovered = false, diffState }: OrbitalsProps) {
  const { settings } = useSettings();
  const ring1Ref = React.useRef<THREE.Mesh>(null);
  const ring2Ref = React.useRef<THREE.Mesh>(null);
  const ring3Ref = React.useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (settings.rotateOrbitals === false) return;
    const isSpeedUp = diffState === 'modified' || hovered;
    const speed = isSpeedUp ? 1.0 : 0.3;
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * speed;
    if (ring2Ref.current) ring2Ref.current.rotation.z += delta * speed;
    if (ring3Ref.current) ring3Ref.current.rotation.z += delta * speed;
  });

  return (
    <>
      <group rotation={[0, 0, Math.PI / 2]}>
        <mesh ref={ring1Ref} scale={[1, 0.4, 1]}>
          <torusGeometry args={[3, 0.15, 16, 128]} />
          <primitive object={material} attach='material' />
        </mesh>
      </group>
      <group rotation={[Math.PI / 4, Math.PI / 8, 0]}>
        <mesh ref={ring2Ref} scale={[1, 0.4, 1]}>
          <torusGeometry args={[3, 0.15, 16, 128]} />
          <primitive object={material} attach='material' />
        </mesh>
      </group>
      <group rotation={[0, Math.PI / 4, -Math.PI / 8]}>
        <mesh ref={ring3Ref} scale={[1, 0.4, 1]}>
          <torusGeometry args={[3, 0.15, 16, 128]} />
          <primitive object={material} attach='material' />
        </mesh>
      </group>
    </>
  );
}
