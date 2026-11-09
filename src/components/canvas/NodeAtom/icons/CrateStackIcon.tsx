import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

const WOOD_LIGHT = 0x8b7355;
const WOOD_DARK = 0x5d4e37;
const METAL_GRAY = 0x4a4a4a;

// Module-level geometries: shared across all CrateStackIcon instances
const crateGeo = new THREE.BoxGeometry(1.6, 1.2, 1.6, 2, 2, 2);
const strapGeo = new THREE.BoxGeometry(1.7, 0.08, 0.06);
const lidGeo = new THREE.BoxGeometry(1.7, 0.1, 1.7);

// Module-level materials: shared across all CrateStackIcon instances
const woodMat = new THREE.MeshStandardMaterial({ color: WOOD_LIGHT, metalness: 0, roughness: 0.85 });
const woodDarkMat = new THREE.MeshStandardMaterial({ color: WOOD_DARK, metalness: 0, roughness: 0.9 });
const metalMat = new THREE.MeshStandardMaterial({ color: METAL_GRAY, metalness: 0.9, roughness: 0.2 });

const crates = [
  { y: 0, rotY: 0 },
  { y: 1.3, rotY: 0.12 },
];

export function CrateStackIcon({ position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const targetScaleRef = useRef(1);

  useFrame((_, delta) => {
    if (Math.abs(hoverScaleRef.current - targetScaleRef.current) <= 0.0005) return;
    hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetScaleRef.current, Math.min(delta * 8, 1));
    if (groupRef.current) {
      groupRef.current.scale.setScalar(hoverScaleRef.current * (typeof scale === 'number' ? scale : 1));
    }
  });

  const handlePointerOver = () => {
    targetScaleRef.current = 1.05;
  };
  const handlePointerOut = () => {
    targetScaleRef.current = 1;
  };
  const handleClick = () => {
    targetScaleRef.current = 1.05;
    onClick?.();
  };

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}>
      {crates.map((crate, i) => (
        <group key={i} position={[0, crate.y, 0]} rotation={[0, crate.rotY, 0]}>
          <mesh geometry={crateGeo} material={i % 2 === 0 ? woodMat : woodDarkMat} />
          <mesh geometry={lidGeo} material={woodMat} position={[0, 0.65, 0]} />
          <mesh geometry={strapGeo} material={metalMat} position={[0, 0.3, 0.81]} />
          <mesh geometry={strapGeo} material={metalMat} position={[0, 0.3, -0.81]} />
          <mesh geometry={strapGeo} material={metalMat} rotation={[0, Math.PI / 2, 0]} position={[0.81, 0.3, 0]} />
          <mesh geometry={strapGeo} material={metalMat} rotation={[0, Math.PI / 2, 0]} position={[-0.81, 0.3, 0]} />
        </group>
      ))}
    </group>
  );
}

export default CrateStackIcon;
