import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Sparkles, useCursor } from '@react-three/drei';

import { Plate } from './parts';
import { DefaultIcon } from './icons';
import { useCameraLocal, usePlateVisibility, useIconMaterials, updateMaterialsOnHover } from './hooks';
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
  BadgeIcon,
  badgePosition = [1.3, 1.3, 0],
  badgeScale = 0.45,
}: NodeAtomProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const mergedTheme = useMemo<ColorTheme>(
    () => ({
      primary: theme?.primary ?? primaryColor ?? '#3da9db',
      textBackground: theme?.textBackground ?? textBgColor ?? '#4ec7ff',
      hoverPrimary: theme?.hoverPrimary ?? theme?.primary,
      hoverTextBackground: theme?.hoverTextBackground ?? theme?.textBackground,
      connection: theme?.connection,
    }),
    [theme, primaryColor, textBgColor],
  );

  const { yawDeg, cameraLocalZ } = useCameraLocal(groupRef);

  // Use the new icon materials hook
  const materials = useIconMaterials(mergedTheme);

  // Use the new plate visibility hook for distance-based opacity
  const { frontOpacity, backOpacity } = usePlateVisibility({ groupRef });

  // Create back plate material ONCE using useRef - stable reference
  // Use the back plate material from the materials factory
  const backPlateMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  if (!backPlateMaterialRef.current) {
    const mat = materials.backPlateMaterial.clone();
    mat.transparent = true;
    mat.opacity = 1;
    mat.depthWrite = true;
    backPlateMaterialRef.current = mat;
  }
  const backPlateMaterial = backPlateMaterialRef.current!;

  useEffect(() => {
    updateMaterialsOnHover(
      materials.plateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  }, [materials, backPlateMaterial]);

  const handlePointerOver = () => {
    setHovered(true);
    updateMaterialsOnHover(
      materials.plateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      true,
    );
  };
  const handlePointerOut = () => {
    setHovered(false);
    updateMaterialsOnHover(
      materials.plateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  };
  const handleClick = () => onClickHandler();

  const HIT_BOX_RADIUS = 4;

  const displayLabel = label ?? '';

  // Use typed position to avoid TypeScript error
  const iconPosition: [number, number, number] = [0, 0, 0];

  const iconProps = {
    theme: mergedTheme,
    position: iconPosition,
    scale: 1,
    onClick: handleClick,
    hovered,
  } as IconComponentProps;

  const badgeProps = {
    theme: mergedTheme,
    position: [0, 0, 0] as [number, number, number],
    scale: 1,
    onClick: handleClick,
    hovered,
  } as IconComponentProps;

  return (
    <group ref={groupRef} key={'atom'} position={position} scale={scale}>
      <mesh visible={false} onPointerOver={handlePointerOver} onPointerOut={handlePointerOut} onClick={handleClick}>
        <sphereGeometry args={[4, 32, 32]} />
        <meshBasicMaterial />
      </mesh>

      <Plate material={materials.plateMaterial} label={label} position={[2, -2, 1.75]} opacity={frontOpacity} />

      <Plate material={backPlateMaterial} label={label} position={[-1.75, -2, -1.75]} opacity={backOpacity} />

      {Icon ? <Icon {...iconProps} /> : <DefaultIcon {...iconProps} />}

      {BadgeIcon && (
        <group position={badgePosition} scale={badgeScale}>
          <BadgeIcon {...badgeProps} />
        </group>
      )}

      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}
