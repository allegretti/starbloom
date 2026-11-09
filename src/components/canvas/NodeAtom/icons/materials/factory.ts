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

export function getOrCreateMaterials(theme: ColorTheme, highQuality = true) {
  const key = cacheKey(theme);
  let cached = materialCache.get(key);

  const roughness = highQuality ? 0.35 : 0.95;
  const metalness = highQuality ? 0.25 : 0;

  if (!cached) {
    const primary = theme.primary;
    const textBackground = theme.textBackground;
    const hoverPrimary = theme.hoverPrimary ?? theme.primary;
    const connection = theme.connection ?? theme.primary;

    const primaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      roughness,
      metalness,
    });

    const secondaryMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      roughness,
      metalness,
    });

    const accentMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: hoverPrimary,
      roughness: highQuality ? 0.2 : 0.8,
      metalness: highQuality ? 0.1 : 0,
    });

    const plateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: textBackground,
      roughness,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });

    const backPlateMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: textBackground,
      roughness,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 0,
    });

    const orbitalColor = new THREE.Color(primary).multiplyScalar(0.75);
    const orbitalMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: orbitalColor,
      metalness: highQuality ? 0.3 : 0,
      roughness: highQuality ? 0.3 : 0.95,
    });

    const nucleusMaterial: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({
      color: primary,
      metalness: highQuality ? 0.25 : 0,
      roughness: highQuality ? 0.35 : 0.95,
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
  } else {
    cached.primaryMaterial.roughness = roughness;
    cached.primaryMaterial.metalness = metalness;
    cached.secondaryMaterial.roughness = roughness;
    cached.secondaryMaterial.metalness = metalness;
    cached.orbitalMaterial.roughness = highQuality ? 0.3 : 0.95;
    cached.orbitalMaterial.metalness = highQuality ? 0.3 : 0;
    cached.nucleusMaterial.roughness = roughness;
    cached.nucleusMaterial.metalness = metalness;
  }

  return cached;
}

export function createIconMaterials(theme: ColorTheme, config?: IconMaterialConfig, highQuality = true) {
  const cached = getOrCreateMaterials(theme, highQuality);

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
