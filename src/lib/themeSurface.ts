import type { ThemePreset } from '@/context/SettingsContext';

export type SurfaceMode = 'dark' | 'light';

export const THEME_PRESET_BG: Record<ThemePreset, string> = {
  'deep-space': '#070a18',
  obsidian: '#000000',
  'midnight-emerald': '#021a12',
  'minimal-slate': '#14161b',
  'light-studio': '#e8ecf2',
  'tokyo-night': '#1a1b26',
  catppuccin: '#1e1e2e',
  nord: '#2e3440',
  gruvbox: '#282828',
  'rose-pine': '#191724',
  dracula: '#282a36',
};

export const BACKGROUND_SWATCHES: string[] = [
  '#070a18',
  '#000000',
  '#021a12',
  '#14161b',
  '#f8fafc',
  '#f1f5f9',
  '#e5e7eb',
  '#ffffff',
];

/** Validates and expands `#rgb` / `#rrggbb` into lowercase `#rrggbb`, returning `null` if invalid. */
export function normalizeHexColor(hex: string): string | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[0]!;
    const g = clean[1]!;
    const b = clean[2]!;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean}`.toLowerCase();
  }
  return null;
}

function linearizeChannel(channel8Bit: number): number {
  const c = channel8Bit / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Computes WCAG 2.1 relative luminance in `[0, 1]` for a hex color (`0` if invalid). */
export function getRelativeLuminance(hex: string): number {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return 0;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

/** Automatically selects `'light'` or `'dark'` UI surface mode from background luminance. */
export function resolveSurfaceMode(hex: string): SurfaceMode {
  return getRelativeLuminance(hex) >= 0.45 ? 'light' : 'dark';
}

/** Resolves the active canvas background hex from an explicit override or the active theme preset. */
export function resolveEffectiveBackground(themePreset: ThemePreset, customBackgroundColor?: string): string {
  if (customBackgroundColor) {
    const normalized = normalizeHexColor(customBackgroundColor);
    if (normalized) return normalized;
  }
  return THEME_PRESET_BG[themePreset] ?? THEME_PRESET_BG['deep-space'];
}

/** Ensures connection lines stay legible when the default light line color meets a light background. */
export function resolveConnectionLineColor(configuredColor: string, surfaceMode: SurfaceMode): string {
  if (surfaceMode === 'light' && getRelativeLuminance(configuredColor) >= 0.45) {
    return '#475569';
  }
  return configuredColor;
}

/** Darkens bright accent colors when displayed on a light UI surface for WCAG contrast. */
export function resolveEffectiveAccentColor(accentHex: string, surfaceMode: SurfaceMode): string {
  if (surfaceMode !== 'light') return accentHex;
  const normalized = normalizeHexColor(accentHex);
  if (!normalized) return accentHex;
  if (getRelativeLuminance(normalized) < 0.28) return normalized;

  const r = Math.max(0, Math.min(255, Math.round(parseInt(normalized.slice(1, 3), 16) * 0.62)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(normalized.slice(3, 5), 16) * 0.62)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(normalized.slice(5, 7), 16) * 0.62)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
