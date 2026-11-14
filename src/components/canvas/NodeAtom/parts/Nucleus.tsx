import * as React from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

interface NucleusProps {
  material: THREE.Material;
  primaryColor: string;
  hovered?: boolean;
}

const sharedNucleusGeometry = new THREE.SphereGeometry(0.55, 16, 16);

export default function Nucleus({ material, hovered = false }: NucleusProps) {
  const meshRef = React.useRef<THREE.Mesh>(null);
  const { settings } = useSettings();

  useFrame(({ clock }) => {
    if (
      meshRef.current &&
      settings?.rotateOrbitals !== false &&
      getAdaptiveTier() === 0 &&
      !prefersReducedMotion()
    ) {
      const speed = hovered ? 2.0 : 1.2;
      const amplitude = hovered ? 0.14 : 0.08;
      const breath = 1 + Math.sin(clock.getElapsedTime() * speed) * amplitude;
      meshRef.current.scale.setScalar(breath);
    }
  });

  return <mesh ref={meshRef} geometry={sharedNucleusGeometry} material={material} />;
}
