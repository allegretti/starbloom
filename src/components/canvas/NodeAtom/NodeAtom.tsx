import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text, Box, Billboard, Sparkles, useCursor } from '@react-three/drei';

import {
  Plate,
  Orbitals,
  Nucleus,
} from './parts';
import { useCameraLocal, useAtomOpacity, useAtomMaterials, updateMaterialsOnHover, usePlateVisibility } from './hooks';
import { NodeAtomProps, ColorTheme, IconComponentProps } from './types';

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
  Icon,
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
  
  // Use the new plate visibility hook for distance-based opacity
  const { frontOpacity, backOpacity } = usePlateVisibility({
    groupRef,
    scale,
  });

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

  const HIT_BOX_RADIUS = 4;

  const displayLabel = label ?? '';

  const iconProps: IconComponentProps = {
    theme: mergedTheme,
    position: [0, 0, 0],
    scale: 1,
    onClick: handleClick,
  };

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

      <Plate
        material={materials.frontPlate}
        label={label}
        position={[2, -2, 1.75]}
        opacity={frontOpacity}
      />

      <Plate
        material={backPlateMaterial}
        label={label}
        position={[-1.75, -2, -1.75]}
        opacity={backOpacity}
      />

      {Icon ? (
        <Icon {...iconProps} />
      ) : (
        <>
          <Orbitals material={materials.orbital} primaryColor={mergedTheme.primary} />
          <Nucleus material={materials.nucleus} primaryColor={mergedTheme.primary} />
        </>
      )}

      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}