import { useRef, useState, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Sparkles } from '@react-three/drei';

import { Plate } from './parts';
import { DefaultIcon } from './icons';
import { usePlateVisibility, useIconMaterials, updateMaterialsOnHover } from './hooks';
import { NodeAtomProps, ColorTheme, IconComponentProps } from './types';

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

  // Use the new icon materials hook
  const materials = useIconMaterials(mergedTheme);

  // Plate opacities are exposed as refs and read inside <Plate>.useFrame.
  // Passing them as props would require a React re-render every frame.
  const { frontOpacityRef, backOpacityRef } = usePlateVisibility({ groupRef });

  // Each node owns its plate materials. They are mutated per frame (opacity)
  // and on hover (color); the theme-cached factory material is shared across
  // nodes, so mutating it directly would make nodes fight over the same values.
  const frontPlateMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  if (!frontPlateMaterialRef.current) {
    const mat = materials.plateMaterial.clone();
    mat.transparent = true;
    mat.depthWrite = false;
    frontPlateMaterialRef.current = mat;
  }
  const frontPlateMaterial = frontPlateMaterialRef.current!;

  const backPlateMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  if (!backPlateMaterialRef.current) {
    const mat = materials.backPlateMaterial.clone();
    mat.transparent = true;
    mat.opacity = 1;
    mat.depthWrite = false;
    backPlateMaterialRef.current = mat;
  }
  const backPlateMaterial = backPlateMaterialRef.current!;

  useEffect(() => {
    updateMaterialsOnHover(
      frontPlateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  }, [materials, frontPlateMaterial, backPlateMaterial]);

  const handlePointerOver = () => {
    setHovered(true);
    updateMaterialsOnHover(frontPlateMaterial, backPlateMaterial, materials.hoverStates, materials.defaultStates, true);
  };
  const handlePointerOut = () => {
    setHovered(false);
    updateMaterialsOnHover(
      frontPlateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  };
  const handleClick = () => onClickHandler();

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
        <sphereGeometry args={[4, 8, 8]} />
        <meshBasicMaterial />
      </mesh>

      <Plate material={frontPlateMaterial} label={label} position={[2, -2, 1.75]} opacityRef={frontOpacityRef} />

      <Plate material={backPlateMaterial} label={label} position={[-1.75, -2, -1.75]} opacityRef={backOpacityRef} />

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
