import * as React from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface NucleusProps {
  material: THREE.Material;
  primaryColor: string;
  hovered?: boolean;
}

export default function Nucleus({ material, primaryColor, hovered = false }: NucleusProps) {
  const meshRef = React.useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const speed = hovered ? 2.0 : 1.2;
      const amplitude = hovered ? 0.14 : 0.08;
      const breath = 1 + Math.sin(clock.getElapsedTime() * speed) * amplitude;
      meshRef.current.scale.setScalar(breath);
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.55, 64, 64]} />
      <primitive object={material} attach='material' />
    </mesh>
  );
}
