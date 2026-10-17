import * as THREE from 'three';
import { ColorTheme, IconMaterialConfig } from '../../types';

// Module-level cache: keyed by the primary colors that determine material appearance
const materialCache = new Map<
  string,
  {
    primaryMaterial: THREE.MeshStandardMaterial;
    secondaryMaterial: THREE.MeshStandardMaterial;
    accentMaterial: THREE.MeshStandardMaterial;
    plateMaterial: THREE.MeshStandardMaterial;
    backPlateMaterial: THREE.MeshStandardMaterial;
    orbitalMaterial: THREE.MeshStandardMaterial;
    nucleusMaterial: THREE.MeshStandardMaterial;
    connectionMaterial: THREE.MeshBasicMaterial;
  }
>();

function cacheKey(theme: ColorTheme): string {
  return `${theme.primary}-${theme.textBackground}-${theme.hoverPrimary ?? theme.primary}`;
}

function getOrCreateMaterials(theme: ColorTheme) {
  const key = cacheKey(theme);
  let cached = materialCache.get(key);

  if (!cached) {
    const primary = theme.primary;
    const textBackground = theme.textBackground;
    const hoverPrimary = theme.hoverPrimary ?? theme.primary;
    const hoverTextBackground = theme.hoverTextBackground ?? theme.textBackground;
    const connection = theme.connection ?? theme.primary;

    const defaultPrimary = primary;
    const defaultTextBackground = textBackground;

    const primaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: 1,
      metalness: 0,
    });

    const secondaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: 1,
      metalness: 0,
    });

    const accentMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: hoverPrimary,
      roughness: 0.3,
      metalness: 0,
    });

    const plateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: textBackground,
      roughness: 1,
      metalness: 0,
      transparent: true,
    });

    const backPlateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: textBackground,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0,
    });

    const orbitalColor = new THREE.Color(primary).multiplyScalar(0.75);
    const orbitalMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: orbitalColor,
      metalness: 0,
      roughness: 1,
    });

    const nucleusMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      metalness: 0,
      roughness: 1,
    });

    const connectionMaterial: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
      color: connection,
      transparent: true,
      opacity: 0.4,
    });

    cached = {
      primaryMaterial,
      secondaryMaterial,
      accentMaterial,
      plateMaterial,
      backPlateMaterial,
      orbitalMaterial,
      nucleusMaterial,
      connectionMaterial,
    };

    materialCache.set(key, cached);
  }

  return cached;
}

export function createIconMaterials(theme: ColorTheme, config?: IconMaterialConfig) {
  const cached = getOrCreateMaterials(theme);

  const {
    primaryMaterial,
    secondaryMaterial,
    accentMaterial,
    plateMaterial,
    backPlateMaterial,
    orbitalMaterial,
    nucleusMaterial,
    connectionMaterial,
  } = cached;

  // Hover state colors (these are just values, not new materials)
  const hoverStates = {
    frontPlate: theme.hoverTextBackground ?? theme.textBackground,
    backPlate: theme.hoverTextBackground ?? theme.textBackground,
    orbital: theme.hoverPrimary ?? theme.primary,
    nucleus: theme.hoverPrimary ?? theme.primary,
  };

  const defaultStates = {
    frontPlate: theme.textBackground ?? '#4ec7ff',
    backPlate: theme.textBackground ?? '#4ec7ff',
    orbital: theme.primary ?? '#3da9db',
    nucleus: theme.primary ?? '#3da9db',
  };

  return {
    primaryMaterial: cached.primaryMaterial,
    secondaryMaterial: cached.secondaryMaterial,
    accentMaterial: cached.accentMaterial,
    plateMaterial: cached.plateMaterial,
    backPlateMaterial: cached.backPlateMaterial,
    orbitalMaterial: cached.orbitalMaterial,
    nucleusMaterial: cached.nucleusMaterial,
    connectionMaterial: cached.connectionMaterial,
    hoverStates,
    defaultStates,
  };
}

export type { IconMaterialConfig };
