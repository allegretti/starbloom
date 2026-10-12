import { useMemo } from 'react';
import { createIconMaterials, IconMaterialConfig } from '../icons/materials/factory';
import { ColorTheme } from '../types';

/**
 * Hook that creates all materials for an icon with hover states.
 *
 * @param theme - The color theme
 * @param config - Optional material configuration
 * @returns Object with all material references and hover states
 */
export function useIconMaterials(theme: ColorTheme, config?: { materialConfig?: IconMaterialConfig }) {
  return useMemo(() => createIconMaterials(theme, config?.materialConfig), [theme, config]);
}
