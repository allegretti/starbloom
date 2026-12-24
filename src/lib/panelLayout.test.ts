import { afterEach, describe, expect, it } from 'vitest';
import {
  FOOTER_BAR_HEIGHT,
  FOOTER_HEIGHT_CSS_VAR,
  SETTINGS_PANEL_WIDTH_CSS_VAR,
  readFooterBarHeight,
  readSettingsPanelWidth,
} from './panelLayout';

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

describe('readFooterBarHeight', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty(FOOTER_HEIGHT_CSS_VAR);
  });

  it('falls back to FOOTER_BAR_HEIGHT when unset or invalid', () => {
    expect(readFooterBarHeight()).toBe(FOOTER_BAR_HEIGHT);

    document.documentElement.style.setProperty(FOOTER_HEIGHT_CSS_VAR, '0px');
    expect(readFooterBarHeight()).toBe(FOOTER_BAR_HEIGHT);

    document.documentElement.style.setProperty(FOOTER_HEIGHT_CSS_VAR, 'auto');
    expect(readFooterBarHeight()).toBe(FOOTER_BAR_HEIGHT);
  });

  it('parses positive dynamic footer height from --starbloom-footer-height', () => {
    document.documentElement.style.setProperty(FOOTER_HEIGHT_CSS_VAR, '72px');
    expect(readFooterBarHeight()).toBe(72);
  });
});
