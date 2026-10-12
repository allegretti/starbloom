import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

const NPM_RED = 0xcb3837;
const NPM_RED_DARK = 0x9b2a2a;
const WOOD_LIGHT = 0x8b7355;
const WOOD_DARK = 0x5d4e37;
const METAL_GRAY = 0x4a4a4a;

export function PackageJsonIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const targetScaleRef = useRef(1);
  const clickAnimRef = useRef(0);

  // Geometries - created once
  const crateGeometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(1.8, 1.6, 1.8, 4, 4, 4);
    return geo;
  }, []);

  const cornerGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.08, 0.08, 1.76, 8, 1, true);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  const strapGeometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(1.9, 0.12, 0.06);
    return geo;
  }, []);

  const nailGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6);
    return geo;
  }, []);

  const lidGeometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(1.9, 0.15, 1.9, 4, 1, 4);
    return geo;
  }, []);

  // Materials - created once
  const woodMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: WOOD_LIGHT,
        metalness: 0,
        roughness: 0.85,
      }),
    [],
  );

  const woodDarkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: WOOD_DARK,
        metalness: 0,
        roughness: 0.9,
      }),
    [],
  );

  const metalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: METAL_GRAY,
        metalness: 0.9,
        roughness: 0.2,
      }),
    [],
  );

  const accentMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: NPM_RED,
        metalness: 0,
        roughness: 0.3,
        emissive: new THREE.Color(NPM_RED_DARK),
        emissiveIntensity: 0.15,
      }),
    [],
  );

  const lidMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: WOOD_LIGHT,
        metalness: 0,
        roughness: 0.8,
      }),
    [],
  );

  // Animation
  useFrame(({ clock }) => {
    // Gentle hover scale animation
    hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetScaleRef.current, 0.1);

    if (groupRef.current) {
      groupRef.current.scale.setScalar(hoverScaleRef.current * scale);
    }

    // Click animation
    if (clickAnimRef.current > 0) {
      clickAnimRef.current -= clock.getDelta();
      if (clickAnimRef.current < 0) clickAnimRef.current = 0;
    }
  });

  const handlePointerOver = () => {
    targetScaleRef.current = 1.05;
  };

  const handlePointerOut = () => {
    targetScaleRef.current = 1;
  };

  const handleClick = () => {
    targetScaleRef.current = 1.1;
    clickAnimRef.current = 0.15;
    setTimeout(() => {
      targetScaleRef.current = 1.05;
    }, 100);
    onClick?.();
  };

  // Corner positions (8 corners of the crate)
  const cornerPositions: [number, number, number][] = [
    [-0.86, 0, -0.86],
    [0.86, 0, -0.86],
    [0.86, 0, 0.86],
    [-0.86, 0, 0.86], // bottom
    [-0.86, 1.6, -0.86],
    [0.86, 1.6, -0.86],
    [0.86, 1.6, 0.86],
    [-0.86, 1.6, 0.86], // top
  ];

  // Strap positions (horizontal straps around the crate)
  const strapPositions = [
    { y: 0.3, rotation: 0 },
    { y: 0.3, rotation: Math.PI / 2 },
    { y: 1.3, rotation: 0 },
    { y: 1.3, rotation: Math.PI / 2 },
  ];

  // Nail positions on corners
  const nailPositions: [number, number, number][] = cornerPositions.map(([x, y, z]) => [x * 0.95, y, z * 0.95]);

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Crate body */}
      <mesh geometry={crateGeometry} material={woodMaterial} castShadow receiveShadow />

      {/* Darker wood grain strips */}
      <mesh
        geometry={crateGeometry}
        material={woodDarkMaterial}
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[1, 1, 1]}
      >
        {/* We'll use vertex colors or a second pass for grain - simplified here */}
      </mesh>

      {/* Corner reinforcements (metal brackets) */}
      {cornerPositions.map((pos, i) => (
        <mesh
          key={`corner-${i}`}
          geometry={cornerGeometry}
          material={metalMaterial}
          position={pos as [number, number, number]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Nails on corners */}
      {nailPositions.map((pos, i) => (
        <mesh
          key={`nail-${i}`}
          geometry={nailGeometry}
          material={metalMaterial}
          position={pos as [number, number, number]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Straps (metal bands) */}
      {strapPositions.map((strap, i) => (
        <mesh
          key={`strap-${i}`}
          geometry={strapGeometry}
          material={metalMaterial}
          position={[0, strap.y, 0]}
          rotation={[0, strap.rotation, 0]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Top lid */}
      <mesh geometry={lidGeometry} material={lidMaterial} position={[0, 1.6 + 0.075, 0]} castShadow receiveShadow />

      {/* Accent stripe - npm red */}
      <mesh
        geometry={new THREE.BoxGeometry(1.85, 0.08, 1.85, 2, 1, 2)}
        material={accentMaterial}
        position={[0, 0.8, 0]}
        castShadow
        receiveShadow
      />

      {/* Shipping label area (front face) */}
      <mesh
        geometry={new THREE.PlaneGeometry(1.2, 0.8)}
        material={
          new THREE.MeshStandardMaterial({
            color: 0xf5f0e0,
            metalness: 0,
            roughness: 0.95,
            side: THREE.DoubleSide,
          })
        }
        position={[0, 0.8, 0.91]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* "FRAGILE" / handling marks - small red triangles on sides */}
      <mesh
        geometry={new THREE.ConeGeometry(0.12, 0.2, 3)}
        material={accentMaterial}
        position={[0.95, 1.2, 0]}
        rotation={[0, 0, -Math.PI / 2]}
        castShadow
      />
      <mesh
        geometry={new THREE.ConeGeometry(0.12, 0.2, 3)}
        material={accentMaterial}
        position={[-0.95, 1.2, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
      />

      {/* Up arrows on top */}
      <mesh
        geometry={new THREE.ConeGeometry(0.1, 0.25, 4)}
        material={accentMaterial}
        position={[0.5, 1.85, 0.5]}
        castShadow
      />
      <mesh
        geometry={new THREE.ConeGeometry(0.1, 0.25, 4)}
        material={accentMaterial}
        position={[-0.5, 1.85, -0.5]}
        castShadow
      />
    </group>
  );
}

export default PackageJsonIcon;
