import React from 'react';
import { DEFAULT_SETTINGS, type StarBloomSettings } from '@/context/SettingsContext';
import { pulsePhysics, replaySprout } from '@/components/canvas/physicsControl';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { SliderControl, ToggleSwitch, ColorSwatches, SettingRow } from './SettingsControls';
import {
  ActionButton,
  CollapsibleGroup,
  SectionHero,
  isSettingModified,
  type SettingsTabBaseProps,
} from './SettingsShared';

export interface PhysicsTabSectionProps extends SettingsTabBaseProps {
  isPhysicsFrozen: boolean;
  handlePhysicsChange: <K extends keyof StarBloomSettings>(key: K, value: StarBloomSettings[K], pulse?: number) => void;
}

export function PhysicsTabSection({
  settings,
  updateSetting,
  resetSingle,
  matchesSearch,
  showSection,
  isSearching = false,
  isPhysicsFrozen,
  handlePhysicsChange,
}: PhysicsTabSectionProps) {
  const { t } = useTranslation();
  const showConnectionsGroup = matchesSearch(
    t('settings.connectionLines'),
    t('settings.connectionLineIntensity'),
    t('settings.connectionLineColor'),
    t('settings.architectureMesh'),
    t('settings.meshIntensity'),
    'lines',
    'links',
    'opacity',
    'intensity',
    'color',
    'mesh',
    'architecture',
    'glow',
  );
  const showForcesGroup = matchesSearch(
    t('settings.repulsion'),
    t('settings.springRest'),
    t('settings.springStrength'),
    t('settings.centerForce'),
    t('settings.damping'),
    t('settings.sprout'),
    t('settings.assemblyDelay'),
    t('settings.assemblyBatchSize'),
    t('settings.autoFreeze'),
    t('settings.fastPhysics'),
    'repulsion',
    'spread',
    'spring',
    'length',
    'stiff',
    'center',
    'gravity',
    'damping',
    'friction',
    'sprout',
    'bloom',
    'assembly',
    'delay',
    'batch',
    'freeze',
    'sleep',
    'fast',
    'cluster',
    'prewarm',
  );
  const showBoundaryGroup = matchesSearch(
    t('settings.boxContained'),
    t('settings.boxSize'),
    'box',
    'bounds',
    'contain',
    'size',
  );
  return (
    <>
      {showSection('physics', [
        t('settings.connectionLines'),
        t('settings.architectureMesh'),
        t('settings.meshIntensity'),
        t('settings.repulsion'),
        t('settings.springRest'),
        t('settings.springStrength'),
        t('settings.centerForce'),
        t('settings.damping'),
        t('settings.sprout'),
        t('settings.autoFreeze'),
        t('settings.fastPhysics'),
        t('settings.boxContained'),
        t('settings.boxSize'),
        'physics',
        'cluster',
        'prewarm',
        'spring',
        'mesh',
        'lines',
        'bloom',
        'box',
        'bounds',
        'contain',
      ]) && (
        <section className='flex flex-col gap-3'>
          <SectionHero
            domain='physics'
            title={t('settings.studio.physics.title')}
            description={t('settings.studio.physics.desc')}
            actions={
              <>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                    isPhysicsFrozen
                      ? 'border-white/15 bg-white/[0.05] text-white/60'
                      : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
                  )}>
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isPhysicsFrozen ? 'bg-slate-400' : 'animate-pulse bg-emerald-400',
                    )}
                  />
                  {isPhysicsFrozen ? t('settings.studio.physicsSettled') : t('settings.studio.physicsSimulating')}
                </span>

                <ActionButton variant='accent' onClick={() => pulsePhysics(0.95)}>
                  {t('settings.wakePhysics')}
                </ActionButton>
              </>
            }
          />

          {showConnectionsGroup && (
            <CollapsibleGroup title={t('settings.studio.group.connections')} defaultOpen forceOpen={isSearching}>
              {matchesSearch(t('settings.connectionLines'), t('settings.connectionLinesDesc'), 'lines', 'links') && (
                <SettingRow
                  label={t('settings.connectionLines')}
                  description={t('settings.connectionLinesDesc')}
                  isModified={isSettingModified(settings, 'showLines')}
                  onReset={() => resetSingle('showLines')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.showLines}
                      ariaLabel={t('settings.aria.connectionLines')}
                      onChange={(checked) => updateSetting('showLines', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(
                t('settings.connectionLineIntensity'),
                t('settings.connectionLineIntensityDesc'),
                'lines',
                'opacity',
                'intensity',
              ) && (
                <SettingRow
                  label={t('settings.connectionLineIntensity')}
                  description={t('settings.connectionLineIntensityDesc')}
                  indented
                  disabled={!settings.showLines}
                  disabledHint={<span>{t('settings.studio.connectionsDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'connectionLineIntensity')}
                  onReset={() => resetSingle('connectionLineIntensity')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.05}
                    max={1.0}
                    step={0.05}
                    disabled={!settings.showLines}
                    defaultValue={DEFAULT_SETTINGS.connectionLineIntensity}
                    minLabel={t('settings.studio.scale.subtle')}
                    maxLabel={t('settings.studio.scale.intense')}
                    value={settings.connectionLineIntensity}
                    ariaLabel={t('settings.aria.connectionLineIntensity')}
                    onChange={(val) => updateSetting('connectionLineIntensity', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.connectionLineWidth'),
                t('settings.connectionLineWidthDesc'),
                'lines',
                'width',
                'thickness',
                'stroke',
              ) && (
                <SettingRow
                  label={t('settings.connectionLineWidth')}
                  description={t('settings.connectionLineWidthDesc')}
                  indented
                  disabled={!settings.showLines}
                  disabledHint={<span>{t('settings.studio.connectionsDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'connectionLineWidth')}
                  onReset={() => resetSingle('connectionLineWidth')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.01}
                    max={0.08}
                    step={0.005}
                    disabled={!settings.showLines}
                    defaultValue={DEFAULT_SETTINGS.connectionLineWidth}
                    minLabel={t('settings.studio.scale.subtle')}
                    maxLabel={t('settings.studio.scale.intense')}
                    value={settings.connectionLineWidth}
                    ariaLabel={t('settings.aria.connectionLineWidth')}
                    onChange={(val) => updateSetting('connectionLineWidth', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.connectionLineColor'),
                t('settings.connectionLineColorDesc'),
                'lines',
                'color',
                'tint',
              ) && (
                <SettingRow
                  label={t('settings.connectionLineColor')}
                  description={t('settings.connectionLineColorDesc')}
                  indented
                  disabled={!settings.showLines}
                  disabledHint={<span>{t('settings.studio.connectionsDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'connectionLineColor')}
                  onReset={() => resetSingle('connectionLineColor')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <ColorSwatches
                    disabled={!settings.showLines}
                    value={settings.connectionLineColor}
                    onChange={(hex) => updateSetting('connectionLineColor', hex)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.architectureMesh'), t('settings.architectureMeshDesc'), 'mesh', 'imports') && (
                <SettingRow
                  label={t('settings.architectureMesh')}
                  description={t('settings.architectureMeshDesc')}
                  isModified={isSettingModified(settings, 'showArchitectureMesh')}
                  onReset={() => resetSingle('showArchitectureMesh')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.showArchitectureMesh}
                      ariaLabel={t('settings.aria.architectureMesh')}
                      onChange={(checked) => updateSetting('showArchitectureMesh', checked)}
                    />
                  }
                />
              )}

              {matchesSearch(t('settings.meshIntensity'), t('settings.meshIntensityDesc'), 'mesh', 'glow') && (
                <SettingRow
                  label={t('settings.meshIntensity')}
                  description={t('settings.meshIntensityDesc')}
                  indented
                  disabled={!settings.showArchitectureMesh}
                  disabledHint={<span>{t('settings.studio.meshDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'architectureMeshIntensity')}
                  onReset={() => resetSingle('architectureMeshIntensity')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.01}
                    max={0.8}
                    step={0.01}
                    disabled={!settings.showArchitectureMesh}
                    defaultValue={DEFAULT_SETTINGS.architectureMeshIntensity}
                    minLabel={t('settings.studio.scale.subtle')}
                    maxLabel={t('settings.studio.scale.intense')}
                    value={settings.architectureMeshIntensity}
                    ariaLabel={t('settings.aria.meshIntensity')}
                    onChange={(val) => updateSetting('architectureMeshIntensity', val)}
                  />
                </SettingRow>
              )}
            </CollapsibleGroup>
          )}

          {showForcesGroup && (
            <CollapsibleGroup title={t('settings.studio.group.forces')} defaultOpen={false} forceOpen={isSearching}>
              {matchesSearch(t('settings.repulsion'), t('settings.repulsionDesc'), 'repulsion', 'spread') && (
                <SettingRow
                  label={t('settings.repulsion')}
                  description={t('settings.repulsionDesc')}
                  isModified={isSettingModified(settings, 'repulsionStrength')}
                  onReset={() => resetSingle('repulsionStrength', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={5}
                    max={150}
                    step={5}
                    defaultValue={DEFAULT_SETTINGS.repulsionStrength}
                    minLabel={t('settings.studio.scale.compact')}
                    maxLabel={t('settings.studio.scale.spacious')}
                    value={settings.repulsionStrength}
                    ariaLabel={t('settings.aria.repulsion')}
                    onChange={(val) => handlePhysicsChange('repulsionStrength', val, 0.25)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.springRest'), t('settings.springRestDesc'), 'spring', 'length') && (
                <SettingRow
                  label={t('settings.springRest')}
                  description={t('settings.springRestDesc')}
                  isModified={isSettingModified(settings, 'springRestLength')}
                  onReset={() => resetSingle('springRestLength', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={1}
                    max={25}
                    step={0.5}
                    defaultValue={DEFAULT_SETTINGS.springRestLength}
                    minLabel={t('settings.studio.scale.short')}
                    maxLabel={t('settings.studio.scale.long')}
                    value={settings.springRestLength}
                    ariaLabel={t('settings.aria.springRest')}
                    onChange={(val) => handlePhysicsChange('springRestLength', val, 0.25)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.springStrength'), t('settings.springStrengthDesc'), 'spring', 'stiff') && (
                <SettingRow
                  label={t('settings.springStrength')}
                  description={t('settings.springStrengthDesc')}
                  isModified={isSettingModified(settings, 'springStrength')}
                  onReset={() => resetSingle('springStrength', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.05}
                    max={2.0}
                    step={0.05}
                    defaultValue={DEFAULT_SETTINGS.springStrength}
                    minLabel={t('settings.studio.scale.loose')}
                    maxLabel={t('settings.studio.scale.rigid')}
                    value={settings.springStrength}
                    ariaLabel={t('settings.aria.springStrength')}
                    onChange={(val) => handlePhysicsChange('springStrength', val, 0.4)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.centerForce'), t('settings.centerForceDesc'), 'center', 'gravity') && (
                <SettingRow
                  label={t('settings.centerForce')}
                  description={t('settings.centerForceDesc')}
                  isModified={isSettingModified(settings, 'centerForce')}
                  onReset={() => resetSingle('centerForce', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.0}
                    max={0.2}
                    step={0.005}
                    defaultValue={DEFAULT_SETTINGS.centerForce}
                    minLabel={t('settings.studio.scale.free')}
                    maxLabel={t('settings.studio.scale.anchored')}
                    value={settings.centerForce}
                    ariaLabel={t('settings.aria.centerForce')}
                    onChange={(val) => handlePhysicsChange('centerForce', val, 0.25)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.damping'), t('settings.dampingDesc'), 'damping', 'friction') && (
                <SettingRow
                  label={t('settings.damping')}
                  description={t('settings.dampingDesc')}
                  isModified={isSettingModified(settings, 'damping')}
                  onReset={() => resetSingle('damping', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={0.7}
                    max={0.99}
                    step={0.01}
                    defaultValue={DEFAULT_SETTINGS.damping}
                    minLabel={t('settings.studio.scale.viscous')}
                    maxLabel={t('settings.studio.scale.lively')}
                    value={settings.damping}
                    ariaLabel={t('settings.aria.damping')}
                    onChange={(val) => handlePhysicsChange('damping', val, 0.55)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.sprout'), t('settings.sproutDesc'), 'sprout', 'bloom') && (
                <SettingRow
                  label={t('settings.sprout')}
                  description={t('settings.sproutDesc')}
                  isModified={isSettingModified(settings, 'sproutStrength')}
                  onReset={() => resetSingle('sproutStrength')}
                  resetTitle={t('settings.studio.resetItem')}
                  action={
                    <ActionButton variant='accent' onClick={() => replaySprout()}>
                      {t('settings.studio.testBloom')}
                    </ActionButton>
                  }>
                  <SliderControl
                    min={0.0}
                    max={4.0}
                    step={0.1}
                    defaultValue={DEFAULT_SETTINGS.sproutStrength}
                    minLabel={t('settings.studio.scale.subtle')}
                    maxLabel={t('settings.studio.scale.intense')}
                    value={settings.sproutStrength}
                    ariaLabel={t('settings.aria.sprout')}
                    onChange={(val) => updateSetting('sproutStrength', val)}
                    onRelease={() => replaySprout()}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.assemblyDelay'),
                t('settings.assemblyDelayDesc'),
                'assembly',
                'reveal',
                'delay',
              ) && (
                <SettingRow
                  label={t('settings.assemblyDelay')}
                  description={t('settings.assemblyDelayDesc')}
                  isModified={isSettingModified(settings, 'assemblyDelay')}
                  onReset={() => resetSingle('assemblyDelay')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={10}
                    max={500}
                    step={10}
                    unit='ms'
                    defaultValue={DEFAULT_SETTINGS.assemblyDelay}
                    minLabel='10ms'
                    maxLabel='500ms'
                    value={settings.assemblyDelay}
                    ariaLabel={t('settings.aria.assemblyDelay')}
                    onChange={(val) => handlePhysicsChange('assemblyDelay', val, 0)}
                  />
                </SettingRow>
              )}

              {matchesSearch(
                t('settings.assemblyBatchSize'),
                t('settings.assemblyBatchSizeDesc'),
                'assembly',
                'batch',
                'reveal',
              ) && (
                <SettingRow
                  label={t('settings.assemblyBatchSize')}
                  description={t('settings.assemblyBatchSizeDesc')}
                  isModified={isSettingModified(settings, 'assemblyBatchSize')}
                  onReset={() => resetSingle('assemblyBatchSize')}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={1}
                    max={20}
                    step={1}
                    unit=''
                    defaultValue={DEFAULT_SETTINGS.assemblyBatchSize}
                    minLabel='1'
                    maxLabel='20'
                    value={settings.assemblyBatchSize}
                    ariaLabel={t('settings.aria.assemblyBatchSize')}
                    onChange={(val) => updateSetting('assemblyBatchSize', val)}
                  />
                </SettingRow>
              )}

              {matchesSearch(t('settings.autoFreeze'), t('settings.autoFreezeDesc'), 'freeze', 'settle') && (
                <SettingRow
                  label={t('settings.autoFreeze')}
                  description={t('settings.autoFreezeDesc')}
                  isModified={isSettingModified(settings, 'autoFreeze')}
                  onReset={() => resetSingle('autoFreeze')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.autoFreeze}
                      ariaLabel={t('settings.aria.autoFreeze')}
                      onChange={(checked) => handlePhysicsChange('autoFreeze', checked, checked ? 0 : 0.4)}
                    />
                  }
                />
              )}

              {matchesSearch(
                t('settings.fastPhysics'),
                t('settings.fastPhysicsDesc'),
                'fast',
                'physics',
                'cluster',
                'sleep',
                'prewarm',
              ) && (
                <SettingRow
                  label={t('settings.fastPhysics')}
                  description={t('settings.fastPhysicsDesc')}
                  isModified={isSettingModified(settings, 'fastPhysics')}
                  onReset={() => resetSingle('fastPhysics', true)}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.fastPhysics}
                      ariaLabel={t('settings.aria.fastPhysics')}
                      onChange={(checked) => handlePhysicsChange('fastPhysics', checked, 0.35)}
                    />
                  }
                />
              )}
            </CollapsibleGroup>
          )}

          {showBoundaryGroup && (
            <CollapsibleGroup title={t('settings.studio.group.boundary')} defaultOpen={false} forceOpen={isSearching}>
              {matchesSearch(
                t('settings.boxContained'),
                t('settings.boxContainedDesc'),
                'box',
                'bounds',
                'contain',
              ) && (
                <SettingRow
                  label={t('settings.boxContained')}
                  description={t('settings.boxContainedDesc')}
                  isModified={isSettingModified(settings, 'boxContained')}
                  onReset={() => resetSingle('boxContained')}
                  resetTitle={t('settings.studio.resetItem')}
                  inlineControl={
                    <ToggleSwitch
                      checked={settings.boxContained}
                      ariaLabel={t('settings.aria.boxContained')}
                      onChange={(checked) => handlePhysicsChange('boxContained', checked, 0.35)}
                    />
                  }
                />
              )}

              {matchesSearch(t('settings.boxSize'), t('settings.boxSizeDesc'), 'box', 'size', 'bounds') && (
                <SettingRow
                  label={t('settings.boxSize')}
                  description={t('settings.boxSizeDesc')}
                  indented
                  disabled={!settings.boxContained}
                  disabledHint={<span>{t('settings.studio.boxDisabledHint')}</span>}
                  isModified={isSettingModified(settings, 'boxSize')}
                  onReset={() => resetSingle('boxSize', true)}
                  resetTitle={t('settings.studio.resetItem')}>
                  <SliderControl
                    min={60}
                    max={500}
                    step={10}
                    disabled={!settings.boxContained}
                    defaultValue={DEFAULT_SETTINGS.boxSize}
                    minLabel={t('settings.studio.scale.compact')}
                    maxLabel={t('settings.studio.scale.spacious')}
                    value={settings.boxSize}
                    ariaLabel={t('settings.aria.boxSize')}
                    onChange={(val) => handlePhysicsChange('boxSize', val, 0.25)}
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
