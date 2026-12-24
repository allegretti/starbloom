export const SETTINGS_PANEL_WIDTH_CSS_VAR = '--starbloom-settings-width';
export const TIMELINE_HEIGHT_CSS_VAR = '--starbloom-timeline-height';
export const FOOTER_HEIGHT_CSS_VAR = '--starbloom-footer-height';

export const HEADER_BAR_HEIGHT = 50;
export const FOOTER_BAR_HEIGHT = 38;
export const TIMELINE_BAR_HEIGHT = 80;

/**
 * Reads the active right-hand studio panel width (in CSS pixels) from the
 * document root CSS custom property. Safe during SSR (returns `0`).
 */
export function readSettingsPanelWidth(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(SETTINGS_PANEL_WIDTH_CSS_VAR));
  return Number.isFinite(val) && val > 0 ? val : 0;
}

/**
 * Reads the active timeline control bar height (in CSS pixels) from the
 * document root CSS custom property. Safe during SSR (returns `0`).
 */
export function readTimelineBarHeight(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(TIMELINE_HEIGHT_CSS_VAR));
  return Number.isFinite(val) && val > 0 ? val : 0;
}

/**
 * Reads the live footer (StatusBar) height in CSS pixels from the document root
 * CSS custom property, falling back to `FOOTER_BAR_HEIGHT` (`38`) when unset.
 */
export function readFooterBarHeight(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return FOOTER_BAR_HEIGHT;
  const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(FOOTER_HEIGHT_CSS_VAR));
  return Number.isFinite(val) && val > 0 ? val : FOOTER_BAR_HEIGHT;
}
