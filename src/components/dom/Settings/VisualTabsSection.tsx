import React from 'react';
import {
  DEFAULT_SETTINGS,
  useSettings,
  type GridMode,
  type StarBloomSettings,
  type ThemePreset,
  type ViewMode,
  type D3NodeStyle,
} from '@/context/SettingsContext';
import { BACKGROUND_SWATCHES } from '@/lib/themeSurface';
import { useTranslation } from '@/i18n/I18nContext';
import {
  SliderControl,
  ToggleSwitch,
  SegmentedControl,
  ColorSwatches,
  ThemePresetCards,
  SettingRow,
} from './SettingsControls';
import {
  ActionButton,
  SectionHero,
  SettingsGroup,
  isSettingModified,
  type SettingsTabBaseProps,
} from './SettingsShared';

export interface VisualTabsSectionProps extends SettingsTabBaseProps {
  handleTestFlight: () => void;
  updateMultiple?: (partial: Partial<StarBloomSettings>) => void;
}

export function VisualTabsSection({
  settings,
  updateSetting,
  updateMultiple,
  resetSingle,
  matchesSearch,
  showSection,
  handleTestFlight,
}: VisualTabsSectionProps) {
  const { t } = useTranslation();
  const { surfaceMode, effectiveBackground } = useSettings();
  const isOrthoView = settings.viewMode !== '3d';
  const themeOptions = [
    {
      value: 'deep-space' as ThemePreset,
      label: t('settings.theme.deepSpace'),
      bg: '#070a18',
      glow: 'rgba(56, 189, 248, 0.42)',
      dot: '#38bdf8',
    },
    {
      value: 'obsidian' as ThemePreset,
      label: t('settings.theme.obsidian'),
      bg: '#020203',
      glow: 'rgba(148, 163, 184, 0.3)',
      dot: '#e2e8f0',
    },
    {
      value: 'midnight-emerald' as ThemePreset,
      label: t('settings.theme.midnight'),
      bg: '#021a12',
      glow: 'rgba(16, 185, 129, 0.45)',
      dot: '#10b981',
    },
    {
      value: 'minimal-slate' as ThemePreset,
      label: t('settings.theme.minimal'),
      bg: '#14161b',
      glow: 'rgba(161, 161, 170, 0.35)',
      dot: '#a1a1aa',
    },
    {
      value: 'light-studio' as ThemePreset,
      label: t('settings.theme.lightStudio'),
      bg: '#e8ecf2',
      glow: 'rgba(2, 132, 199, 0.35)',
      dot: '#0284c7',
    },
    {
      value: 'tokyo-night' as ThemePreset,
      label: t('settings.theme.tokyoNight'),
      bg: '#1a1b26',
      glow: 'rgba(122, 162, 247, 0.42)',
      dot: '#7aa2f7',
    },
    {
      value: 'catppuccin' as ThemePreset,
      label: t('settings.theme.catppuccin'),
      bg: '#1e1e2e',
      glow: 'rgba(203, 166, 247, 0.42)',
      dot: '#cba6f7',
    },
    {
      value: 'nord' as ThemePreset,
      label: t('settings.theme.nord'),
      bg: '#2e3440',
      glow: 'rgba(136, 192, 208, 0.42)',
      dot: '#88c0d0',
    },
    {
      value: 'gruvbox' as ThemePreset,
      label: t('settings.theme.gruvbox'),
      bg: '#282828',
      glow: 'rgba(250, 189, 47, 0.4)',
      dot: '#fabd2f',
    },
    {
      value: 'rose-pine' as ThemePreset,
      label: t('settings.theme.rosePine'),
      bg: '#191724',
      glow: 'rgba(235, 188, 186, 0.4)',
      dot: '#ebbcba',
    },
    {
      value: 'dracula' as ThemePreset,
      label: t('settings.theme.dracula'),
      bg: '#282a36',
      glow: 'rgba(189, 147, 249, 0.4)',
      dot: '#bd93f9',
    },
  ];
  return (
    <>
      {showSection('appearance', [
        t('settings.themePreset'),
        t('settings.backgroundColor'),
        t('settings.accentColor'),
        t('settings.harmonicPalette'),
        t('settings.glassBlur'),
        'theme',
        'background',
        'reference',
        'blur',
        'color',
        'glass',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='appearance'
            title={t('settings.studio.appearance.title')}
            description={t('settings.studio.appearance.desc')}
          />

          <SettingsGroup>
            {matchesSearch(t('settings.themePreset'), t('settings.themePresetDesc'), 'theme', 'graphite') && (
              <SettingRow
                label={t('settings.themePreset')}
                description={t('settings.themePresetDesc')}
                isModified={isSettingModified(settings, 'themePreset')}
                onReset={() => resetSingle('themePreset')}
                resetTitle={t('settings.studio.resetItem')}>
                <ThemePresetCards
                  options={themeOptions}
                  value={settings.themePreset}
                  onChange={(val) => {
                    if (updateMultiple) {
                      updateMultiple({ themePreset: val, backgroundColor: '' });
                    } else {
                      updateSetting('themePreset', val);
                    }
                  }}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.backgroundColor'),
              t('settings.backgroundColorDesc'),
              'background',
              'light',
              'dark',
              'color',
            ) && (
              <SettingRow
                label={t('settings.backgroundColor')}
                description={t('settings.backgroundColorDesc')}
                isModified={isSettingModified(settings, 'backgroundColor')}
                onReset={() => resetSingle('backgroundColor')}
                resetTitle={t('settings.studio.resetItem')}>
                <div className='flex w-full flex-col gap-2'>
                  <ColorSwatches
                    swatches={BACKGROUND_SWATCHES}
                    showPicker
                    pickerAriaLabel={t('settings.aria.backgroundColor')}
                    value={settings.backgroundColor || effectiveBackground}
                    onChange={(hex) => updateSetting('backgroundColor', hex)}
                  />
                  <span
                    data-testid='surface-mode-badge'
                    className='inline-flex w-fit items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-300'>
                    {t(surfaceMode === 'light' ? 'settings.surfaceModeLight' : 'settings.surfaceModeDark')}
                  </span>
                </div>
              </SettingRow>
            )}

            {matchesSearch(t('settings.accentColor'), t('settings.accentColorDesc'), 'accent', 'color') && (
              <SettingRow
                label={t('settings.accentColor')}
                description={t('settings.accentColorDesc')}
                isModified={isSettingModified(settings, 'accentColor')}
                onReset={() => resetSingle('accentColor')}
                resetTitle={t('settings.studio.resetItem')}>
                <ColorSwatches value={settings.accentColor} onChange={(hex) => updateSetting('accentColor', hex)} />
              </SettingRow>
            )}

            {matchesSearch(t('settings.harmonicPalette'), t('settings.harmonicPaletteDesc'), 'harmonic', 'palette') && (
              <SettingRow
                label={t('settings.harmonicPalette')}
                description={t('settings.harmonicPaletteDesc')}
                isModified={isSettingModified(settings, 'harmonicPalette')}
                onReset={() => resetSingle('harmonicPalette')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.harmonicPalette}
                    ariaLabel={t('settings.aria.harmonicPalette')}
                    onChange={(checked) => updateSetting('harmonicPalette', checked)}
                  />
                }
              />
            )}

            {matchesSearch(t('settings.glassBlur'), t('settings.glassBlurDesc'), 'blur', 'glass') && (
              <SettingRow
                label={t('settings.glassBlur')}
                description={t('settings.glassBlurDesc')}
                isModified={isSettingModified(settings, 'uiGlassBlur')}
                onReset={() => resetSingle('uiGlassBlur')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={4}
                  max={28}
                  step={2}
                  unit='px'
                  defaultValue={DEFAULT_SETTINGS.uiGlassBlur}
                  minLabel={t('settings.studio.scale.crystal')}
                  maxLabel={t('settings.studio.scale.frosted')}
                  value={settings.uiGlassBlur}
                  ariaLabel={t('settings.aria.glassBlur')}
                  onChange={(val) => updateSetting('uiGlassBlur', val)}
                />
              </SettingRow>
            )}
          </SettingsGroup>
        </section>
      )}

      {/* =================================================================
              DOMAIN 3: COSMOS
             ================================================================= */}
      {showSection('cosmos', [
        t('settings.showStars'),
        t('settings.starSize'),
        t('settings.starDensity'),
        t('settings.starSpeed'),
        t('settings.gridMode'),
        t('settings.gridColor'),
        'star',
        'size',
        'cosmos',
        'grid',
        'floor',
        'walls',
        'reference',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='cosmos'
            title={t('settings.studio.cosmos.title')}
            description={t('settings.studio.cosmos.desc')}
          />

          <SettingsGroup>
            {matchesSearch(t('settings.showStars'), t('settings.showStarsDesc'), 'star', 'stars', 'cosmos') && (
              <SettingRow
                label={t('settings.showStars')}
                description={t('settings.showStarsDesc')}
                isModified={isSettingModified(settings, 'showStars')}
                onReset={() => resetSingle('showStars')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showStars}
                    ariaLabel={t('settings.aria.showStars')}
                    onChange={(checked) => {
                      if (checked && settings.starCount === 0 && updateMultiple) {
                        updateMultiple({ showStars: true, starCount: DEFAULT_SETTINGS.starCount });
                      } else {
                        updateSetting('showStars', checked);
                      }
                    }}
                  />
                }
              />
            )}

            {matchesSearch(t('settings.starSize'), t('settings.starSizeDesc'), 'star', 'size', 'cosmos') && (
              <SettingRow
                label={t('settings.starSize')}
                description={t('settings.starSizeDesc')}
                indented
                disabled={!settings.showStars}
                isModified={isSettingModified(settings, 'starSize')}
                onReset={() => resetSingle('starSize')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={1}
                  max={64}
                  step={1}
                  unit='x'
                  disabled={!settings.showStars}
                  defaultValue={DEFAULT_SETTINGS.starSize}
                  minLabel={t('settings.studio.scale.subtle')}
                  maxLabel={t('settings.studio.scale.intense')}
                  value={settings.starSize}
                  ariaLabel={t('settings.aria.starSize')}
                  onChange={(val) => updateSetting('starSize', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(t('settings.starDensity'), t('settings.starDensityDesc'), 'star', 'cosmos') && (
              <SettingRow
                label={t('settings.starDensity')}
                description={t('settings.starDensityDesc')}
                indented
                disabled={!settings.showStars}
                isModified={isSettingModified(settings, 'starCount')}
                onReset={() => resetSingle('starCount')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0}
                  max={3000}
                  step={100}
                  unit='★'
                  disabled={!settings.showStars}
                  defaultValue={DEFAULT_SETTINGS.starCount}
                  minLabel={t('settings.studio.scale.cleanSky')}
                  maxLabel={t('settings.studio.scale.nebula')}
                  value={settings.starCount}
                  ariaLabel={t('settings.aria.starCount')}
                  onChange={(val) => updateSetting('starCount', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(t('settings.starSpeed'), t('settings.starSpeedDesc'), 'star', 'speed') && (
              <SettingRow
                label={t('settings.starSpeed')}
                description={t('settings.starSpeedDesc')}
                indented
                disabled={!settings.showStars}
                isModified={isSettingModified(settings, 'starSpeed')}
                onReset={() => resetSingle('starSpeed')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0}
                  max={3}
                  step={0.1}
                  unit='x'
                  disabled={!settings.showStars}
                  defaultValue={DEFAULT_SETTINGS.starSpeed}
                  minLabel={t('settings.studio.scale.static')}
                  maxLabel={t('settings.studio.scale.warp')}
                  value={settings.starSpeed}
                  ariaLabel={t('settings.aria.starSpeed')}
                  onChange={(val) => updateSetting('starSpeed', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.gridMode'),
              t('settings.gridModeDesc'),
              'grid',
              'floor',
              'walls',
              'reference',
            ) && (
              <SettingRow
                label={t('settings.gridMode')}
                description={t('settings.gridModeDesc')}
                isModified={isSettingModified(settings, 'gridMode')}
                onReset={() => resetSingle('gridMode')}
                resetTitle={t('settings.studio.resetItem')}>
                <SegmentedControl<GridMode>
                  options={[
                    { value: 'off', label: t('settings.gridOff') },
                    { value: 'floor', label: t('settings.gridFloor') },
                    { value: 'room', label: t('settings.gridRoom') },
                  ]}
                  value={settings.gridMode}
                  onChange={(val) => updateSetting('gridMode', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.gridColor'),
              t('settings.gridColorDesc'),
              'grid',
              'color',
              'floor',
              'walls',
              'reference',
            ) && (
              <SettingRow
                label={t('settings.gridColor')}
                description={t('settings.gridColorDesc')}
                indented
                disabled={settings.gridMode === 'off'}
                isModified={isSettingModified(settings, 'gridColor')}
                onReset={() => resetSingle('gridColor')}
                resetTitle={t('settings.studio.resetItem')}>
                <ColorSwatches
                  swatches={['#cbd5e1', '#94a3b8', '#475569', '#38bdf8', '#10b981', '#ec4899', '#f59e0b', '#ffffff']}
                  showPicker
                  pickerAriaLabel={t('settings.aria.gridColor')}
                  value={settings.gridColor || (surfaceMode === 'light' ? '#475569' : '#cbd5e1')}
                  onChange={(hex) => updateSetting('gridColor', hex)}
                />
              </SettingRow>
            )}
          </SettingsGroup>
        </section>
      )}

      {/* =================================================================
              DOMAIN 4: CAMERA & NAVIGATION (3 settings + Live Flight Test)
             ================================================================= */}
      {showSection('camera', [
        t('settings.viewMode'),
        t('settings.d3NodeStyle'),
        t('settings.fov'),
        t('settings.cinematicFlight'),
        'camera',
        'fov',
        '2d',
        '3d',
        'iso',
        'flight',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='camera'
            title={t('settings.studio.tab.camera')}
            description={t('settings.camera.desc')}
          />

          <SettingsGroup>
            {matchesSearch(t('settings.viewMode'), t('settings.viewModeDesc'), '2d', '3d', 'iso', 'view') && (
              <SettingRow
                label={t('settings.viewMode')}
                description={t('settings.viewModeDesc')}
                isModified={isSettingModified(settings, 'viewMode')}
                onReset={() => resetSingle('viewMode')}
                resetTitle={t('settings.studio.resetItem')}>
                <SegmentedControl<ViewMode>
                  value={settings.viewMode}
                  onChange={(val) => updateSetting('viewMode', val)}
                  options={[
                    { label: '3D', value: '3d' },
                    { label: '2D', value: '2d' },
                    { label: 'ISO', value: 'isometric' },
                  ]}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.d3NodeStyle'),
              t('settings.d3NodeStyleDesc'),
              '2d',
              'svg',
              'dots',
              'classic',
              'deluxe',
            ) && (
              <SettingRow
                label={t('settings.d3NodeStyle')}
                description={t('settings.d3NodeStyleDesc')}
                indented
                isModified={isSettingModified(settings, 'd3NodeStyle')}
                onReset={() => resetSingle('d3NodeStyle')}
                resetTitle={t('settings.studio.resetItem')}>
                <SegmentedControl<D3NodeStyle>
                  value={settings.d3NodeStyle}
                  onChange={(val) => updateSetting('d3NodeStyle', val)}
                  options={[
                    { label: t('settings.d3StyleDeluxe'), value: 'deluxe' },
                    { label: t('settings.d3StyleClassic'), value: 'classic' },
                  ]}
                />
              </SettingRow>
            )}

            {matchesSearch(t('settings.fov'), t('settings.fovDesc'), 'fov', 'camera') && (
              <SettingRow
                label={t('settings.fov')}
                description={t('settings.fovDesc')}
                indented
                disabled={isOrthoView}
                isModified={isSettingModified(settings, 'cameraFov')}
                onReset={() => resetSingle('cameraFov')}
                resetTitle={t('settings.studio.resetItem')}
                disabledHint={
                  <>
                    <span>{t('settings.studio.fovOrthoHint')}</span>
                    <ActionButton variant='accent' onClick={() => updateSetting('viewMode', '3d')}>
                      {t('settings.studio.switchTo3d')}
                    </ActionButton>
                  </>
                }>
                <SliderControl
                  min={30}
                  max={90}
                  step={1}
                  unit='°'
                  disabled={isOrthoView}
                  defaultValue={DEFAULT_SETTINGS.cameraFov}
                  minLabel={t('settings.studio.scale.telephoto')}
                  maxLabel={t('settings.studio.scale.wideAngle')}
                  value={settings.cameraFov}
                  ariaLabel={t('settings.aria.cameraFov')}
                  onChange={(val) => updateSetting('cameraFov', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(t('settings.cinematicFlight'), t('settings.cinematicFlightDesc'), 'flight', 'camera') && (
              <SettingRow
                label={t('settings.cinematicFlight')}
                description={t('settings.cinematicFlightDesc')}
                isModified={isSettingModified(settings, 'cinematicFlightDuration')}
                onReset={() => resetSingle('cinematicFlightDuration')}
                resetTitle={t('settings.studio.resetItem')}
                action={
                  <ActionButton variant='accent' onClick={handleTestFlight}>
                    {t('settings.studio.testFlight')}
                  </ActionButton>
                }>
                <SliderControl
                  min={0.5}
                  max={4.5}
                  step={0.1}
                  unit='s'
                  defaultValue={DEFAULT_SETTINGS.cinematicFlightDuration}
                  minLabel={t('settings.studio.scale.snappy')}
                  maxLabel={t('settings.studio.scale.cinematic')}
                  value={settings.cinematicFlightDuration}
                  ariaLabel={t('settings.aria.cinematicFlight')}
                  onChange={(val) => updateSetting('cinematicFlightDuration', val)}
                />
              </SettingRow>
            )}
          </SettingsGroup>
        </section>
      )}
    </>
  );
}
