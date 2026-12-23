import React from 'react';
import { DEFAULT_SETTINGS, type TimeFormat } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import {
  DEGRADATION_TOLERANCE_RANGE,
  OBSERVATION_SECONDS_RANGE,
  RESTORATION_TOLERANCE_RANGE,
} from '@/components/dom/StatusBar/autoQuality';
import { SliderControl, ToggleSwitch, SegmentedControl, SettingRow } from './SettingsControls';
import {
  CollapsibleGroup,
  SectionHero,
  SettingsGroup,
  isSettingModified,
  type SettingsTabBaseProps,
} from './SettingsShared';

export function GeneralTabSection({
  settings,
  updateSetting,
  resetSingle,
  matchesSearch,
  showSection,
  isSearching = false,
}: SettingsTabBaseProps) {
  const { t } = useTranslation();
  const autoQualityAdjustable = settings.autoQuality && settings.showAutoQualityStatusBar;

  const showTimeFormat = matchesSearch(
    t('settings.timeFormat'),
    t('settings.timeFormatDesc'),
    'time',
    '12h',
    '24h',
    'clock',
  );
  const showAutoQuality = matchesSearch(
    t('settings.autoQualityStatusBar'),
    t('settings.autoQualityStatusBarDesc'),
    t('settings.autoQualityDegradationTolerance'),
    t('settings.autoQualityRestorationTolerance'),
    t('settings.autoQualityObservationSeconds'),
    'auto-quality',
    'fps',
    'optimizer',
    'tolerance',
    'degradation',
    'restoration',
    'observation',
    'window',
  );

  const showVideoStudio = matchesSearch(
    t('settings.studio.group.videoStudio'),
    t('settings.videoStageSnap'),
    t('settings.videoStageSnapDesc'),
    t('settings.videoStageSnapThresholdPx'),
    t('settings.videoStageSnapThresholdPxDesc'),
    'video',
    'snap',
    'align',
    'guides',
    'magnet',
  );

  return (
    <>
      {showSection('general', [
        t('settings.timeFormat'),
        t('settings.timeFormatDesc'),
        'time',
        '12h',
        '24h',
        'clock',
        t('settings.autoQualityStatusBar'),
        t('settings.autoQualityStatusBarDesc'),
        t('settings.autoQualityDegradationTolerance'),
        t('settings.autoQualityRestorationTolerance'),
        t('settings.autoQualityObservationSeconds'),
        'auto-quality',
        'fps',
        'optimizer',
        t('settings.studio.group.videoStudio'),
        t('settings.videoStageSnap'),
        t('settings.videoStageSnapThresholdPx'),
        'video',
        'snap',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='general'
            title={t('settings.studio.general.title')}
            description={t('settings.studio.general.desc')}
          />

          {showTimeFormat && (
            <SettingsGroup>
              <SettingRow
                label={t('settings.timeFormat')}
                description={t('settings.timeFormatDesc')}
                isModified={isSettingModified(settings, 'timeFormat')}
                onReset={() => resetSingle('timeFormat')}
                resetTitle={t('settings.studio.resetItem')}>
                <SegmentedControl<TimeFormat>
                  value={settings.timeFormat}
                  onChange={(val) => updateSetting('timeFormat', val)}
                  options={[
                    { label: t('settings.timeFormat.auto'), value: 'auto' },
                    { label: '12h (AM/PM)', value: '12h' },
                    { label: '24h', value: '24h' },
                  ]}
                />
              </SettingRow>
            </SettingsGroup>
          )}

          {showAutoQuality && (
            <CollapsibleGroup title={t('settings.studio.group.autoQuality')} defaultOpen forceOpen={isSearching}>
              {matchesSearch(
                t('settings.autoQualityStatusBar'),
                t('settings.autoQualityStatusBarDesc'),
                'auto-quality',
                'fps',
                'optimizer',
              ) && (
                <SettingRow
                  label={t('settings.autoQualityStatusBar')}
                  description={t('settings.autoQualityStatusBarDesc')}
                  isModified={isSettingModified(settings, 'showAutoQualityStatusBar')}
                  onReset={() => resetSingle('showAutoQualityStatusBar')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.showAutoQualityStatusBar}
                      ariaLabel={t('settings.aria.autoQualityStatusBar')}
                      onChange={(checked) => updateSetting('showAutoQualityStatusBar', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(
                t('settings.autoQualityDegradationTolerance'),
                t('settings.autoQualityRestorationTolerance'),
                t('settings.autoQualityObservationSeconds'),
                'auto-quality',
                'tolerance',
                'degradation',
                'restoration',
                'observation',
                'window',
              ) && (
                <CollapsibleGroup
                  title={t('settings.studio.group.advancedTuning')}
                  defaultOpen={false}
                  forceOpen={isSearching}>
                  {matchesSearch(
                    t('settings.autoQualityDegradationTolerance'),
                    t('settings.autoQualityDegradationToleranceDesc'),
                    'auto-quality',
                    'tolerance',
                    'degradation',
                  ) && (
                    <SettingRow
                      label={t('settings.autoQualityDegradationTolerance')}
                      description={t('settings.autoQualityDegradationToleranceDesc')}
                      indented
                      isModified={isSettingModified(settings, 'autoQualityDegradationTolerance')}
                      onReset={() => resetSingle('autoQualityDegradationTolerance')}
                      resetTitle={t('settings.studio.resetItem')}
                      disabled={!autoQualityAdjustable}
                      disabledHint={autoQualityAdjustable ? undefined : t('settings.autoQualityToleranceDisabledHint')}>
                      <SliderControl
                        min={DEGRADATION_TOLERANCE_RANGE.min}
                        max={DEGRADATION_TOLERANCE_RANGE.max}
                        step={5}
                        unit='%'
                        defaultValue={DEFAULT_SETTINGS.autoQualityDegradationTolerance}
                        minLabel={`${DEGRADATION_TOLERANCE_RANGE.min}%`}
                        maxLabel={`${DEGRADATION_TOLERANCE_RANGE.max}%`}
                        value={settings.autoQualityDegradationTolerance}
                        disabled={!autoQualityAdjustable}
                        ariaLabel={t('settings.aria.autoQualityDegradationTolerance')}
                        onChange={(val) => updateSetting('autoQualityDegradationTolerance', val)}
                      />
                    </SettingRow>
                  )}

                  {matchesSearch(
                    t('settings.autoQualityRestorationTolerance'),
                    t('settings.autoQualityRestorationToleranceDesc'),
                    'auto-quality',
                    'tolerance',
                    'restoration',
                  ) && (
                    <SettingRow
                      label={t('settings.autoQualityRestorationTolerance')}
                      description={t('settings.autoQualityRestorationToleranceDesc')}
                      indented
                      isModified={isSettingModified(settings, 'autoQualityRestorationTolerance')}
                      onReset={() => resetSingle('autoQualityRestorationTolerance')}
                      resetTitle={t('settings.studio.resetItem')}
                      disabled={!autoQualityAdjustable}>
                      <SliderControl
                        min={RESTORATION_TOLERANCE_RANGE.min}
                        max={RESTORATION_TOLERANCE_RANGE.max}
                        step={5}
                        unit='%'
                        defaultValue={DEFAULT_SETTINGS.autoQualityRestorationTolerance}
                        minLabel={`${RESTORATION_TOLERANCE_RANGE.min}%`}
                        maxLabel={`${RESTORATION_TOLERANCE_RANGE.max}%`}
                        value={settings.autoQualityRestorationTolerance}
                        disabled={!autoQualityAdjustable}
                        ariaLabel={t('settings.aria.autoQualityRestorationTolerance')}
                        onChange={(val) => updateSetting('autoQualityRestorationTolerance', val)}
                      />
                    </SettingRow>
                  )}

                  {matchesSearch(
                    t('settings.autoQualityObservationSeconds'),
                    t('settings.autoQualityObservationSecondsDesc'),
                    'auto-quality',
                    'observation',
                    'window',
                  ) && (
                    <SettingRow
                      label={t('settings.autoQualityObservationSeconds')}
                      description={t('settings.autoQualityObservationSecondsDesc')}
                      indented
                      isModified={isSettingModified(settings, 'autoQualityObservationSeconds')}
                      onReset={() => resetSingle('autoQualityObservationSeconds')}
                      resetTitle={t('settings.studio.resetItem')}
                      disabled={!autoQualityAdjustable}>
                      <SliderControl
                        min={OBSERVATION_SECONDS_RANGE.min}
                        max={OBSERVATION_SECONDS_RANGE.max}
                        step={1}
                        unit='s'
                        defaultValue={DEFAULT_SETTINGS.autoQualityObservationSeconds}
                        minLabel={`${OBSERVATION_SECONDS_RANGE.min}s`}
                        maxLabel={`${OBSERVATION_SECONDS_RANGE.max}s`}
                        value={settings.autoQualityObservationSeconds}
                        disabled={!autoQualityAdjustable}
                        ariaLabel={t('settings.aria.autoQualityObservationSeconds')}
                        onChange={(val) => updateSetting('autoQualityObservationSeconds', val)}
                      />
                    </SettingRow>
                  )}
                </CollapsibleGroup>
              )}
            </CollapsibleGroup>
          )}

          {showVideoStudio && (
            <CollapsibleGroup
              title={t('settings.studio.group.videoStudio')}
              defaultOpen={false}
              forceOpen={isSearching}>
              {matchesSearch(t('settings.videoStageSnap'), t('settings.videoStageSnapDesc'), 'video', 'snap') && (
                <SettingRow
                  label={t('settings.videoStageSnap')}
                  description={t('settings.videoStageSnapDesc')}
                  isModified={isSettingModified(settings, 'videoStageSnap')}
                  onReset={() => resetSingle('videoStageSnap')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.videoStageSnap}
                      ariaLabel={t('settings.aria.videoStageSnap')}
                      onChange={(checked) => updateSetting('videoStageSnap', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(
                t('settings.videoStageSnapThresholdPx'),
                t('settings.videoStageSnapThresholdPxDesc'),
                'video',
                'snap',
                'threshold',
                'sensitivity',
              ) && (
                <SettingRow
                  label={t('settings.videoStageSnapThresholdPx')}
                  description={t('settings.videoStageSnapThresholdPxDesc')}
                  indented
                  isModified={isSettingModified(settings, 'videoStageSnapThresholdPx')}
                  onReset={() => resetSingle('videoStageSnapThresholdPx')}
                  resetTitle={t('settings.studio.resetItem')}
                  disabled={!settings.videoStageSnap}>
                  <SliderControl
                    min={2}
                    max={24}
                    step={1}
                    unit='px'
                    defaultValue={DEFAULT_SETTINGS.videoStageSnapThresholdPx}
                    minLabel='2px'
                    maxLabel='24px'
                    value={settings.videoStageSnapThresholdPx}
                    disabled={!settings.videoStageSnap}
                    ariaLabel={t('settings.aria.videoStageSnapThresholdPx')}
                    onChange={(val) => updateSetting('videoStageSnapThresholdPx', val)}
                  />
                </SettingRow>
              )}
            </CollapsibleGroup>
          )}
        </section>
      )}
    </>
  );
}
