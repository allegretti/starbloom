import { Text, Box, Billboard } from '@react-three/drei';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface FrontPlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
  opacity?: number;
}

export default function FrontPlate({ material, label, position = [2, -2, 1.75], opacity = 1 }: FrontPlateProps) {
  const textRef = useRef<THREE.Mesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);

  useFrame(() => {
    if (material && material instanceof THREE.Material) {
      material.opacity = opacity;
      material.needsUpdate = true;
    }
  });

  return (
    <group position={position}>
      <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
        <Text color='white' anchorX='center' anchorY='middle'>
          {label}
        </Text>
        <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]} material={material} />
      </Billboard>
    </group>
  );
}
