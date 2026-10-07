import { useRef, useState, useEffect } from 'react';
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

  const mergedTheme: ColorTheme = {
    primary: theme?.primary ?? primaryColor ?? '#3da9db',
    textBackground: theme?.textBackground ?? textBgColor ?? '#4ec7ff',
    hoverPrimary: theme?.hoverPrimary ?? theme?.primary,
    hoverTextBackground: theme?.hoverTextBackground ?? theme?.textBackground,
    connection: theme?.connection,
  };

  const { yawDeg } = useCameraLocal(groupRef);
  const backPlateOpacity = useAtomOpacity(yawDeg);
  const materials = useAtomMaterials(mergedTheme);

  useEffect(() => {
    updateMaterialsOnHover(materials, false);
    materials.backPlate.opacity = backPlateOpacity;
  }, [materials, backPlateOpacity]);

  const handlePointerOver = () => {
    setHovered(true);
    updateMaterialsOnHover(materials, true);
    materials.backPlate.opacity = backPlateOpacity;
  };
  const handlePointerOut = () => {
    setHovered(false);
    updateMaterialsOnHover(materials, false);
    materials.backPlate.opacity = backPlateOpacity;
  };
  const handleClick = () => onClickHandler();

  const HIT_BOX_RADIUS = 4;

  const displayLabel = label ?? '';

  return (
    <group ref={groupRef} key={'atom'} position={position} scale={scale}>
      <mesh
        visible={false}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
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
        material={materials.backPlate}
        label={label}
        opacity={backPlateOpacity}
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