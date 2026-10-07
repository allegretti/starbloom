interface NucleusProps {
  material: THREE.Material;
  primaryColor: string;
}

export default function Nucleus({ material, primaryColor }: NucleusProps) {
  return (
    <mesh>
      <sphereGeometry args={[0.55, 64, 64]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}