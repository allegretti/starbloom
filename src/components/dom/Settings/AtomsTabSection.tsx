import React from 'react';
import {
  DEFAULT_SETTINGS,
  type IconStyle,
  type LodMode,
  type LabelMode,
  type BadgeMode,
} from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { SliderControl, ToggleSwitch, SegmentedControl, SettingRow } from './SettingsControls';
import {
  ActionButton,
  CollapsibleGroup,
  SectionHero,
  isSettingModified,
  type SettingsTabBaseProps,
} from './SettingsShared';

export interface AtomsTabSectionProps extends SettingsTabBaseProps {
  isNodeZoomActive: boolean;
  handleToggleNodeZoom: () => void;
  exemplarNodeIds: string[];
  handleCycleExemplarNode: () => void;
}

export function AtomsTabSection({
  settings,
  updateSetting,
  resetSingle,
  matchesSearch,
  showSection,
  isSearching = false,
  isNodeZoomActive,
  handleToggleNodeZoom,
  exemplarNodeIds,
  handleCycleExemplarNode,
}: AtomsTabSectionProps) {
  const { t } = useTranslation();
  const showGeometryGroup = matchesSearch(
    t('settings.iconStyle'),
    t('settings.iconStyleDesc'),
    t('settings.iconScale'),
    t('settings.iconScaleDesc'),
    t('settings.proportionalSizing'),
    t('settings.proportionalSizingDesc'),
    t('settings.minNodeScale'),
    t('settings.maxNodeScale'),
    t('settings.hqMaterials'),
    t('settings.rotateOrbitals'),
    t('settings.iconInheritance'),
    t('settings.lodMode'),
    'icon',
    'wireframe',
    'extrude',
    'scale',
    'size',
    'pbr',
    'orbital',
    'inherit',
    'lod',
    'sprite',
    'impostor',
  );
  const showPlatesGroup = matchesSearch(
    t('settings.labelVisibility'),
    t('settings.labelDistance'),
    t('settings.addedLabelFadeIn'),
    t('settings.addedLabelHold'),
    t('settings.addedLabelFadeOut'),
    t('settings.badgeMode'),
    t('settings.virtualizeLabels'),
    'label',
    'text',
    'distance',
    'fade',
    'badge',
    'dot',
    'virtual',
    'troika',
  );
  return (
    <>
      {showSection('atoms', [
        t('settings.iconStyle'),
        t('settings.iconScale'),
        t('settings.proportionalSizing'),
        t('settings.minNodeScale'),
        t('settings.maxNodeScale'),
        t('settings.hqMaterials'),
        t('settings.rotateOrbitals'),
        t('settings.iconInheritance'),
        t('settings.lodMode'),
        t('settings.virtualizeLabels'),
        t('settings.labelVisibility'),
        t('settings.labelDistance'),
        t('settings.addedLabelFadeIn'),
        t('settings.addedLabelHold'),
        t('settings.addedLabelFadeOut'),
        t('settings.badgeMode'),
        'icon',
        'atom',
        'label',
        'badge',
        'pbr',
        'orbital',
        'lod',
        'sprite',
        'impostor',
        'virtual',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='atoms'
            title={t('settings.studio.atoms.title')}
            description={t('settings.studio.atoms.desc')}
            actions={
              <>
                <ActionButton
                  variant={isNodeZoomActive ? 'accent' : 'ghost'}
                  onClick={handleToggleNodeZoom}
                  aria-pressed={isNodeZoomActive}>
                  🔍 {isNodeZoomActive ? t('settings.studio.nodeZoomActive') : t('settings.studio.nodeZoom')}
                </ActionButton>
                {isNodeZoomActive && exemplarNodeIds.length > 1 && (
                  <ActionButton variant='ghost' onClick={handleCycleExemplarNode}>
                    {t('settings.studio.nextNode')}
                  </ActionButton>
                )}
              </>
            }
          />

          {showGeometryGroup && (
            <CollapsibleGroup title={t('settings.studio.group.geometry')} defaultOpen forceOpen={isSearching}>
              {matchesSearch(t('settings.iconStyle'), t('settings.iconStyleDesc'), 'icon', 'wireframe', 'extrude') && (
                <SettingRow
                  label={t('settings.iconStyle')}
                  description={t('settings.iconStyleDesc')}
                  isModified={isSettingModified(settings, 'iconStyle')}
                  onReset={() => resetSingle('iconStyle')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SegmentedControl<IconStyle>
                    value={settings.iconStyle}
                    onChange={(val) => updateSetting('iconStyle', val)}
                    options={[
                      { label: t('settings.iconStyle.sandwich'), value: 'sandwich' },
                      { label: t('settings.iconStyle.extrude'), value: 'extrude' },
                      { label: t('settings.iconStyle.flat'), value: 'flat' },
                      { label: t('settings.iconStyle.wireframe'), value: 'wireframe' },
                      { label: t('settings.iconStyle.tetrahedron'), value: 'tetrahedron' },
                      { label: t('settings.iconStyle.cube'), value: 'cube' },
                    ]}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.iconScale'), t('settings.iconScaleDesc'), 'scale', 'icon') && (
                <SettingRow
                  label={t('settings.iconScale')}
                  description={t('settings.iconScaleDesc')}
                  isModified={isSettingModified(settings, 'iconScale')}
                  onReset={() => resetSingle('iconScale')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.4}
                    max={1.6}
                    step={0.05}
                    unit='x'
                    defaultValue={DEFAULT_SETTINGS.iconScale}
                    minLabel='0.4x'
                    maxLabel='1.6x'
                    value={settings.iconScale}
                    ariaLabel={t('settings.aria.iconScale')}
                    onChange={(val) => updateSetting('iconScale', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.proportionalSizing'),
                t('settings.proportionalSizingDesc'),
                'size',
                'weight',
                'proportional',
              ) && (
                <SettingRow
                  label={t('settings.proportionalSizing')}
                  description={t('settings.proportionalSizingDesc')}
                  isModified={isSettingModified(settings, 'proportionalSizing')}
                  onReset={() => resetSingle('proportionalSizing')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.proportionalSizing}
                      ariaLabel={t('settings.aria.proportionalSizing')}
                      onChange={(checked) => updateSetting('proportionalSizing', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(t('settings.minNodeScale'), t('settings.minNodeScaleDesc'), 'min', 'scale', 'size') && (
                <SettingRow
                  label={t('settings.minNodeScale')}
                  description={t('settings.minNodeScaleDesc')}
                  indented
                  disabled={!settings.proportionalSizing}
                  disabledHint={<span>{t('settings.proportionalDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'minNodeScale')}
                  onReset={() => resetSingle('minNodeScale')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.3}
                    max={1.2}
                    step={0.05}
                    unit='x'
                    defaultValue={DEFAULT_SETTINGS.minNodeScale}
                    minLabel='0.3x'
                    maxLabel='1.2x'
                    value={settings.minNodeScale}
                    ariaLabel={t('settings.aria.minNodeScale')}
                    disabled={!settings.proportionalSizing}
                    onChange={(val) => updateSetting('minNodeScale', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.maxNodeScale'), t('settings.maxNodeScaleDesc'), 'max', 'scale', 'size') && (
                <SettingRow
                  label={t('settings.maxNodeScale')}
                  description={t('settings.maxNodeScaleDesc')}
                  indented
                  disabled={!settings.proportionalSizing}
                  disabledHint={<span>{t('settings.proportionalDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'maxNodeScale')}
                  onReset={() => resetSingle('maxNodeScale')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={1.2}
                    max={4.0}
                    step={0.1}
                    unit='x'
                    defaultValue={DEFAULT_SETTINGS.maxNodeScale}
                    minLabel='1.2x'
                    maxLabel='4.0x'
                    value={settings.maxNodeScale}
                    ariaLabel={t('settings.aria.maxNodeScale')}
                    disabled={!settings.proportionalSizing}
                    onChange={(val) => updateSetting('maxNodeScale', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.hqMaterials'), t('settings.hqMaterialsDesc'), 'pbr', 'material') && (
                <SettingRow
                  label={t('settings.hqMaterials')}
                  description={t('settings.hqMaterialsDesc')}
                  isModified={isSettingModified(settings, 'highQualityMaterials')}
                  onReset={() => resetSingle('highQualityMaterials')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.highQualityMaterials}
                      ariaLabel={t('settings.aria.hqMaterials')}
                      onChange={(checked) => updateSetting('highQualityMaterials', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(t('settings.rotateOrbitals'), t('settings.rotateOrbitalsDesc'), 'orbital', 'spin') && (
                <SettingRow
                  label={t('settings.rotateOrbitals')}
                  description={t('settings.rotateOrbitalsDesc')}
                  isModified={isSettingModified(settings, 'rotateOrbitals')}
                  onReset={() => resetSingle('rotateOrbitals')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.rotateOrbitals}
                      ariaLabel={t('settings.aria.rotateOrbitals')}
                      onChange={(checked) => updateSetting('rotateOrbitals', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(t('settings.iconInheritance'), t('settings.iconInheritanceDesc'), 'inherit', 'icon') && (
                <SettingRow
                  label={t('settings.iconInheritance')}
                  description={t('settings.iconInheritanceDesc')}
                  isModified={isSettingModified(settings, 'iconInheritance')}
                  onReset={() => resetSingle('iconInheritance')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.iconInheritance}
                      ariaLabel={t('settings.aria.iconInheritance')}
                      onChange={(checked) => updateSetting('iconInheritance', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(
                t('settings.lodMode'),
                t('settings.lodModeDesc'),
                'lod',
                'sprite',
                'impostor',
                'distance',
                'performance',
              ) && (
                <SettingRow
                  label={t('settings.lodMode')}
                  description={t('settings.lodModeDesc')}
                  isModified={isSettingModified(settings, 'lodMode')}
                  onReset={() => resetSingle('lodMode')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SegmentedControl<LodMode>
                    value={settings.lodMode}
                    onChange={(val) => updateSetting('lodMode', val)}
                    options={[
                      { label: t('settings.lodMode.off'), value: 'off' },
                      { label: t('settings.lodMode.balanced'), value: 'balanced' },
                      { label: t('settings.lodMode.aggressive'), value: 'aggressive' },
                    ]}
                  />
                </SettingRow>
              )}
            </CollapsibleGroup>
          )}

          {showPlatesGroup && (
            <CollapsibleGroup title={t('settings.studio.group.plates')} defaultOpen={false} forceOpen={isSearching}>
              {matchesSearch(t('settings.labelVisibility'), t('settings.labelVisibilityDesc'), 'label', 'text') && (
                <SettingRow
                  label={t('settings.labelVisibility')}
                  description={t('settings.labelVisibilityDesc')}
                  isModified={isSettingModified(settings, 'labelMode')}
                  onReset={() => resetSingle('labelMode')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SegmentedControl<LabelMode>
                    value={settings.labelMode}
                    onChange={(val) => updateSetting('labelMode', val)}
                    options={[
                      { label: t('settings.labelMode.proximity'), value: 'proximity' },
                      { label: t('settings.labelMode.always'), value: 'always' },
                      { label: t('settings.labelMode.hidden'), value: 'hidden' },
                    ]}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.labelDistance'),
                t('settings.labelDistanceDesc'),
                'label',
                'distance',
                'zoom',
              ) && (
                <SettingRow
                  label={t('settings.labelDistance')}
                  description={t('settings.labelDistanceDesc')}
                  indented
                  disabled={settings.labelMode !== 'proximity'}
                  disabledHint={<span>{t('settings.labelDistanceDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'labelDistance')}
                  onReset={() => resetSingle('labelDistance')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={15}
                    max={150}
                    step={5}
                    unit=''
                    defaultValue={DEFAULT_SETTINGS.labelDistance}
                    minLabel='15'
                    maxLabel='150'
                    value={settings.labelDistance}
                    ariaLabel={t('settings.aria.labelDistance')}
                    disabled={settings.labelMode !== 'proximity'}
                    onChange={(val) => updateSetting('labelDistance', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.addedLabelFadeIn'),
                t('settings.addedLabelFadeInDesc'),
                'label',
                'fade',
                'added',
                'sprout',
              ) && (
                <SettingRow
                  label={t('settings.addedLabelFadeIn')}
                  description={t('settings.addedLabelFadeInDesc')}
                  isModified={isSettingModified(settings, 'addedLabelFadeIn')}
                  onReset={() => resetSingle('addedLabelFadeIn')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={50}
                    max={1000}
                    step={25}
                    unit='ms'
                    defaultValue={DEFAULT_SETTINGS.addedLabelFadeIn}
                    minLabel='50ms'
                    maxLabel='1000ms'
                    value={settings.addedLabelFadeIn}
                    ariaLabel={t('settings.aria.addedLabelFadeIn')}
                    onChange={(val) => updateSetting('addedLabelFadeIn', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.addedLabelHold'),
                t('settings.addedLabelHoldDesc'),
                'label',
                'hold',
                'duration',
                'added',
              ) && (
                <SettingRow
                  label={t('settings.addedLabelHold')}
                  description={t('settings.addedLabelHoldDesc')}
                  isModified={isSettingModified(settings, 'addedLabelHold')}
                  onReset={() => resetSingle('addedLabelHold')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={200}
                    max={4000}
                    step={100}
                    unit='ms'
                    defaultValue={DEFAULT_SETTINGS.addedLabelHold}
                    minLabel='200ms'
                    maxLabel='4000ms'
                    value={settings.addedLabelHold}
                    ariaLabel={t('settings.aria.addedLabelHold')}
                    onChange={(val) => updateSetting('addedLabelHold', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.addedLabelFadeOut'),
                t('settings.addedLabelFadeOutDesc'),
                'label',
                'fade',
                'out',
                'added',
              ) && (
                <SettingRow
                  label={t('settings.addedLabelFadeOut')}
                  description={t('settings.addedLabelFadeOutDesc')}
                  isModified={isSettingModified(settings, 'addedLabelFadeOut')}
                  onReset={() => resetSingle('addedLabelFadeOut')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={200}
                    max={4000}
                    step={100}
                    unit='ms'
                    defaultValue={DEFAULT_SETTINGS.addedLabelFadeOut}
                    minLabel='200ms'
                    maxLabel='4000ms'
                    value={settings.addedLabelFadeOut}
                    ariaLabel={t('settings.aria.addedLabelFadeOut')}
                    onChange={(val) => updateSetting('addedLabelFadeOut', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.badgeMode'), t('settings.badgeModeDesc'), 'badge', 'dot') && (
                <SettingRow
                  label={t('settings.badgeMode')}
                  description={t('settings.badgeModeDesc')}
                  isModified={isSettingModified(settings, 'badgeMode')}
                  onReset={() => resetSingle('badgeMode')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SegmentedControl<BadgeMode>
                    value={settings.badgeMode}
                    onChange={(val) => updateSetting('badgeMode', val)}
                    options={[
                      { label: t('settings.badgeMode.full'), value: 'full' },
                      { label: t('settings.badgeMode.simple'), value: 'simple' },
                      { label: t('settings.badgeMode.hidden'), value: 'hidden' },
                    ]}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.virtualizeLabels'),
                t('settings.virtualizeLabelsDesc'),
                'virtual',
                'label',
                'text',
                'troika',
                'performance',
              ) && (
                <SettingRow
                  label={t('settings.virtualizeLabels')}
                  description={t('settings.virtualizeLabelsDesc')}
                  isModified={isSettingModified(settings, 'virtualizeLabels')}
                  onReset={() => resetSingle('virtualizeLabels')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.virtualizeLabels}
                      ariaLabel={t('settings.aria.virtualizeLabels')}
                      onChange={(checked) => updateSetting('virtualizeLabels', checked)}
                    />
                  }
                />
              )}
            </CollapsibleGroup>
          )}
        </section>
      )}
    </>
  );
}
