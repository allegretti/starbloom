import { Text, Box, Billboard } from '@react-three/drei';
import { ReactNode } from 'react';

interface FrontPlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
}

export default function FrontPlate({ material, label, position = [2, -2, 1.75] }: FrontPlateProps) {
  return (
    <group position={position}>
      <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
        <Text color='white' anchorX='center' anchorY='middle'>
          {label}
        </Text>
        <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
          {material}
        </Box>
      </Billboard>
    </group>
  );
}