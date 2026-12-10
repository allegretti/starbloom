export const SETTINGS_PANEL_WIDTH_CSS_VAR = '--starbloom-settings-width';

/**
 * Reads the active right-hand studio panel width (in CSS pixels) from the
 * document root CSS custom property. Safe during SSR (returns `0`).
 */
export function readSettingsPanelWidth(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(SETTINGS_PANEL_WIDTH_CSS_VAR));
  return Number.isFinite(val) && val > 0 ? val : 0;
}
