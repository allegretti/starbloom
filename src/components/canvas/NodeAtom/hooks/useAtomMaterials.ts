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
        metalness: 0.1,
        roughness: 0.9,
        emissive: defaultTextBackground,
        emissiveIntensity: 0.15,
      }),
      backPlate: new THREE.MeshStandardMaterial({
        color: defaultTextBackground,
        metalness: 0.1,
        roughness: 0.9,
        transparent: true,
        opacity: 0,
        emissive: defaultTextBackground,
        emissiveIntensity: 0.15,
      }),
      orbital: new THREE.MeshStandardMaterial({
        color: defaultPrimary,
        metalness: 0.1,
        roughness: 0.8,
        emissive: defaultPrimary,
        emissiveIntensity: 0.1,
      }),
      nucleus: new THREE.MeshStandardMaterial({
        color: defaultPrimary,
        metalness: 0.1,
        roughness: 0.8,
        emissive: defaultPrimary,
        emissiveIntensity: 0.1,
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

export function updateMaterialsOnHover(
  materials: ReturnType<typeof useAtomMaterials>,
  hovered: boolean
) {
  if (hovered) {
    materials.frontPlate.color.set(materials.hover.frontPlate);
    materials.backPlate.color.set(materials.hover.backPlate);
    materials.orbital.color.set(materials.hover.orbital);
    materials.nucleus.color.set(materials.hover.nucleus);
  } else {
    materials.frontPlate.color.set(materials.default.frontPlate);
    materials.backPlate.color.set(materials.default.backPlate);
    materials.orbital.color.set(materials.default.orbital);
    materials.nucleus.color.set(materials.default.nucleus);
  }
}