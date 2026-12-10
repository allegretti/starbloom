import { afterEach, describe, expect, it } from 'vitest';
import { readSettingsPanelWidth, SETTINGS_PANEL_WIDTH_CSS_VAR } from './panelLayout';

describe('readSettingsPanelWidth', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty(SETTINGS_PANEL_WIDTH_CSS_VAR);
  });

  it('returns 0 when the CSS variable is unset', () => {
    expect(readSettingsPanelWidth()).toBe(0);
  });

  it('parses positive pixel widths from --starbloom-settings-width', () => {
    document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, '480px');
    expect(readSettingsPanelWidth()).toBe(480);
  });

  it('clamps zero, negative, and non-numeric values to 0', () => {
    document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, '0px');
    expect(readSettingsPanelWidth()).toBe(0);

    document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, '-20px');
    expect(readSettingsPanelWidth()).toBe(0);

    document.documentElement.style.setProperty(SETTINGS_PANEL_WIDTH_CSS_VAR, 'auto');
    expect(readSettingsPanelWidth()).toBe(0);
  });
});
