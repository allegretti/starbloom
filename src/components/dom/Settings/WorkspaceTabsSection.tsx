import React, { type ChangeEvent, type RefObject } from 'react';
import {
  DEFAULT_SETTINGS,
  SETTINGS_PRESETS,
  type PresetKey,
  type TimelineIdleSkipHours,
  type TimelineTimePacing,
} from '@/context/SettingsContext';
import { strictnessToThreshold } from '@/lib/complexityThreshold';
import { useTranslation } from '@/i18n/I18nContext';
import type { MessageKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { SliderControl, ToggleSwitch, SegmentedControl, SettingRow } from './SettingsControls';
import {
  ActionButton,
  CollapsibleGroup,
  SectionHero,
  SettingsGroup,
  isSettingModified,
  type PendingAction,
  type SettingsTabBaseProps,
} from './SettingsShared';

export interface WorkspaceTabsSectionProps extends SettingsTabBaseProps {
  isSimulatingDiff: boolean;
  handleSimulateDiff: () => void;
  activePreset: PresetKey | 'custom';
  requestPreset: (presetKey: PresetKey) => void;
  copied: boolean;
  handleCopyJson: () => void;
  handleDownloadJson: () => void;
  fileInputRef: RefObject<HTMLInputElement>;
  handleUploadFile: (e: ChangeEvent<HTMLInputElement>) => void;
  jsonInput: string;
  setJsonInput: (value: string) => void;
  handleImportJson: () => void;
  importStatus: { ok: boolean; text: string } | null;
  setPendingAction: (action: PendingAction) => void;
}

export function WorkspaceTabsSection({
  settings,
  updateSetting,
  resetSingle,
  matchesSearch,
  showSection,
  isSearching = false,
  isSimulatingDiff,
  handleSimulateDiff,
  activePreset,
  requestPreset,
  copied,
  handleCopyJson,
  handleDownloadJson,
  fileInputRef,
  handleUploadFile,
  jsonInput,
  setJsonInput,
  handleImportJson,
  importStatus,
  setPendingAction,
}: WorkspaceTabsSectionProps) {
  const { t } = useTranslation();
  const showBackupGroup = matchesSearch(
    t('settings.exportConfig'),
    t('settings.importConfig'),
    'export',
    'import',
    'json',
    'backup',
  );
  return (
    <>
      {showSection('project', [
        t('settings.autoFitToScreen'),
        t('settings.autoFitToScreenDesc'),
        'auto-fit',
        'framing',
        'zoom',
        t('settings.cameraFollowNewNodes'),
        t('settings.cameraFollowNewNodesDesc'),
        'follow',
        'orbit',
        'new-nodes',
        t('settings.occlusionCulling'),
        t('settings.occlusionCullingDesc'),
        'occlusion-culling',
        'culling',
        'distance',
        t('settings.occlusionCullingDistance'),
        t('settings.occlusionCullingDistanceDesc'),
        'threshold',
        'project',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='project'
            title={t('settings.studio.project.title')}
            description={t('settings.studio.project.desc')}
          />

          <SettingsGroup>
            {matchesSearch(
              t('settings.autoFitToScreen'),
              t('settings.autoFitToScreenDesc'),
              'auto-fit',
              'framing',
              'zoom',
            ) && (
              <SettingRow
                label={t('settings.autoFitToScreen')}
                description={t('settings.autoFitToScreenDesc')}
                isModified={isSettingModified(settings, 'autoFitToScreen')}
                onReset={() => resetSingle('autoFitToScreen')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.autoFitToScreen}
                    ariaLabel={t('settings.aria.autoFitToScreen')}
                    onChange={(checked) => updateSetting('autoFitToScreen', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.autoFitMaxZoom'),
              t('settings.autoFitMaxZoomDesc'),
              'auto-fit',
              'zoom',
              'clamp',
            ) && (
              <SettingRow
                label={t('settings.autoFitMaxZoom')}
                description={t('settings.autoFitMaxZoomDesc')}
                indented
                isModified={isSettingModified(settings, 'autoFitMaxZoom')}
                onReset={() => resetSingle('autoFitMaxZoom')}
                resetTitle={t('settings.studio.resetItem')}
                disabled={!settings.autoFitToScreen}
                disabledHint={t('settings.autoFitMaxZoomDisabledHint')}>
                <SliderControl
                  min={100}
                  max={800}
                  step={25}
                  unit='%'
                  defaultValue={DEFAULT_SETTINGS.autoFitMaxZoom}
                  minLabel={'100%'}
                  maxLabel={'800%'}
                  value={settings.autoFitMaxZoom}
                  disabled={!settings.autoFitToScreen}
                  ariaLabel={t('settings.aria.autoFitMaxZoom')}
                  onChange={(val) => updateSetting('autoFitMaxZoom', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.cameraFollowNewNodes'),
              t('settings.cameraFollowNewNodesDesc'),
              'follow',
              'orbit',
              'new-nodes',
            ) && (
              <SettingRow
                label={t('settings.cameraFollowNewNodes')}
                description={t('settings.cameraFollowNewNodesDesc')}
                isModified={isSettingModified(settings, 'cameraFollowNewNodes')}
                onReset={() => resetSingle('cameraFollowNewNodes')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.cameraFollowNewNodes}
                    ariaLabel={t('settings.aria.cameraFollowNewNodes')}
                    onChange={(checked) => updateSetting('cameraFollowNewNodes', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.occlusionCulling'),
              t('settings.occlusionCullingDesc'),
              'occlusion-culling',
              'culling',
            ) && (
              <SettingRow
                label={t('settings.occlusionCulling')}
                description={t('settings.occlusionCullingDesc')}
                isModified={isSettingModified(settings, 'occlusionCulling')}
                onReset={() => resetSingle('occlusionCulling')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.occlusionCulling}
                    ariaLabel={t('settings.aria.occlusionCulling')}
                    onChange={(checked) => updateSetting('occlusionCulling', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.occlusionCullingDistance'),
              t('settings.occlusionCullingDistanceDesc'),
              'occlusion-culling-distance',
              'distance',
              'threshold',
            ) && (
              <SettingRow
                label={t('settings.occlusionCullingDistance')}
                description={t('settings.occlusionCullingDistanceDesc')}
                indented
                isModified={isSettingModified(settings, 'occlusionCullingDistance')}
                onReset={() => resetSingle('occlusionCullingDistance')}
                resetTitle={t('settings.studio.resetItem')}
                disabled={!settings.occlusionCulling}
                disabledHint={t('settings.occlusionCullingDistanceDisabledHint')}>
                <SliderControl
                  min={100}
                  max={2000}
                  step={50}
                  defaultValue={DEFAULT_SETTINGS.occlusionCullingDistance}
                  minLabel={'100 units'}
                  maxLabel={'2000 units'}
                  value={settings.occlusionCullingDistance}
                  disabled={!settings.occlusionCulling}
                  ariaLabel={t('settings.aria.occlusionCullingDistance')}
                  onChange={(val) => updateSetting('occlusionCullingDistance', val)}
                />
              </SettingRow>
            )}
          </SettingsGroup>
        </section>
      )}

      {/* =================================================================
              DOMAIN 6: DIAGNOSTICS
             ================================================================= */}
      {showSection('diagnostics', [
        t('settings.studio.tab.diagnostics'),
        t('settings.showAuditHalos'),
        t('settings.showAuditHalosDesc'),
        t('settings.showOutdatedHalos'),
        t('settings.showOutdatedHalosDesc'),
        t('settings.showComplexityHalos'),
        t('settings.showComplexityHalosDesc'),
        t('settings.treatHighComplexityAsError'),
        t('settings.treatHighComplexityAsErrorDesc'),
        t('settings.complexityStrictness'),
        t('settings.complexityStrictnessDesc'),
        'diagnostic',
        'halo',
        'outdated',
        'deprecated',
        'complexity',
        'strictness',
        'threshold',
        'cve',
        'security',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='diagnostics'
            title={t('settings.studio.diagnostics.title')}
            description={t('settings.studio.diagnostics.desc')}
          />

          <CollapsibleGroup title={t('settings.studio.group.halos')} defaultOpen forceOpen={isSearching}>
            {matchesSearch(
              t('settings.showAuditHalos'),
              t('settings.showAuditHalosDesc'),
              'audit',
              'security',
              'cve',
              'halo',
            ) && (
              <SettingRow
                label={t('settings.showAuditHalos')}
                description={t('settings.showAuditHalosDesc')}
                isModified={isSettingModified(settings, 'showAuditHalos')}
                onReset={() => resetSingle('showAuditHalos')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showAuditHalos}
                    ariaLabel={t('settings.aria.showAuditHalos')}
                    onChange={(checked) => updateSetting('showAuditHalos', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.showOutdatedHalos'),
              t('settings.showOutdatedHalosDesc'),
              'outdated',
              'deprecated',
              'stale',
              'halo',
            ) && (
              <SettingRow
                label={t('settings.showOutdatedHalos')}
                description={t('settings.showOutdatedHalosDesc')}
                isModified={isSettingModified(settings, 'showOutdatedHalos')}
                onReset={() => resetSingle('showOutdatedHalos')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showOutdatedHalos}
                    ariaLabel={t('settings.aria.showOutdatedHalos')}
                    onChange={(checked) => updateSetting('showOutdatedHalos', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.showComplexityHalos'),
              t('settings.showComplexityHalosDesc'),
              'complexity',
              'quality',
              'hotspot',
              'halo',
            ) && (
              <SettingRow
                label={t('settings.showComplexityHalos')}
                description={t('settings.showComplexityHalosDesc')}
                isModified={isSettingModified(settings, 'showComplexityHalos')}
                onReset={() => resetSingle('showComplexityHalos')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showComplexityHalos}
                    ariaLabel={t('settings.aria.showComplexityHalos')}
                    onChange={(checked) => updateSetting('showComplexityHalos', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.treatHighComplexityAsError'),
              t('settings.treatHighComplexityAsErrorDesc'),
              'complexity',
              'error',
              'halo',
            ) && (
              <SettingRow
                label={t('settings.treatHighComplexityAsError')}
                description={t('settings.treatHighComplexityAsErrorDesc')}
                isModified={isSettingModified(settings, 'treatHighComplexityAsError')}
                onReset={() => resetSingle('treatHighComplexityAsError')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.treatHighComplexityAsError}
                    ariaLabel={t('settings.aria.treatHighComplexityAsError')}
                    onChange={(checked) => updateSetting('treatHighComplexityAsError', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.complexityStrictness'),
              t('settings.complexityStrictnessDesc'),
              'complexity',
              'strictness',
              'threshold',
              'quality',
            ) && (
              <SettingRow
                label={t('settings.complexityStrictness')}
                description={t('settings.complexityStrictnessDesc')}
                isModified={isSettingModified(settings, 'complexityStrictness')}
                onReset={() => resetSingle('complexityStrictness')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={DEFAULT_SETTINGS.complexityStrictness}
                  minLabel={t('quality.strictnessPermissive')}
                  maxLabel={t('quality.strictnessStrict')}
                  value={settings.complexityStrictness}
                  ariaLabel={t('settings.aria.complexityStrictness')}
                  formatValue={(v) =>
                    v <= 0 ? `0% (${t('quality.strictnessOff')})` : `${v}% (≥${strictnessToThreshold(v)})`
                  }
                  onChange={(val) => updateSetting('complexityStrictness', val)}
                />
              </SettingRow>
            )}
          </CollapsibleGroup>
        </section>
      )}

      {/* =================================================================
              DOMAIN 6: DIFF
             ================================================================= */}
      {showSection('diff', [
        t('settings.diffHalos'),
        t('settings.sparkles'),
        t('settings.diffTransition'),
        t('settings.diffStagger'),
        t('settings.timelineCameraFollow'),
        t('settings.loadRemoteAvatars'),
        t('settings.timelineBeamDuration'),
        t('settings.timelineTimePacing'),
        t('settings.timelineIdleSkip'),
        t('settings.timelineIdleSkipHours'),
        'diff',
        'sparkle',
        'stagger',
        'timeline',
        'pacing',
        'chronological',
        'idle',
        'avatar',
        'laser',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='diff'
            title={t('settings.studio.diff.title')}
            description={t('settings.studio.diff.desc')}
            actions={
              <ActionButton variant={isSimulatingDiff ? 'primary' : 'accent'} onClick={handleSimulateDiff}>
                {isSimulatingDiff ? t('settings.studio.simulatingDiff') : t('settings.studio.simulateDiff')}
              </ActionButton>
            }
          />

          <CollapsibleGroup title={t('settings.studio.group.diffFx')} defaultOpen forceOpen={isSearching}>
            {matchesSearch(t('settings.diffHalos'), t('settings.diffHalosDesc'), 'diff', 'halo') && (
              <SettingRow
                label={t('settings.diffHalos')}
                description={t('settings.diffHalosDesc')}
                isModified={isSettingModified(settings, 'showDiffHalos')}
                onReset={() => resetSingle('showDiffHalos')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showDiffHalos}
                    ariaLabel={t('settings.aria.diffHalos')}
                    onChange={(checked) => updateSetting('showDiffHalos', checked)}
                  />
                }
              />
            )}

            {matchesSearch(t('settings.sparkles'), t('settings.sparklesDesc'), 'sparkle', 'particle') && (
              <SettingRow
                label={t('settings.sparkles')}
                description={t('settings.sparklesDesc')}
                isModified={isSettingModified(settings, 'showSparkles')}
                onReset={() => resetSingle('showSparkles')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.showSparkles}
                    ariaLabel={t('settings.aria.sparkles')}
                    onChange={(checked) => updateSetting('showSparkles', checked)}
                  />
                }
              />
            )}

            {matchesSearch(t('settings.diffTransition'), t('settings.diffTransitionDesc'), 'diff', 'transition') && (
              <SettingRow
                label={t('settings.diffTransition')}
                description={t('settings.diffTransitionDesc')}
                isModified={isSettingModified(settings, 'diffTransitionDuration')}
                onReset={() => resetSingle('diffTransitionDuration')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0.15}
                  max={2.0}
                  step={0.05}
                  unit='s'
                  defaultValue={DEFAULT_SETTINGS.diffTransitionDuration}
                  minLabel={t('settings.studio.scale.snappy')}
                  maxLabel={t('settings.studio.scale.cinematic')}
                  value={settings.diffTransitionDuration}
                  ariaLabel={t('settings.aria.diffTransition')}
                  onChange={(val) => updateSetting('diffTransitionDuration', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(t('settings.diffStagger'), t('settings.diffStaggerDesc'), 'diff', 'stagger') && (
              <SettingRow
                label={t('settings.diffStagger')}
                description={t('settings.diffStaggerDesc')}
                isModified={isSettingModified(settings, 'diffStaggerMs')}
                onReset={() => resetSingle('diffStaggerMs')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0}
                  max={1000}
                  step={25}
                  unit='ms'
                  defaultValue={DEFAULT_SETTINGS.diffStaggerMs}
                  minLabel='0ms'
                  maxLabel='1000ms'
                  value={settings.diffStaggerMs}
                  ariaLabel={t('settings.aria.diffStagger')}
                  onChange={(val) => updateSetting('diffStaggerMs', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.timelineCameraFollow'),
              t('settings.timelineCameraFollowDesc'),
              'timeline',
              'camera',
              'avatar',
            ) && (
              <SettingRow
                label={t('settings.timelineCameraFollow')}
                description={t('settings.timelineCameraFollowDesc')}
                isModified={isSettingModified(settings, 'timelineCameraFollow')}
                onReset={() => resetSingle('timelineCameraFollow')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.timelineCameraFollow}
                    ariaLabel={t('settings.aria.timelineCameraFollow')}
                    onChange={(checked) => updateSetting('timelineCameraFollow', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.loadRemoteAvatars'),
              t('settings.loadRemoteAvatarsDesc'),
              'timeline',
              'avatar',
              'image',
              'offline',
              'privacy',
            ) && (
              <SettingRow
                label={t('settings.loadRemoteAvatars')}
                description={t('settings.loadRemoteAvatarsDesc')}
                isModified={isSettingModified(settings, 'loadRemoteAvatars')}
                onReset={() => resetSingle('loadRemoteAvatars')}
                resetTitle={t('settings.studio.resetItem')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.loadRemoteAvatars}
                    ariaLabel={t('settings.aria.loadRemoteAvatars')}
                    onChange={(checked) => updateSetting('loadRemoteAvatars', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.timelineBeamDuration'),
              t('settings.timelineBeamDurationDesc'),
              'timeline',
              'laser',
              'beam',
              'avatar',
            ) && (
              <SettingRow
                label={t('settings.timelineBeamDuration')}
                description={t('settings.timelineBeamDurationDesc')}
                isModified={isSettingModified(settings, 'timelineBeamDuration')}
                onReset={() => resetSingle('timelineBeamDuration')}
                resetTitle={t('settings.studio.resetItem')}>
                <SliderControl
                  min={0.5}
                  max={4.0}
                  step={0.1}
                  unit='s'
                  defaultValue={DEFAULT_SETTINGS.timelineBeamDuration}
                  minLabel='0.5s'
                  maxLabel='4.0s'
                  value={settings.timelineBeamDuration}
                  ariaLabel={t('settings.aria.timelineBeamDuration')}
                  onChange={(val) => updateSetting('timelineBeamDuration', val)}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.timelineTimePacing'),
              t('settings.timelineTimePacingDesc'),
              'timeline',
              'pacing',
              'even',
              'chronological',
              'gource',
            ) && (
              <SettingRow
                label={t('settings.timelineTimePacing')}
                description={t('settings.timelineTimePacingDesc')}
                isModified={isSettingModified(settings, 'timelineTimePacing')}
                onReset={() => resetSingle('timelineTimePacing')}
                resetTitle={t('settings.studio.resetItem')}>
                <SegmentedControl<TimelineTimePacing>
                  value={settings.timelineTimePacing}
                  onChange={(val) => updateSetting('timelineTimePacing', val)}
                  options={[
                    { value: 'even', label: t('settings.timelinePacingEven') },
                    { value: 'chronological', label: t('settings.timelinePacingChronological') },
                  ]}
                />
              </SettingRow>
            )}

            {matchesSearch(
              t('settings.timelineIdleSkip'),
              t('settings.timelineIdleSkipDesc'),
              'timeline',
              'idle',
              'skip',
              'gap',
              'chronological',
            ) && (
              <SettingRow
                label={t('settings.timelineIdleSkip')}
                description={t('settings.timelineIdleSkipDesc')}
                indented
                isModified={isSettingModified(settings, 'timelineIdleSkip')}
                onReset={() => resetSingle('timelineIdleSkip')}
                resetTitle={t('settings.studio.resetItem')}
                disabled={settings.timelineTimePacing !== 'chronological'}
                disabledHint={t('settings.timelineIdleSkipDisabledHint')}
                inlineControl={
                  <ToggleSwitch
                    checked={settings.timelineIdleSkip}
                    disabled={settings.timelineTimePacing !== 'chronological'}
                    ariaLabel={t('settings.aria.timelineIdleSkip')}
                    onChange={(checked) => updateSetting('timelineIdleSkip', checked)}
                  />
                }
              />
            )}

            {matchesSearch(
              t('settings.timelineIdleSkipHours'),
              t('settings.timelineIdleSkipHoursDesc'),
              'timeline',
              'idle',
              'gap',
              'hours',
            ) && (
              <SettingRow
                label={t('settings.timelineIdleSkipHours')}
                description={t('settings.timelineIdleSkipHoursDesc')}
                indented
                isModified={isSettingModified(settings, 'timelineIdleSkipHours')}
                onReset={() => resetSingle('timelineIdleSkipHours')}
                resetTitle={t('settings.studio.resetItem')}
                disabled={settings.timelineTimePacing !== 'chronological' || !settings.timelineIdleSkip}>
                <SegmentedControl<`${TimelineIdleSkipHours}`>
                  value={`${settings.timelineIdleSkipHours}`}
                  disabled={settings.timelineTimePacing !== 'chronological' || !settings.timelineIdleSkip}
                  onChange={(val) => updateSetting('timelineIdleSkipHours', Number(val) as TimelineIdleSkipHours)}
                  options={[
                    { value: '1', label: '1h' },
                    { value: '6', label: '6h' },
                    { value: '12', label: '12h' },
                    { value: '24', label: '24h' },
                    { value: '168', label: '7d' },
                  ]}
                />
              </SettingRow>
            )}
          </CollapsibleGroup>
        </section>
      )}

      {/* =================================================================
              DOMAIN 7: PROFILES
             ================================================================= */}
      {showSection('profiles', [
        t('settings.exportConfig'),
        t('settings.importConfig'),
        t('settings.studio.tab.profiles'),
        'preset',
        'profile',
        'json',
        'backup',
        'reset',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='profiles'
            title={t('settings.studio.profiles.title')}
            description={t('settings.studio.profiles.desc')}
          />

          {/* Full Descriptive Preset Cards */}
          {matchesSearch('preset', 'gource', 'performance', 'ultra', 'minimal') && (
            <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
              {(Object.keys(SETTINGS_PRESETS) as PresetKey[]).map((key) => {
                const isActive = activePreset === key;
                return (
                  <div
                    key={key}
                    className={cn(
                      'flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-all duration-150',
                      isActive
                        ? 'border-starbloom-accent/55 bg-starbloom-accent/10'
                        : 'border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.04]',
                    )}>
                    <div>
                      <h3 className='m-0 text-[0.82rem] font-semibold text-white'>
                        {t(`settings.preset.${key}.name` as MessageKey)}
                      </h3>
                      <p className='mb-0 mt-1 text-[0.72rem] leading-[1.35] text-white/55'>
                        {t(`settings.preset.${key}.desc` as MessageKey)}
                      </p>
                    </div>
                    <ActionButton variant={isActive ? 'accent' : 'ghost'} onClick={() => requestPreset(key)}>
                      {t('settings.applyProfile')}
                    </ActionButton>
                  </div>
                );
              })}
            </div>
          )}

          {showBackupGroup && (
            <CollapsibleGroup title={t('settings.studio.group.backup')} defaultOpen forceOpen={isSearching}>
              {matchesSearch(t('settings.exportConfig'), 'export', 'json', 'backup') && (
                <SettingRow label={t('settings.exportConfig')} description={t('settings.exportConfigDesc')}>
                  <div className='flex flex-wrap items-center gap-2'>
                    <ActionButton variant='accent' onClick={handleCopyJson}>
                      {copied ? t('settings.copiedClipboard') : t('settings.copyJson')}
                    </ActionButton>
                    <ActionButton variant='ghost' onClick={handleDownloadJson}>
                      {t('settings.studio.downloadJson')}
                    </ActionButton>
                  </div>
                </SettingRow>
              )}

              {matchesSearch(t('settings.importConfig'), 'import', 'json', 'backup') && (
                <SettingRow label={t('settings.importConfig')} description={t('settings.importConfigDesc')}>
                  <textarea
                    rows={3}
                    placeholder='{"themePreset": "obsidian", "starCount": 500}'
                    value={jsonInput}
                    onChange={(e) => setJsonInput(e.target.value)}
                    className='w-full resize-y rounded-lg border border-white/12 bg-black/45 p-2.5 font-mono text-[0.74rem] text-slate-200 outline-none focus:border-starbloom-accent'
                  />
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <ActionButton variant='primary' onClick={handleImportJson}>
                        {t('settings.applyImported')}
                      </ActionButton>
                      <ActionButton variant='ghost' onClick={() => fileInputRef.current?.click()}>
                        {t('settings.studio.uploadJson')}
                      </ActionButton>
                      <input
                        ref={fileInputRef}
                        type='file'
                        accept='.json,application/json'
                        onChange={handleUploadFile}
                        className='hidden'
                      />
                    </div>
                    {importStatus && (
                      <span
                        className={cn('text-xs font-medium', importStatus.ok ? 'text-emerald-400' : 'text-red-400')}>
                        {importStatus.text}
                      </span>
                    )}
                  </div>
                </SettingRow>
              )}
            </CollapsibleGroup>
          )}
        </section>
      )}

      {/* =================================================================
              DOMAIN 8: ADVANCED
             ================================================================= */}
      {showSection('advanced', [
        t('settings.studio.tab.advanced'),
        t('settings.studio.advanced.devMode'),
        t('settings.studio.advanced.devModeDesc'),
        'developer',
        'fps',
        'stats',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='advanced'
            title={t('settings.studio.advanced.title')}
            description={t('settings.studio.advanced.desc')}
          />

          <SettingsGroup>
            <SettingRow
              label={t('settings.studio.advanced.devMode')}
              description={t('settings.studio.advanced.devModeDesc')}
              isModified={isSettingModified(settings, 'devMode')}
              onReset={() => resetSingle('devMode')}
              resetTitle={t('settings.studio.resetItem')}
              inlineControl={
                <ToggleSwitch
                  checked={settings.devMode}
                  ariaLabel={t('settings.studio.advanced.devMode')}
                  onChange={(checked) => updateSetting('devMode', checked)}
                />
              }
            />
          </SettingsGroup>

          <div className='mt-1 flex flex-wrap gap-2 pt-1'>
            <ActionButton variant='danger' onClick={() => setPendingAction({ type: 'reset-ui' })}>
              {t('settings.resetUiDefaults')}
            </ActionButton>
            <ActionButton variant='danger' onClick={() => setPendingAction({ type: 'reset-all' })}>
              {t('settings.resetAllDefaults')}
            </ActionButton>
          </div>
        </section>
      )}
    </>
  );
}
