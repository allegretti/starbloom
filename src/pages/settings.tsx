import React, { useState, useRef, useEffect } from 'react';
import { GetStaticProps } from 'next';
import Link from 'next/link';
import styled from 'styled-components';
import HomeTree from '@/components/canvas/HomeTree';
import {
  useSettings,
  ThemePreset,
  IconStyle,
  LabelMode,
  BadgeMode,
  ViewMode,
  SETTINGS_PRESETS,
  PresetKey,
} from '@/context/SettingsContext';
import { unfreezePhysics } from '@/components/canvas/physicsControl';
import { useTranslation } from '@/i18n/I18nContext';
import type { MessageKey } from '@/i18n';
import {
  SettingsContainer,
  SettingsShell,
  ResizableDrawer,
  SplitResizer,
  LivePreviewBadge,
  SettingsHeader,
  TitleGroup,
  HeaderActions,
  ActionButton,
  ActionLink,
  BodyLayout,
  TabsSidebar,
  TabButton,
  ContentArea,
  SectionHeader,
  SectionCard,
  SettingRow,
  SettingLabelGroup,
  ControlWrapper,
} from '@/components/dom/Settings/SettingsLayout.style';
import {
  SliderControl,
  ToggleSwitch,
  SegmentedControl,
  ColorSwatches,
} from '@/components/dom/Settings/SettingsControls';

type TabKey = 'theme' | 'camera' | 'icons' | 'labels' | 'mesh' | 'physics' | 'timing' | 'presets';

const PresetGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
`;

const PresetCard = styled.div<{ $active?: boolean }>`
  background: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.03)')};
  border: 1px solid ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.08)')};
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;

  h3 {
    margin: 0 0 0.25rem 0;
    font-size: 0.875rem;
    font-weight: 600;
    color: ${({ $active }) => ($active ? '#38bdf8' : '#ffffff')};
  }

  p {
    margin: 0;
    font-size: 0.75rem;
    color: rgba(255, 255, 255, 0.6);
    line-height: 1.4;
  }
`;

const JsonTextArea = styled.textarea`
  width: 100%;
  height: 120px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 0.75rem;
  font-family: monospace;
  font-size: 0.75rem;
  color: #38bdf8;
  resize: vertical;

  &:focus {
    outline: 2px solid #38bdf8;
    border-color: transparent;
  }
`;

const FeedbackToast = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  color: #34d399;
  animation: fadeIn 0.2s ease;

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
`;

interface PageProps {
  title: string;
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const { settings, updateSetting, applyPreset, resetDefaults, exportJson, importJson } = useSettings();

