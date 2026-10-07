interface OrbitalsProps {
  material: THREE.Material;
  primaryColor: string;
}

export default function Orbitals({ material, primaryColor }: OrbitalsProps) {
  return (
    <>
      <mesh scale={[1, 0.4, 1]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[Math.PI / 4, Math.PI / 8, 0]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[0, Math.PI / 4, -Math.PI / 8]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <primitive object={material} attach="material" />
      </mesh>
    </>
  );
}