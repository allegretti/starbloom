import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text, Box, Billboard, Sparkles, useCursor } from '@react-three/drei';

import {
  FrontPlate,
  BackPlate,
  Orbitals,
  Nucleus,
} from './parts';
import { useCameraLocal, useAtomOpacity, useAtomMaterials, updateMaterialsOnHover } from './hooks';
import { NodeAtomProps, ColorTheme } from './types';

const REACT_DEFAULT_THEME: ColorTheme = {
  primary: '#3da9db',
  textBackground: '#4ec7ff',
  hoverPrimary: '#4ec7ff',
  hoverTextBackground: '#4ec7ff',
  connection: '#3da9db',
};

export default function NodeAtom({
  label,
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClickHandler,
  primaryColor,
  textBgColor,
}: NodeAtomProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const mergedTheme = useMemo<ColorTheme>(() => ({
    primary: theme?.primary ?? primaryColor ?? '#3da9db',
    textBackground: theme?.textBackground ?? textBgColor ?? '#4ec7ff',
    hoverPrimary: theme?.hoverPrimary ?? theme?.primary,
    hoverTextBackground: theme?.hoverTextBackground ?? theme?.textBackground,
    connection: theme?.connection,
  }), [theme, primaryColor, textBgColor]);

  const { yawDeg, cameraLocalZ } = useCameraLocal(groupRef);
  const backPlateOpacity = useAtomOpacity(yawDeg);
  const materials = useAtomMaterials(mergedTheme);

  // Create back plate material ONCE using useRef - stable reference
  const backPlateMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  if (!backPlateMaterialRef.current) {
    const mat = materials.backPlate.clone();
    mat.transparent = true;
    mat.opacity = 1;
    mat.depthWrite = true;
    backPlateMaterialRef.current = mat;
  }
  const backPlateMaterial = backPlateMaterialRef.current!;

  // Blinking state for back plate identification
  const [blinkPhase, setBlinkPhase] = useState(0); // 0 = hidden, 1 = visible
  const [blinkTime, setBlinkTime] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setBlinkPhase(prev => 1 - prev); // Toggle between 0 and 1
    }, 1000); // 1 second interval
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    updateMaterialsOnHover(materials, false);
  }, [materials]);

  const handlePointerOver = () => {
    setHovered(true);
    updateMaterialsOnHover(materials, true);
  };
  const handlePointerOut = () => {
    setHovered(false);
    updateMaterialsOnHover(materials, false);
  };
  const handleClick = () => onClickHandler();

  // Apply blinking effect to back plate
  useFrame(() => {
    if (blinkPhase === 0) {
      backPlateMaterial.opacity = 0;
    } else {
      backPlateMaterial.opacity = 1;
    }
    backPlateMaterial.needsUpdate = true;
  });

  const HIT_BOX_RADIUS = 4;

  const displayLabel = label ?? '';

  return (
    <group ref={groupRef} key={'atom'} position={position} scale={scale}>
      <mesh
        visible={false}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}>
        <sphereGeometry args={[4, 32, 32]} />
        <meshBasicMaterial />
      </mesh>

      <FrontPlate
        material={materials.frontPlate}
        label={label}
        position={[2, -2, 1.75]}
      />

      <BackPlate
        material={backPlateMaterial}
        label={label}
        position={[-1.75, -2, -1.75]}
      />

      <Orbitals material={materials.orbital} primaryColor={mergedTheme.primary} />
      <Nucleus material={materials.nucleus} primaryColor={mergedTheme.primary} />

      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}