  const [activeTab, setActiveTab] = useState<TabKey>('theme');
  const [copied, setCopied] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Resizable split panel width (defaults to 520px or ~46vw)
  const DEFAULT_WIDTH = 520;
  const [panelWidth, setPanelWidth] = useState<number>(DEFAULT_WIDTH);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ startX: number; startWidth: number }>({ startX: 0, startWidth: DEFAULT_WIDTH });
  const drawerRef = useRef<HTMLDivElement>(null);

  // Isolamento estrito do evento nativo de wheel dentro do drawer de configurações:
  // permite a rolagem suave do formulário de settings sem que o evento atinja o Layout
  // e cause zoom indesejado da câmera 3D no OrbitControls
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;

    const stopWheel = (e: Event) => {
      e.stopPropagation();
    };

    el.addEventListener('wheel', stopWheel, { passive: true });

    return () => {
      el.removeEventListener('wheel', stopWheel);
    };
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('grove:settings:panel-width');
      if (stored) {
        const val = parseInt(stored, 10);
        if (!isNaN(val) && val >= 340 && val <= 1200) {
          setPanelWidth(val);
          return;
        }
      }
      if (typeof window !== 'undefined') {
        const initial = Math.min(620, Math.max(420, Math.round(window.innerWidth * 0.46)));
        setPanelWidth(initial);
      }
    } catch {}
  }, []);

  // On mount and unmount, re-frame camera to center the grove in the preview area
  useEffect(() => {
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('grove:fitcamera', { detail: { preview: true } }));
    }, 60);
    return () => {
      clearTimeout(t);
      document.documentElement.style.setProperty('--grove-settings-width', '0px');
      window.dispatchEvent(new CustomEvent('grove:fitcamera', { detail: { preview: true } }));
    };
  }, []);

  // Synchronize CSS variable --grove-settings-width with panelWidth so 3D canvas viewport matches the preview pane
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const effectiveWidth = window.innerWidth > 640 ? panelWidth + 12 : 0;
    document.documentElement.style.setProperty('--grove-settings-width', `${effectiveWidth}px`);
  }, [panelWidth]);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { startX: e.clientX, startWidth: panelWidth };
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const delta = dragStartRef.current.startX - e.clientX;
      const nextWidth = Math.max(340, Math.min(window.innerWidth - 300, dragStartRef.current.startWidth + delta));
      setPanelWidth(nextWidth);
      document.documentElement.style.setProperty('--grove-settings-width', `${nextWidth + 12}px`);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      try {
        localStorage.setItem('grove:settings:panel-width', String(panelWidth));
      } catch {}
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, panelWidth]);

  const handleResetWidth = () => {
    const defaultW = Math.min(620, Math.max(420, Math.round(window.innerWidth * 0.46)));
    setPanelWidth(defaultW);
    try {
      localStorage.setItem('grove:settings:panel-width', String(defaultW));
    } catch {}
  };

  const handleCopyJson = () => {
    const json = exportJson();
    navigator.clipboard?.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyJson = () => {
    if (!jsonInput.trim()) return;
    const ok = importJson(jsonInput);
    if (ok) {
      setImportStatus(t('settings.configApplied'));
      setTimeout(() => setImportStatus(null), 2500);
    } else {
      setImportStatus(t('settings.configInvalid'));
      setTimeout(() => setImportStatus(null), 3000);
    }
  };

  return (
    <SettingsContainer>
      <LivePreviewBadge onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <span className='dot' />
        <span>{t('settings.livePreview')}</span>
        <span className='hint'>{t('settings.resizeHint')}</span>
      </LivePreviewBadge>

      <ResizableDrawer
        ref={drawerRef}
        $width={panelWidth}
        data-settings-panel
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <SplitResizer
          $isDragging={isDragging}
          onPointerDown={(e) => {
            e.stopPropagation();
            handlePointerDown(e);
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={handleResetWidth}
          aria-label={t('settings.resizeAria')}
          title={t('settings.resizeTitle')}
        />
        <SettingsShell $glassBlur={settings.uiGlassBlur}>
          <SettingsHeader>
            <TitleGroup>
              <h1>{t('settings.title')}</h1>
              <span className='status-pill'>{t('settings.synced')}</span>
            </TitleGroup>
            <HeaderActions>
              <ActionButton
                type='button'
                $variant='ghost'
                onClick={() => {
                  resetDefaults();
                  unfreezePhysics();
                }}
              >
                {t('settings.resetDefaults')}
              </ActionButton>
              <Link href='/' passHref legacyBehavior>
                <ActionLink>{t('settings.return')}</ActionLink>
              </Link>
            </HeaderActions>
          </SettingsHeader>

          <BodyLayout>
            <TabsSidebar>
              <TabButton
                type='button'
                $active={activeTab === 'theme'}
                onClick={() => setActiveTab('theme')}
                title={t('settings.tab.theme')}
              >
                <span className='tab-icon'>🎨</span>
                <span>{t('settings.tab.theme')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'camera'}
                onClick={() => setActiveTab('camera')}
                title={t('settings.tab.camera')}
              >
                <span className='tab-icon'>🎥</span>
                <span>{t('settings.tab.camera')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'icons'}
                onClick={() => setActiveTab('icons')}
                title={t('settings.tab.icons')}
              >
                <span className='tab-icon'>💎</span>
                <span>{t('settings.tab.icons')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'labels'}
                onClick={() => setActiveTab('labels')}
                title={t('settings.tab.labels')}
              >
                <span className='tab-icon'>🏷️</span>
                <span>{t('settings.tab.labels')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'mesh'}
                onClick={() => setActiveTab('mesh')}
                title={t('settings.tab.mesh')}
              >
                <span className='tab-icon'>🕸️</span>
                <span>{t('settings.tab.mesh')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                title={t('settings.tab.physics')}
              >
                <span className='tab-icon'>⚛️</span>
                <span>{t('settings.tab.physics')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'timing'}
                onClick={() => setActiveTab('timing')}
                title={t('settings.tab.timing')}
              >
                <span className='tab-icon'>⏱️</span>
                <span>{t('settings.tab.timing')}</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'presets'}
                onClick={() => setActiveTab('presets')}
                title={t('settings.tab.presets')}
              >
                <span className='tab-icon'>⚡</span>
                <span>{t('settings.tab.presets')}</span>
              </TabButton>
            </TabsSidebar>

            <ContentArea>
              {activeTab === 'theme' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.theme.title')}</h2>
                    <p>{t('settings.theme.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.themePreset')}</label>
                        <span className='desc'>{t('settings.themePresetDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<ThemePreset>
                          options={[
                            { label: t('settings.theme.deepSpace'), value: 'deep-space' },
                            { label: t('settings.theme.obsidian'), value: 'obsidian' },
                            { label: t('settings.theme.midnight'), value: 'midnight-emerald' },
                            { label: t('settings.theme.minimal'), value: 'minimal-slate' },
                          ]}
                          value={settings.themePreset}
                          onChange={(val) => updateSetting('themePreset', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.accentColor')}</label>
                        <span className='desc'>{t('settings.accentColorDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ColorSwatches
                          value={settings.accentColor}
                          onChange={(hex) => updateSetting('accentColor', hex)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.starDensity')}</label>
                        <span className='desc'>{t('settings.starDensityDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0}
                          max={3000}
                          step={100}
                          value={settings.starCount}
                          unit='★'
                          ariaLabel={t('settings.aria.starCount')}
                          onChange={(val) => updateSetting('starCount', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.starSpeed')}</label>
                        <span className='desc'>{t('settings.starSpeedDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.1}
                          max={2.0}
                          step={0.1}
                          value={settings.starSpeed}
                          unit='x'
                          ariaLabel={t('settings.aria.starSpeed')}
                          onChange={(val) => updateSetting('starSpeed', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.glassBlur')}</label>
                        <span className='desc'>{t('settings.glassBlurDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={4}
                          max={28}
                          step={2}
                          value={settings.uiGlassBlur}
                          unit='px'
                          ariaLabel={t('settings.aria.glassBlur')}
                          onChange={(val) => updateSetting('uiGlassBlur', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'camera' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.camera.title')}</h2>
                    <p>{t('settings.camera.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.viewMode')}</label>
                        <span className='desc'>{t('settings.viewModeDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<ViewMode>
                          options={[
                            { label: '3D', value: '3d' },
                            { label: '2D', value: '2d' },
                            { label: 'ISO', value: 'isometric' },
                          ]}
                          value={settings.viewMode}
                          onChange={(val) => updateSetting('viewMode', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.fov')}</label>
                        <span className='desc'>{t('settings.fovDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={30}
                          max={90}
                          step={5}
                          value={settings.cameraFov}
                          unit='°'
                          ariaLabel={t('settings.aria.cameraFov')}
                          onChange={(val) => updateSetting('cameraFov', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.cinematicFlight')}</label>
                        <span className='desc'>{t('settings.cinematicFlightDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.5}
                          max={4.0}
                          step={0.1}
                          value={settings.cinematicFlightDuration}
                          unit='s'
                          ariaLabel={t('settings.aria.cinematicFlight')}
                          onChange={(val) => updateSetting('cinematicFlightDuration', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'icons' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.icons.title')}</h2>
                    <p>{t('settings.icons.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.iconStyle')}</label>
                        <span className='desc'>{t('settings.iconStyleDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<IconStyle>
                          options={[
                            { label: t('settings.iconStyle.sandwich'), value: 'sandwich' },
                            { label: t('settings.iconStyle.extrude'), value: 'extrude' },
                            { label: t('settings.iconStyle.flat'), value: 'flat' },
                            { label: t('settings.iconStyle.wireframe'), value: 'wireframe' },
                          ]}
                          value={settings.iconStyle}
                          onChange={(val) => updateSetting('iconStyle', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.iconScale')}</label>
                        <span className='desc'>{t('settings.iconScaleDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.6}
                          max={1.6}
                          step={0.1}
                          value={settings.iconScale}
                          unit='x'
                          ariaLabel={t('settings.aria.iconScale')}
                          onChange={(val) => updateSetting('iconScale', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.iconInheritance')}</label>
                        <span className='desc'>{t('settings.iconInheritanceDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.iconInheritance}
                          ariaLabel={t('settings.aria.iconInheritance')}
                          onChange={(checked) => updateSetting('iconInheritance', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.harmonicPalette')}</label>
                        <span className='desc'>{t('settings.harmonicPaletteDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.harmonicPalette}
                          ariaLabel={t('settings.aria.harmonicPalette')}
                          onChange={(checked) => updateSetting('harmonicPalette', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'labels' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.labels.title')}</h2>
                    <p>{t('settings.labels.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.labelVisibility')}</label>
                        <span className='desc'>{t('settings.labelVisibilityDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<LabelMode>
                          options={[
                            { label: t('settings.labelMode.always'), value: 'always' },
                            { label: t('settings.labelMode.hover'), value: 'hover' },
                            { label: t('settings.labelMode.hidden'), value: 'hidden' },
                          ]}
                          value={settings.labelMode}
                          onChange={(val) => updateSetting('labelMode', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.badgeMode')}</label>
                        <span className='desc'>{t('settings.badgeModeDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<BadgeMode>
                          options={[
                            { label: t('settings.badgeMode.full'), value: 'full' },
                            { label: t('settings.badgeMode.simple'), value: 'simple' },
                            { label: t('settings.badgeMode.hidden'), value: 'hidden' },
                          ]}
                          value={settings.badgeMode}
                          onChange={(val) => updateSetting('badgeMode', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.rotateOrbitals')}</label>
                        <span className='desc'>{t('settings.rotateOrbitalsDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.rotateOrbitals}
                          ariaLabel={t('settings.aria.rotateOrbitals')}
                          onChange={(checked) => updateSetting('rotateOrbitals', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.hqMaterials')}</label>
                        <span className='desc'>{t('settings.hqMaterialsDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.highQualityMaterials}
                          ariaLabel={t('settings.aria.hqMaterials')}
                          onChange={(checked) => updateSetting('highQualityMaterials', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'mesh' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.mesh.title')}</h2>
                    <p>{t('settings.mesh.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.connectionLines')}</label>
                        <span className='desc'>{t('settings.connectionLinesDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showLines}
                          ariaLabel={t('settings.aria.connectionLines')}
                          onChange={(checked) => updateSetting('showLines', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.architectureMesh')}</label>
                        <span className='desc'>{t('settings.architectureMeshDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showArchitectureMesh}
                          ariaLabel={t('settings.aria.architectureMesh')}
                          onChange={(checked) => updateSetting('showArchitectureMesh', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    {settings.showArchitectureMesh && (
                      <SettingRow>
                        <SettingLabelGroup>
                          <label>{t('settings.meshIntensity')}</label>
                          <span className='desc'>{t('settings.meshIntensityDesc')}</span>
                        </SettingLabelGroup>
                        <ControlWrapper>
                          <SliderControl
                            min={0.05}
                            max={1.0}
                            step={0.05}
                            value={settings.architectureMeshIntensity}
                            unit=''
                            ariaLabel={t('settings.aria.meshIntensity')}
                            onChange={(val) => updateSetting('architectureMeshIntensity', val)}
                          />
                        </ControlWrapper>
                      </SettingRow>
                    )}
                  </SectionCard>
                </>
              )}

              {activeTab === 'physics' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.physics.title')}</h2>
                    <p>{t('settings.physics.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.repulsion')}</label>
                        <span className='desc'>{t('settings.repulsionDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={10}
                          max={100}
                          step={5}
                          value={settings.repulsionStrength}
                          ariaLabel={t('settings.aria.repulsion')}
                          onChange={(val) => {
                            updateSetting('repulsionStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.springStrength')}</label>
                        <span className='desc'>{t('settings.springStrengthDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.1}
                          max={1.5}
                          step={0.05}
                          value={settings.springStrength}
                          ariaLabel={t('settings.aria.springStrength')}
                          onChange={(val) => {
                            updateSetting('springStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.springRest')}</label>
                        <span className='desc'>{t('settings.springRestDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={2}
                          max={15}
                          step={0.5}
                          value={settings.springRestLength}
                          unit='u'
                          ariaLabel={t('settings.aria.springRest')}
                          onChange={(val) => {
                            updateSetting('springRestLength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.damping')}</label>
                        <span className='desc'>{t('settings.dampingDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.75}
                          max={0.99}
                          step={0.01}
                          value={settings.damping}
                          ariaLabel={t('settings.aria.damping')}
                          onChange={(val) => {
                            updateSetting('damping', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.centerForce')}</label>
                        <span className='desc'>{t('settings.centerForceDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.005}
                          max={0.08}
                          step={0.005}
                          value={settings.centerForce}
                          ariaLabel={t('settings.aria.centerForce')}
                          onChange={(val) => {
                            updateSetting('centerForce', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.sprout')}</label>
                        <span className='desc'>{t('settings.sproutDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.5}
                          max={3.5}
                          step={0.1}
                          value={settings.sproutStrength}
                          unit='×'
                          ariaLabel={t('settings.aria.sprout')}
                          onChange={(val) => {
                            updateSetting('sproutStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.autoFreeze')}</label>
                        <span className='desc'>{t('settings.autoFreezeDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.autoFreeze}
                          ariaLabel={t('settings.aria.autoFreeze')}
                          onChange={(checked) => updateSetting('autoFreeze', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.agitate')}</label>
                        <span className='desc'>{t('settings.agitateDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ActionButton type='button' $variant='primary' onClick={() => unfreezePhysics()}>
                          {t('settings.wakePhysics')}
                        </ActionButton>
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'timing' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.timing.title')}</h2>
                    <p>{t('settings.timing.desc')}</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.diffTransition')}</label>
                        <span className='desc'>{t('settings.diffTransitionDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.2}
                          max={1.5}
                          step={0.05}
                          value={settings.diffTransitionDuration}
                          unit='s'
                          ariaLabel={t('settings.aria.diffTransition')}
                          onChange={(val) => updateSetting('diffTransitionDuration', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.diffStagger')}</label>
                        <span className='desc'>{t('settings.diffStaggerDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={50}
                          max={600}
                          step={25}
                          value={settings.diffStaggerMs}
                          unit='ms'
                          ariaLabel={t('settings.aria.diffStagger')}
                          onChange={(val) => updateSetting('diffStaggerMs', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.sparkles')}</label>
                        <span className='desc'>{t('settings.sparklesDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showSparkles}
                          ariaLabel={t('settings.aria.sparkles')}
                          onChange={(checked) => updateSetting('showSparkles', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.diffHalos')}</label>
                        <span className='desc'>{t('settings.diffHalosDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showDiffHalos}
                          ariaLabel={t('settings.aria.diffHalos')}
                          onChange={(checked) => updateSetting('showDiffHalos', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'presets' && (
                <>
                  <SectionHeader>
                    <h2>{t('settings.presets.title')}</h2>
                    <p>{t('settings.presets.desc')}</p>
                  </SectionHeader>
                  <PresetGrid>
                    {(Object.keys(SETTINGS_PRESETS) as PresetKey[]).map((key) => {
                      return (
                        <PresetCard key={key}>
                          <div>
                            <h3>{t(`settings.preset.${key}.name` as MessageKey)}</h3>
                            <p>{t(`settings.preset.${key}.desc` as MessageKey)}</p>
                          </div>
                          <ActionButton
                            type='button'
                            $variant='primary'
                            onClick={() => {
                              applyPreset(key);
                              unfreezePhysics();
                            }}
                          >
                            {t('settings.applyProfile')}
                          </ActionButton>
                        </PresetCard>
                      );
                    })}
                  </PresetGrid>

                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.exportConfig')}</label>
                        <span className='desc'>{t('settings.exportConfigDesc')}</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ActionButton type='button' onClick={handleCopyJson}>
                          {copied ? t('settings.copiedClipboard') : t('settings.copyJson')}
                        </ActionButton>
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>{t('settings.importConfig')}</label>
                        <span className='desc'>{t('settings.importConfigDesc')}</span>
                      </SettingLabelGroup>
                    </SettingRow>

                    <JsonTextArea
                      placeholder='{"themePreset": "deep-space", "starCount": 1500, ...}'
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <ActionButton type='button' $variant='primary' onClick={handleApplyJson}>
                        {t('settings.applyImported')}
                      </ActionButton>
                      {importStatus && <FeedbackToast>{importStatus}</FeedbackToast>}
                    </div>
                  </SectionCard>
                </>
              )}
            </ContentArea>
          </BodyLayout>
        </SettingsShell>
      </ResizableDrawer>
    </SettingsContainer>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Settings — Node Grove' } };
};

// Renders the live interactive 3D project tree in the persistent canvas
SettingsPage.canvas = () => <HomeTree />;
