/**
 * colorHarmony.ts
 *
 * Procedural harmonic complementary & analogous color distribution for Node Grove.
 * Computes deterministic, high-contrast, harmonious color palettes for child modules,
 * leaf packages, and unknown dependencies in 3D space.
 */

import type { TechConfig } from '@/config/techIcons';
import type { ForceLink } from '@/components/canvas/NodeAtom/useForceLayout';

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

/** Golden angle in degrees (~137.507764°), the optimal circular dispersion angle */
export const GOLDEN_ANGLE = 137.507764;

/** Cluster hub base hues */
export const CLUSTER_BASE_HUES: Record<string, number> = {
  root: 45, // Warm gold
  'package.json': 355, // Crimson
  deps: 155, // Emerald / Teal
  devDeps: 275, // Neon Violet / Indigo
  'npm-scripts': 24, // Vivid Sunset Orange
  configs: 215, // Azure / Sapphire Blue
  folder: 185, // Cyan / Mint
  file: 205, // Frost Slate
};

/**
 * Converts a hex color string (#rgb or #rrggbb) to HSL components.
 */
export function hexToHsl(hex: string): HslColor {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (clean.length !== 6) {
    return { h: 200, s: 60, l: 50 }; // Safe fallback
  }

  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) {
      h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
    } else if (max === g) {
      h = ((b - r) / delta + 2) * 60;
    } else {
      h = ((r - g) / delta + 4) * 60;
    }
  }

  return {
    h: Math.round(((h % 360) + 360) % 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/**
 * Converts HSL components to a hex color string (#rrggbb).
 */
export function hslToHex(h: number, s: number, l: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normL = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * normL - 1)) * normS;
  const x = c * (1 - Math.abs(((normH / 60) % 2) - 1));
  const m = normL - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (normH < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (normH < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (normH < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (normH < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (normH < 300) {
    r = x;
    g = 0;
    b = c;
  } else {
    r = c;
    g = 0;
    b = x;
  }

  const toHex = (val: number) => {
    const hex = Math.round((val + m) * 255).toString(16);
    return hex.padStart(2, '0');
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Computes a darker, high-contrast plate background color from a primary atom color.
 */
export function computeTextBgColor(primaryHex: string): string {
  const hsl = hexToHsl(primaryHex);
  // Rich dark tinted glass with high contrast for white text labels
  const plateLightness = Math.max(16, Math.min(36, hsl.l * 0.55));
  const plateSaturation = Math.max(25, Math.min(65, hsl.s * 0.8));
  return hslToHex(hsl.h, plateSaturation, plateLightness);
}

/**
 * Computes an equidistant harmonic complementary hue partition for K children
 * anchored at parent hue H0.
 *
 * For K children, partitions the color wheel into N = K + 1 equidistant sectors
 * (deltaH = 360° / (K + 1)) anchored at parent hue H0:
 * Each child i in {0 ... K - 1} receives hue: (H0 + (i + 1) * deltaH) % 360
 *
 * - Even totals (e.g. 1 parent + 3 children, N=4): one child receives the exact
 *   100% complementary opposite hue (H0 + 180°), while the others receive 50%
 *   complementary quad hues (H0 ± 90°).
 * - Odd totals (e.g. 1 parent + 2 children, N=3): children receive triadic hues
 *   (H0 + 120°, H0 + 240°), distributing contrast maximally and symmetrically
 *   without direct opposites.
 */
export function computeEquidistantHarmonicHue(parentHue: number, siblingIndex: number, totalSiblings: number): number {
  if (totalSiblings <= 0) return Math.round(((parentHue % 360) + 360) % 360);
  const sectors = totalSiblings + 1;
  const deltaH = 360 / sectors;
  const childHue = (parentHue + (siblingIndex + 1) * deltaH) % 360;
  return Math.round(((childHue % 360) + 360) % 360);
}

/**
 * Computes a procedural harmonic color for an unstyled node or child module.
 *
 * Derives harmonious colors for child nodes from their cluster parent.
 * Preserves the parent's saturation (S) and lightness (L), varying only the hue (H)
 * around the 360° color wheel in N = K + 1 equidistant sectors.
 *
 * @param parentColor - Hex color of the parent node or cluster hub
 * @param siblingIndex - 0-based index among siblings sharing this parent
 * @param totalSiblings - Total count of siblings under this parent
 * @param depth - Distance from tree root (0 for root, 1 for clusters, 2 for direct deps, 3+ for leaves)
 * @param _nodeName - Name of the node (optional seed)
 */
export function generateHarmonicChildColor(
  parentColor: string,
  siblingIndex: number,
  totalSiblings: number,
  depth: number = 2,
  _nodeName?: string,
): { color: string; textBgColor: string } {
  const parentHsl = hexToHsl(parentColor);
  const hue = computeEquidistantHarmonicHue(parentHsl.h, siblingIndex, totalSiblings);

  // Preserve parent's saturation (S) and lightness (L)
  // When parent is near-achromatic / default neutral, lift to a vibrant baseline
  const isParentMuted = parentHsl.s < 20;
  const baseSaturation = isParentMuted ? 75 : Math.max(50, Math.min(90, parentHsl.s));
  const baseLightness = isParentMuted || parentHsl.l < 25 || parentHsl.l > 80 ? 55 : parentHsl.l;

  // Depth calibration: deeper leaf nodes have slightly elevated luminescence
  // so they shine through dark space without getting murky
  const depthLightness = Math.min(72, baseLightness + (depth > 2 ? (depth - 2) * 2.5 : 0));

  const primary = hslToHex(hue, baseSaturation, depthLightness);
  const textBg = computeTextBgColor(primary);

  return { color: primary, textBgColor: textBg };
}

/** Known tech colors that should be preserved as fixed brand anchors */
const PRESERVED_TECH_COLORS = new Set([
  '#1b84c4', // React
  '#049ef4', // Three.js
  '#3178c6', // TypeScript
  '#f7df1e', // JavaScript
  '#4b32c3', // ESLint
  '#f7b93e', // Prettier
  '#99425b', // Jest
  '#db7093', // Styled Components
  '#cb3837', // npm / package.json
  '#10b981', // Tailwind
  '#bd34fe', // Vite
  '#ffffff', // Next.js / Express
]);

/**
 * Resolves harmonic colors across the entire project tree graph.
 *
 * Traverses parent-child relationships and applies harmonious, proportional
 * color palettes to unstyled packages, nested modules, and leaf nodes while
 * preserving recognized brand anchors.
 */
export function resolveHarmonicColors(
  techMap: Record<string, TechConfig>,
  links?: ForceLink[],
): Record<string, TechConfig> {
  const result: Record<string, TechConfig> = {};
  const names = Object.keys(techMap);

  // Group child nodes by parent
  const childrenByParent = new Map<string, string[]>();
  const parentOf = new Map<string, string>();

  if (links && links.length > 0) {
    for (const link of links) {
      if (!parentOf.has(link.target)) {
        parentOf.set(link.target, link.source);
        const list = childrenByParent.get(link.source) ?? [];
        list.push(link.target);
        childrenByParent.set(link.source, list);
      }
    }
  }

  // Pre-populate result with clones
  for (const name of names) {
    const orig = techMap[name];
    if (orig) {
      result[name] = { ...orig };
    }
  }

  // Calculate tree depth for each node
  const depthMap = new Map<string, number>();
  const getDepth = (id: string, visited = new Set<string>()): number => {
    if (depthMap.has(id)) return depthMap.get(id)!;
    if (visited.has(id)) return 1; // Cycle prevention
    visited.add(id);

    const parent = parentOf.get(id);
    if (!parent || parent === 'root') {
      depthMap.set(id, 1);
      return 1;
    }
    const d = getDepth(parent, visited) + 1;
    depthMap.set(id, d);
    return d;
  };

  for (const name of names) {
    getDepth(name);
  }

  // Distribute harmonic colors for children under each parent
  childrenByParent.forEach((children, parentId) => {
    const parentNode = result[parentId];
    const parentColor = parentNode?.color ?? '#8b7355';

    // Sort children deterministically by label/name
    const sortedChildren = [...children].sort();

    for (let i = 0; i < sortedChildren.length; i++) {
      const childId = sortedChildren[i]!;
      const childConfig = result[childId];
      if (!childConfig) continue;

      // If child already has a recognized fixed brand tech color, preserve it
      const currentLower = (childConfig.color || '').toLowerCase();
      if (PRESERVED_TECH_COLORS.has(currentLower)) {
        continue;
      }

      // Check if node is a generic unstyled node or leaf
      const isGeneric =
        !childConfig.icon ||
        currentLower === '#8b7355' ||
        currentLower === '#5d4e37' ||
        currentLower === '#9aa7b8' ||
        currentLower === '#6b7280' ||
        currentLower === '#ffffff';

      if (isGeneric || childConfig.kind === 'dep' || childConfig.kind === 'devDep' || childConfig.kind === 'file') {
        const depth = depthMap.get(childId) ?? 2;
        const harmonic = generateHarmonicChildColor(
          parentColor,
          i,
          sortedChildren.length,
          depth,
          childConfig.label || childId,
        );

        result[childId] = {
          ...childConfig,
          color: harmonic.color,
          textBgColor: childConfig.textBgColor ?? harmonic.textBgColor,
        };
      }
    }
  });

  return result;
}
