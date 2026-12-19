import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  SettingsProvider,
  useSettings,
  DEFAULT_SETTINGS,
  SETTINGS_PRESETS,
  hexToRgbTriplet,
  detectActivePreset,
  countModifiedFromDefault,
} from './SettingsContext';

describe('SettingsContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('provides default settings', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });
    expect(result.current.settings.themePreset).toBe('deep-space');
    expect(result.current.settings.backgroundColor).toBe('');
    expect(result.current.surfaceMode).toBe('dark');
    expect(result.current.effectiveBackground).toBe('#070a18');
    expect(result.current.settings.accentColor).toBe('#38bdf8');
    expect(result.current.settings.starCount).toBe(1000);
    expect(result.current.settings.starSize).toBe(16);
    expect(result.current.settings.repulsionStrength).toBe(40);
    expect(result.current.settings.boxContained).toBe(false);
    expect(result.current.settings.boxSize).toBe(150);
    expect(result.current.settings.architectureMeshIntensity).toBe(0.1);
    expect(result.current.settings.connectionLineIntensity).toBe(0.35);
    expect(result.current.settings.connectionLineColor).toBe('#ffffff');
    expect(result.current.settings.connectionLineWidth).toBe(0.025);
    expect(result.current.settings.proportionalSizing).toBe(true);
    expect(result.current.settings.minNodeScale).toBe(0.7);
    expect(result.current.settings.maxNodeScale).toBe(2.2);
    expect(result.current.settings.labelDistance).toBe(35);
    expect(result.current.settings.addedLabelFadeIn).toBe(250);
    expect(result.current.settings.addedLabelHold).toBe(1000);
    expect(result.current.settings.addedLabelFadeOut).toBe(1000);
    expect(result.current.settings.assemblyDelay).toBe(150);
    expect(result.current.settings.showAuditHalos).toBe(true);
    expect(result.current.settings.showOutdatedHalos).toBe(true);
    expect(result.current.settings.showComplexityHalos).toBe(true);
    expect(result.current.settings.treatHighComplexityAsError).toBe(true);
    expect(result.current.settings.lodMode).toBe('off');
    expect(result.current.settings.virtualizeLabels).toBe(false);
    expect(result.current.settings.fastPhysics).toBe(false);
    expect(result.current.settings.autoFitToScreen).toBe(true);
    expect(result.current.settings.autoFitMaxZoom).toBe(400);
    expect(result.current.settings.occlusionCulling).toBe(false);
    expect(result.current.settings.occlusionCullingDistance).toBe(500);
    expect(result.current.settings.devMode).toBe(false);
  });

  it('provides auto-quality defaults (enabled, visible, 80%/110%, 5 s observation)', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });
    expect(result.current.settings.autoQuality).toBe(true);
    expect(result.current.settings.labelMode).toBe('proximity');
    expect(result.current.settings.showAutoQualityStatusBar).toBe(true);
    expect(result.current.settings.autoQualityDegradationTolerance).toBe(80);
    expect(result.current.settings.autoQualityRestorationTolerance).toBe(110);
    expect(result.current.settings.autoQualityObservationSeconds).toBe(5);
  });

  it('migrates the legacy "Show All" label default to "Default (By Zoom)"', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ labelMode: 'always' }));

    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    expect(result.current.settings.labelMode).toBe('proximity');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').labelMode).toBe('proximity');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:profile:v1') || '{}').customizedKeys).not.toContain(
      'labelMode',
    );
  });

  it('keeps an explicitly customized "Show All" label mode', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ labelMode: 'always' }));
    localStorage.setItem(
      'starbloom:settings:profile:v1',
      JSON.stringify({ baseline: 'default', customizedKeys: ['labelMode'] }),
    );

    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    expect(result.current.settings.labelMode).toBe('always');
  });

  it('updates a single setting and dispatches event', () => {
    const listener = vi.fn();
    window.addEventListener('starbloom:settingschange', listener);

    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.updateSetting('starCount', 1800);
    });

    expect(result.current.settings.starCount).toBe(1800);
    expect(listener).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').starCount).toBe(1800);

    window.removeEventListener('starbloom:settingschange', listener);
  });

  it('updates and persists star size', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.updateSetting('starSize', 12);
    });

    expect(result.current.settings.starSize).toBe(12);
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').starSize).toBe(12);
  });

  it('updates multiple settings simultaneously', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.updateMultiple({
        starCount: 500,
        accentColor: '#34d399',
        cinematicFlightDuration: 1.5,
      });
    });

    expect(result.current.settings.starCount).toBe(500);
    expect(result.current.settings.accentColor).toBe('#34d399');
    expect(result.current.settings.cinematicFlightDuration).toBe(1.5);
  });

  it('applies a preset correctly', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.applyPreset('performance');
    });

    expect(result.current.settings.starCount).toBe(SETTINGS_PRESETS.performance.settings.starCount);
    expect(result.current.settings.rotateOrbitals).toBe(false);
    expect(result.current.settings.highQualityMaterials).toBe(false);
    expect(result.current.settings.lodMode).toBe('balanced');
    expect(result.current.settings.virtualizeLabels).toBe(true);
    expect(result.current.settings.fastPhysics).toBe(true);

    act(() => {
      result.current.applyPreset('gource');
    });

    expect(result.current.settings.sproutStrength).toBe(2.0);
    expect(result.current.settings.repulsionStrength).toBe(45);
    expect(result.current.settings.damping).toBe(0.88);
    expect(result.current.settings.autoFreeze).toBe(false);
    expect(result.current.settings.showArchitectureMesh).toBe(false);
  });

  it('merges customized keys over another preset and preserves their baseline across reloads', () => {
    const first = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      first.result.current.applyPreset('ultra');
    });
    act(() => {
      first.result.current.updateSetting('starCount', 2000);
    });
    first.unmount();

    const second = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });
    act(() => {
      second.result.current.applyPreset('performance', 'merge');
    });

    expect(second.result.current.settings.starCount).toBe(2000);
    expect(second.result.current.settings.starSpeed).toBe(0.2);
    expect(JSON.parse(localStorage.getItem('starbloom:settings:profile:v1') || '{}')).toEqual({
      baseline: 'performance',
      customizedKeys: ['starCount'],
    });
  });

  it('resets to defaults', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.updateSetting('starCount', 2900);
    });
    expect(result.current.settings.starCount).toBe(2900);

    act(() => {
      result.current.resetDefaults();
    });
    expect(result.current.settings.starCount).toBe(DEFAULT_SETTINGS.starCount);
  });

  it('can reset settings in memory without repopulating cleared local storage', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });
    act(() => {
      result.current.updateSetting('starCount', 2900);
      result.current.resetDefaults(false);
    });

    expect(result.current.settings.starCount).toBe(DEFAULT_SETTINGS.starCount);
    expect(localStorage.getItem('starbloom:settings:v1')).toBeNull();
    expect(localStorage.getItem('starbloom:settings:profile:v1')).toBeNull();
  });

  it('exports and imports JSON configuration', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.updateSetting('accentColor', '#a855f7');
    });

    const json = result.current.exportJson();
    expect(json).toContain('#a855f7');

    act(() => {
      result.current.resetDefaults();
    });
    expect(result.current.settings.accentColor).toBe('#38bdf8');

    let importSuccess = false;
    act(() => {
      importSuccess = result.current.importJson(json);
    });

    expect(importSuccess).toBe(true);
    expect(result.current.settings.accentColor).toBe('#a855f7');
  });

  it('computes RGB triplet, active preset detection, and clean preset switching', () => {
    expect(hexToRgbTriplet('#38bdf8')).toBe('56 189 248');
    expect(hexToRgbTriplet('#fff')).toBe('255 255 255');

    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    expect(detectActivePreset(result.current.settings)).toBe('default');
    expect(countModifiedFromDefault(result.current.settings)).toBe(0);

    act(() => {
      result.current.applyPreset('minimal');
    });
    expect(detectActivePreset(result.current.settings)).toBe('minimal');
    expect(result.current.settings.themePreset).toBe('obsidian');

    // Switching to 'performance' resets non-performance overrides back to DEFAULT_SETTINGS cleanly
    act(() => {
      result.current.applyPreset('performance');
    });
    expect(detectActivePreset(result.current.settings)).toBe('performance');
    expect(result.current.settings.themePreset).toBe('deep-space');
  });

  it('switches data-surface and --starbloom-theme-bg automatically from backgroundColor luminance', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    expect(document.documentElement.dataset['surface']).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--starbloom-theme-bg')).toBe('#070a18');

    act(() => {
      result.current.updateSetting('backgroundColor', '#f8fafc');
    });

    expect(result.current.surfaceMode).toBe('light');
    expect(result.current.effectiveBackground).toBe('#f8fafc');
    expect(document.documentElement.dataset['surface']).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--starbloom-theme-bg')).toBe('#f8fafc');

    act(() => {
      result.current.updateSetting('backgroundColor', '#14161b');
    });

    expect(result.current.surfaceMode).toBe('dark');
    expect(document.documentElement.dataset['surface']).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--starbloom-theme-bg')).toBe('#14161b');
  });

  it('applies the lightStudio preset with floor grid, zero stars, and automatic light UI', () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: SettingsProvider,
    });

    act(() => {
      result.current.applyPreset('lightStudio');
    });

    expect(result.current.settings.themePreset).toBe('light-studio');
    expect(result.current.settings.gridMode).toBe('floor');
    expect(result.current.settings.starCount).toBe(0);
    expect(result.current.settings.showSparkles).toBe(false);
    expect(result.current.surfaceMode).toBe('light');
    expect(result.current.effectiveBackground).toBe('#e8ecf2');
    expect(document.documentElement.dataset['surface']).toBe('light');
    expect(detectActivePreset(result.current.settings)).toBe('lightStudio');
  });
});
