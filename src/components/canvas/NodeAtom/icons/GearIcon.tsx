import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

const TEETH = 6;
const BODY_RADIUS = 1.5;
const BODY_DEPTH = 0.4;
const TOOTH_LENGTH = 0.8;
const TOOTH_THICKNESS = 0.7;
const HOLE_RADIUS = 0.55;

export function GearIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.primary),
        roughness: 0.32,
        metalness: 0.65,
        emissive: new THREE.Color(theme.primary),
        emissiveIntensity: 0.14,
      }),
    [theme.primary],
  );
  const holeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.primary).multiplyScalar(0.25),
        roughness: 0.6,
        metalness: 0.4,
      }),
    [theme.primary],
  );

  const bodyGeo = useMemo(() => new THREE.CylinderGeometry(BODY_RADIUS, BODY_RADIUS, BODY_DEPTH, 32), []);
  const holeGeo = useMemo(() => new THREE.CylinderGeometry(HOLE_RADIUS, HOLE_RADIUS, BODY_DEPTH + 0.06, 24), []);
  const toothGeo = useMemo(() => new THREE.BoxGeometry(TOOTH_LENGTH, TOOTH_THICKNESS, BODY_DEPTH * 1.05), []);

  const teeth = useMemo(() => {
    const radius = BODY_RADIUS + TOOTH_LENGTH / 2 - 0.15;
    return Array.from({ length: TEETH }, (_, i) => {
      const angle = (i / TEETH) * Math.PI * 2;
      return {
        key: i,
        position: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0] as [number, number, number],
        rotation: [0, 0, angle] as [number, number, number],
      };
    });
  }, []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.3;
      groupRef.current.rotation.x += delta * 0.15;
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
      <mesh geometry={bodyGeo} material={bodyMat} rotation={[Math.PI / 2, 0, 0]} />
      {teeth.map((tooth) => (
        <mesh
          key={tooth.key}
          geometry={toothGeo}
          material={bodyMat}
          position={tooth.position}
          rotation={tooth.rotation}
        />
      ))}
      <mesh geometry={holeGeo} material={holeMat} rotation={[Math.PI / 2, 0, 0]} />
    </group>
  );
}

export default GearIcon;
