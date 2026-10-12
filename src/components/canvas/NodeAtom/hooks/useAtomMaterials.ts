import { useMemo } from 'react';
import * as THREE from 'three';
import { ColorTheme } from '../types';

export function useAtomMaterials(theme: ColorTheme) {
  return useMemo(() => {
    const primary = theme.primary;
    const textBackground = theme.textBackground;
    const hoverPrimary = theme.hoverPrimary ?? theme.primary;
    const hoverTextBackground = theme.hoverTextBackground ?? theme.textBackground;
    const connection = theme.connection ?? theme.primary;

    const defaultPrimary = primary;
    const defaultTextBackground = textBackground;

    return {
      frontPlate: new THREE.MeshStandardMaterial({
        color: defaultTextBackground,
        metalness: 0,
        roughness: 1,
        transparent: true,
      }),
      backPlate: new THREE.MeshStandardMaterial({
        color: defaultTextBackground,
        metalness: 0,
        roughness: 1,
        transparent: true,
        opacity: 0,
      }),
      orbital: new THREE.MeshStandardMaterial({
        color: defaultPrimary,
        metalness: 0,
        roughness: 1,
      }),
      nucleus: new THREE.MeshStandardMaterial({
        color: defaultPrimary,
        metalness: 0,
        roughness: 1,
      }),
      connection: new THREE.MeshBasicMaterial({
        color: connection,
        transparent: true,
        opacity: 0.4,
      }),
      hover: {
        frontPlate: hoverTextBackground,
        backPlate: hoverTextBackground,
        orbital: hoverPrimary,
        nucleus: hoverPrimary,
      },
      default: {
        frontPlate: defaultTextBackground,
        backPlate: defaultTextBackground,
        orbital: defaultPrimary,
        nucleus: defaultPrimary,
      },
    };
  }, [theme]);
}

/**
 * Update material colors based on hover state.
 *
 * @param plateMaterial - The front plate material (MeshStandardMaterial)
 * @param backPlateMaterial - The back plate material (MeshStandardMaterial)
 * @param hoverStates - Hover color states (frontPlate, backPlate as hex strings or numbers)
 * @param defaultStates - Default color states (frontPlate, backPlate as hex strings or numbers)
 * @param hovered - Whether the atom is being hovered
 */
export function updateMaterialsOnHover(
  plateMaterial: THREE.MeshStandardMaterial,
  backPlateMaterial: THREE.MeshStandardMaterial,
  hoverStates: { frontPlate: string; backPlate: string },
  defaultStates: { frontPlate: string; backPlate: string },
  hovered: boolean,
) {
  const setColor = (material: THREE.MeshStandardMaterial, color: string) => {
    material.color.set(color);
  };

  if (hovered) {
    setColor(plateMaterial, hoverStates.frontPlate);
    setColor(backPlateMaterial, hoverStates.backPlate);
  } else {
    setColor(plateMaterial, defaultStates.frontPlate);
    setColor(backPlateMaterial, defaultStates.backPlate);
  }
}
