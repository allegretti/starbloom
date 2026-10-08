import { Text, Box, Billboard } from '@react-three/drei';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface BackPlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
}

export default function BackPlate({ material, label, position = [-1.75, -2, -1.75] }: BackPlateProps) {
  const textRef = useRef<THREE.Mesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);

  useFrame(() => {
    if (textRef.current && textRef.current.material instanceof THREE.Material) {
      textRef.current.material.opacity = (material as THREE.MeshStandardMaterial).opacity;
      textRef.current.material.needsUpdate = true;
    }
    if (boxRef.current && boxRef.current.material instanceof THREE.Material) {
      boxRef.current.material.opacity = (material as THREE.MeshStandardMaterial).opacity;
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