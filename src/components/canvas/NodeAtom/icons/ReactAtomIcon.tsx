import { Orbitals, Nucleus } from '../parts';
import { useIconMaterials } from '../hooks';
import { IconComponentProps } from '../types';

export function ReactAtomIcon({
  theme,
  position = [0, 0, 0],
  scale = 1,
  hovered = false,
  diffState,
}: IconComponentProps) {
  const materials = useIconMaterials(theme);

  return (
    <group position={position} scale={scale}>
      <Orbitals
        material={materials.orbitalMaterial}
        primaryColor={theme.primary}
        hovered={hovered}
        diffState={diffState}
      />
      <Nucleus material={materials.nucleusMaterial} primaryColor={theme.primary} hovered={hovered} />
    </group>
  );
}

export default ReactAtomIcon;
