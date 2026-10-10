import { Text, Box, Billboard } from '@react-three/drei';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
  opacity?: number;
}

export default function Plate({ material, label, position = [0, 0, 0], opacity = 1 }: PlateProps) {
  const textRef = useRef<THREE.Mesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);

  useFrame(() => {
    // Sync text material opacity
    if (textRef.current && textRef.current.material instanceof THREE.Material) {
      textRef.current.material.opacity = opacity;
      textRef.current.material.needsUpdate = true;
    }
    // Sync box material opacity
    if (boxRef.current && boxRef.current.material instanceof THREE.Material) {
      boxRef.current.material.opacity = opacity;
      boxRef.current.material.needsUpdate = true;
    }
  });

  return (
    <group position={position}>
      <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
        <Text
          ref={textRef}
          color='white'
          anchorX='center'
          anchorY='middle'>
          {label}
        </Text>
        <Box
          ref={boxRef}
          args={[0.5 * label.length + 0.5, 1.25, 0.25]}
          position={[0, 0, -0.25]}
          material={material}
        />
      </Billboard>
    </group>
  );
}