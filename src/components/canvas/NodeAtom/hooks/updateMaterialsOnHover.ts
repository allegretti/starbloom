import * as THREE from 'three';

interface PlateColorStates {
  frontPlate: string;
  backPlate: string;
}

type PlateMaterial = THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;

/**
 * Update plate material colors based on hover state.
 *
 * Mutates the given materials in place (no allocations), swapping between the
 * hover and default color sets. Used by NodeAtom on pointer over/out.
 *
 * @param plateMaterial - Front plate material
 * @param backPlateMaterial - Back plate material
 * @param hoverStates - Colors applied while hovered
 * @param defaultStates - Colors applied while not hovered
 * @param hovered - Whether the atom is currently hovered
 */
export function updateMaterialsOnHover(
  plateMaterial: PlateMaterial,
  backPlateMaterial: PlateMaterial,
  hoverStates: PlateColorStates,
  defaultStates: PlateColorStates,
  hovered: boolean,
) {
  const setColor = (material: PlateMaterial, color: string) => {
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
