import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_SWATCHES,
  THEME_PRESET_BG,
  getRelativeLuminance,
  normalizeHexColor,
  resolveConnectionLineColor,
  resolveEffectiveAccentColor,
  resolveEffectiveBackground,
  resolveSurfaceMode,
} from './themeSurface';

describe('themeSurface', () => {
  it('normalizes 3-digit and 6-digit hex colors and rejects invalid input', () => {
    expect(normalizeHexColor('#FFF')).toBe('#ffffff');
    expect(normalizeHexColor(' abc ')).toBe('#aabbcc');
    expect(normalizeHexColor('#070A18')).toBe('#070a18');
    expect(normalizeHexColor('123456')).toBe('#123456');
    expect(normalizeHexColor('')).toBeNull();
    expect(normalizeHexColor('#12')).toBeNull();
    expect(normalizeHexColor('#zzzzzz')).toBeNull();
  });

  it('computes WCAG relative luminance and picks surface mode cleanly', () => {
    expect(getRelativeLuminance('#000000')).toBe(0);
    expect(getRelativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(resolveSurfaceMode('#070a18')).toBe('dark');
    expect(resolveSurfaceMode('#1e293b')).toBe('dark');
    expect(resolveSurfaceMode('#f8fafc')).toBe('light');
    expect(resolveSurfaceMode('#ffffff')).toBe('light');
    expect(resolveSurfaceMode('#cbd5e1')).toBe('light');
    expect(BACKGROUND_SWATCHES.length).toBeGreaterThanOrEqual(8);
  });

  it('falls back to theme preset background when custom override is empty or invalid', () => {
    expect(resolveEffectiveBackground('deep-space', '')).toBe(THEME_PRESET_BG['deep-space']);
    expect(resolveEffectiveBackground('obsidian', 'not-a-color')).toBe('#000000');
    expect(resolveEffectiveBackground('deep-space', '#f1f5f9')).toBe('#f1f5f9');
  });

  it('darkens light connection lines on light surfaces while keeping custom colored lines', () => {
    expect(resolveConnectionLineColor('#ffffff', 'dark')).toBe('#ffffff');
    expect(resolveConnectionLineColor('#ffffff', 'light')).toBe('#475569');
    expect(resolveConnectionLineColor('#e2e8f0', 'light')).toBe('#475569');
    expect(resolveConnectionLineColor('#0284c7', 'light')).toBe('#0284c7');
  });

  it('darkens bright accent colors for light surfaces while preserving darker accents', () => {
    expect(resolveEffectiveAccentColor('#38bdf8', 'dark')).toBe('#38bdf8');
    const darkened = resolveEffectiveAccentColor('#38bdf8', 'light');
    expect(darkened).not.toBe('#38bdf8');
    expect(getRelativeLuminance(darkened)).toBeLessThan(0.22);
    expect(resolveEffectiveAccentColor('#0284c7', 'light')).toBe('#0284c7');
  });
});
