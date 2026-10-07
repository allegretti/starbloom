import { Text, Box, Billboard } from '@react-three/drei';

interface BackPlateProps {
  material: THREE.Material;
  label: string;
  opacity: number;
  position?: [number, number, number];
}

export default function BackPlate({ material, label, opacity, position = [-1.75, -2, -1.75] }: BackPlateProps) {
  return (
    <group position={position}>
      <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
        <Text color='white' anchorX='center' anchorY='middle'>
          {label}
        </Text>
        <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
          <primitive object={material} attach="material" />
        </Box>
      </Billboard>
    </group>
  );
}