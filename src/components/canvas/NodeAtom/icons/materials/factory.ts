import * as THREE from 'three';
import { ColorTheme, IconMaterialConfig } from '../../types';

/**
 * Creates a complete set of materials for an icon.
 *
 * @param theme - The color theme
 * @param config - Optional material configuration overrides
 * @returns Object with all material references and hover states
 */
export function createIconMaterials(theme: ColorTheme, config?: IconMaterialConfig) {
  const primary = theme.primary;
  const textBackground = theme.textBackground;
  const hoverPrimary = theme.hoverPrimary ?? theme.primary;
  const hoverTextBackground = theme.hoverTextBackground ?? theme.textBackground;
  const connection = theme.connection ?? theme.primary;

  // Default material values
  const defaultPrimary = primary;
  const defaultTextBackground = textBackground;

  // Build material specs from config or defaults
  const primaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: config?.primary?.color ?? defaultPrimary,
    roughness: config?.primary?.roughness ?? 1,
    metalness: config?.primary?.metalness ?? 0,
  });

  const secondaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: config?.secondary?.color ?? defaultPrimary,
    roughness: config?.secondary?.roughness ?? 1,
    metalness: config?.secondary?.metalness ?? 0,
  });

  const accentMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: config?.accent?.color ?? primary ?? '#3da9db',
    roughness: config?.accent?.roughness ?? 0.3,
    metalness: config?.accent?.metalness ?? 0,
    ...(config?.accent?.emissive ? { emissive: new THREE.Color(config.accent.emissive) } : {}),
    emissiveIntensity: config?.accent?.emissiveIntensity ?? 0.15,
  });

  const plateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: config?.plate?.color ?? textBackground,
    roughness: config?.plate?.roughness ?? 1,
    metalness: config?.plate?.metalness ?? 0,
    transparent: true,
  });

  const backPlateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: config?.plate?.color ?? textBackground,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0,
  });

  const orbitalColor = new THREE.Color(defaultPrimary).multiplyScalar(0.75);
  const orbitalMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: orbitalColor,
    metalness: 0,
    roughness: 1,
  });

  const nucleusMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
    color: defaultPrimary,
    metalness: 0,
    roughness: 1,
  });

  const connectionMaterial: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
    color: connection,
    transparent: true,
    opacity: 0.4,
  });

  // Hover state colors
  const hoverStates = {
    frontPlate: hoverTextBackground,
    backPlate: hoverTextBackground,
    orbital: hoverPrimary,
    nucleus: hoverPrimary,
  };

  const defaultStates = {
    frontPlate: defaultTextBackground,
    backPlate: defaultTextBackground,
    orbital: defaultPrimary,
    nucleus: defaultPrimary,
  };

  return {
    primaryMaterial,
    secondaryMaterial,
    accentMaterial,
    plateMaterial,
    backPlateMaterial,
    orbitalMaterial,
    nucleusMaterial,
    connectionMaterial,
    hoverStates,
    defaultStates,
  };
}

export type { IconMaterialConfig };
