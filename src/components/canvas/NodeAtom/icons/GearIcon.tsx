import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';

const TEETH = 8;
const BODY_RADIUS = 1.5;
const BODY_DEPTH = 0.4;
const TOOTH_LENGTH = 0.8;
const TOOTH_THICKNESS = 0.7;
const HOLE_RADIUS = 0.55;

const bodyGeo = new THREE.CylinderGeometry(BODY_RADIUS, BODY_RADIUS, BODY_DEPTH, 32);
const holeGeo = new THREE.CylinderGeometry(HOLE_RADIUS, HOLE_RADIUS, BODY_DEPTH + 0.06, 24);
const toothGeo = new THREE.BoxGeometry(TOOTH_LENGTH, TOOTH_THICKNESS, BODY_DEPTH * 1.05);
const teethRadius = BODY_RADIUS + TOOTH_LENGTH / 2 - 0.15;
const teeth = Array.from({ length: TEETH }, (_, i) => {
  const angle = (i / TEETH) * Math.PI * 2;
  return {
    key: i,
    position: [Math.cos(angle) * teethRadius, Math.sin(angle) * teethRadius, 0] as [number, number, number],
    rotation: [0, 0, angle] as [number, number, number],
  };
});

const gearMatCache = new Map<string, { bodyMat: THREE.MeshStandardMaterial; holeMat: THREE.MeshStandardMaterial }>();

function getGearMaterials(primary: string) {
  let cached = gearMatCache.get(primary);
  if (!cached) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primary),
      roughness: 0.32,
      metalness: 0.65,
      emissive: new THREE.Color(primary),
      emissiveIntensity: 0.14,
    });
    const holeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primary).multiplyScalar(0.25),
      roughness: 0.6,
      metalness: 0.4,
    });
    cached = { bodyMat, holeMat };
    gearMatCache.set(primary, cached);
  }
  return cached;
}

export function GearIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { settings } = useSettings();
  const { bodyMat, holeMat } = useMemo(() => getGearMaterials(theme.primary), [theme.primary]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (
      !group ||
      group.parent?.visible === false ||
      settings?.rotateOrbitals === false ||
      getAdaptiveTier() > 0 ||
      prefersReducedMotion()
    ) {
      return;
    }
    group.rotation.y += delta * 0.1;
    group.rotation.x += delta * 0.05;
  });

  return (
    <group ref={groupRef} position={position} scale={scale} {...(onClick ? { onClick } : undefined)}>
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
