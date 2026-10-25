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
      setImportStatus('Configuration applied successfully!');
      setTimeout(() => setImportStatus(null), 2500);
    } else {
      setImportStatus('Invalid JSON configuration.');
      setTimeout(() => setImportStatus(null), 3000);
    }
  };

  return (
    <SettingsContainer>
      <LivePreviewBadge onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <span className='dot' />
        <span>Live 3D Preview (Interactive)</span>
        <span className='hint'>— Drag border to resize (double-click to reset)</span>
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
          aria-label='Resize settings drawer width'
          title='Drag to resize (double-click to reset)'
        />
        <SettingsShell $glassBlur={settings.uiGlassBlur}>
          <SettingsHeader>
            <TitleGroup>
              <h1>Engine & Workspace Settings</h1>
              <span className='status-pill'>Synced with 3D Canvas</span>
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
                Reset Defaults
              </ActionButton>
              <Link href='/' passHref legacyBehavior>
                <ActionLink>Return to Project →</ActionLink>
              </Link>
            </HeaderActions>
          </SettingsHeader>

          <BodyLayout>
            <TabsSidebar>
              <TabButton
                type='button'
                $active={activeTab === 'theme'}
                onClick={() => setActiveTab('theme')}
                title='Theme & Cosmos'
              >
                <span className='tab-icon'>🎨</span>
                <span>Theme & Cosmos</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'camera'}
                onClick={() => setActiveTab('camera')}
                title='Camera & View'
              >
                <span className='tab-icon'>🎥</span>
                <span>Camera & View</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'icons'}
                onClick={() => setActiveTab('icons')}
                title='Icons & 3D Atoms'
              >
                <span className='tab-icon'>💎</span>
                <span>3D Icons & Atoms</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'labels'}
                onClick={() => setActiveTab('labels')}
                title='Labels & Badges'
              >
                <span className='tab-icon'>🏷️</span>
                <span>Labels & Badges</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'mesh'}
                onClick={() => setActiveTab('mesh')}
                title='Architecture & Mesh'
              >
                <span className='tab-icon'>🕸️</span>
                <span>Architecture & Mesh</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'physics'}
                onClick={() => setActiveTab('physics')}
                title='Physics Engine'
              >
                <span className='tab-icon'>⚛️</span>
                <span>Physics Engine</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'timing'}
                onClick={() => setActiveTab('timing')}
                title='Diff & Animation'
              >
                <span className='tab-icon'>⏱️</span>
                <span>Diff & Animation</span>
              </TabButton>
              <TabButton
                type='button'
                $active={activeTab === 'presets'}
                onClick={() => setActiveTab('presets')}
                title='Presets & Backup'
              >
                <span className='tab-icon'>⚡</span>
                <span>Presets & Backup</span>
              </TabButton>
            </TabsSidebar>

            <ContentArea>
              {activeTab === 'theme' && (
                <>
                  <SectionHeader>
                    <h2>Theme & Celestial Cosmos</h2>
                    <p>Customize the cosmic environment, accent colors, and frosted glass intensity.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Theme Preset</label>
                        <span className='desc'>Global aesthetic palette and dark background tone</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<ThemePreset>
                          options={[
                            { label: 'Deep Space', value: 'deep-space' },
                            { label: 'Obsidian', value: 'obsidian' },
                            { label: 'Midnight', value: 'midnight-emerald' },
                            { label: 'Minimal', value: 'minimal-slate' },
                          ]}
                          value={settings.themePreset}
                          onChange={(val) => updateSetting('themePreset', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Accent Color</label>
                        <span className='desc'>Primary brand highlight for halos, selections and controls</span>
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
                        <label>Cosmic Star Field Density</label>
                        <span className='desc'>Number of radiant background stars in the 3D void</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0}
                          max={3000}
                          step={100}
                          value={settings.starCount}
                          unit='★'
                          ariaLabel='Star count'
                          onChange={(val) => updateSetting('starCount', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Star Orbit Speed</label>
                        <span className='desc'>Speed of the ambient celestial rotation</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.1}
                          max={2.0}
                          step={0.1}
                          value={settings.starSpeed}
                          unit='x'
                          ariaLabel='Star speed'
                          onChange={(val) => updateSetting('starSpeed', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Glassmorphism Frosted Blur</label>
                        <span className='desc'>Backdrop blur filter for toolbars, headers, and panels</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={4}
                          max={28}
                          step={2}
                          value={settings.uiGlassBlur}
                          unit='px'
                          ariaLabel='UI Glass blur'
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
                    <h2>Camera & View Projection</h2>
                    <p>Configure perspective projection, field of view, and cinematic flight durations.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>View Mode</label>
                        <span className='desc'>3D Perspective (default) | 2D Orthographic | Isometric</span>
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
                        <label>Camera Field of View (FOV)</label>
                        <span className='desc'>Vertical field of view angle for 3D perspective projection</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={30}
                          max={90}
                          step={5}
                          value={settings.cameraFov}
                          unit='°'
                          ariaLabel='Camera FOV'
                          onChange={(val) => updateSetting('cameraFov', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Cinematic Orbital Focus Flight</label>
                        <span className='desc'>Duration of the ease-in-out camera flight when selecting an atom</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.5}
                          max={4.0}
                          step={0.1}
                          value={settings.cinematicFlightDuration}
                          unit='s'
                          ariaLabel='Cinematic flight duration'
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
                    <h2>3D Tech Icons & Atom Geometry</h2>
                    <p>Configure model geometry, extrusion layers, and icon inheritance chains.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>3D Icon Presentation Style</label>
                        <span className='desc'>Geometric variant used to render technology logos</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<IconStyle>
                          options={[
                            { label: 'Sandwich 3D', value: 'sandwich' },
                            { label: 'Extrude', value: 'extrude' },
                            { label: 'Flat 2D', value: 'flat' },
                            { label: 'Wireframe', value: 'wireframe' },
                          ]}
                          value={settings.iconStyle}
                          onChange={(val) => updateSetting('iconStyle', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Global Icon Scale</label>
                        <span className='desc'>Relative scale multiplier for all 3D central atom icons</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.6}
                          max={1.6}
                          step={0.1}
                          value={settings.iconScale}
                          unit='x'
                          ariaLabel='Icon scale'
                          onChange={(val) => updateSetting('iconScale', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Icon Inheritance Chain</label>
                        <span className='desc'>
                          Allow child files to inherit parent folder/package tech logos (max 1 generation)
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.iconInheritance}
                          ariaLabel='Icon inheritance'
                          onChange={(checked) => updateSetting('iconInheritance', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Harmonic Color Palette</label>
                        <span className='desc'>
                          Procedurally distribute harmonic complementary palettes for leaf nodes and modules
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.harmonicPalette}
                          ariaLabel='Harmonic color palette'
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
                    <h2>Labels & Visual Badges</h2>
                    <p>Control text plate visibility, badge markers, and orbital ring spin.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Label Visibility</label>
                        <span className='desc'>Control when node text plates and labels are shown</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<LabelMode>
                          options={[
                            { label: 'Always Visible', value: 'always' },
                            { label: 'On Hover', value: 'hover' },
                            { label: 'Hidden', value: 'hidden' },
                          ]}
                          value={settings.labelMode}
                          onChange={(val) => updateSetting('labelMode', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Atom Badges Mode</label>
                        <span className='desc'>Display secondary icons or mini indicator tags on node plates</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SegmentedControl<BadgeMode>
                          options={[
                            { label: 'Full Badges', value: 'full' },
                            { label: 'Simple Dots', value: 'simple' },
                            { label: 'Hidden', value: 'hidden' },
                          ]}
                          value={settings.badgeMode}
                          onChange={(val) => updateSetting('badgeMode', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Rotate Orbital Rings</label>
                        <span className='desc'>Continuous orbital spin of electron rings around the atom nucleus</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.rotateOrbitals}
                          ariaLabel='Rotate orbital rings'
                          onChange={(checked) => updateSetting('rotateOrbitals', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>High-Definition Materials</label>
                        <span className='desc'>Enable roughness, metallic reflections and specular lighting</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.highQualityMaterials}
                          ariaLabel='High quality materials'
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
                    <h2>Architecture & Connection Mesh</h2>
                    <p>Configure dynamic cylinder links and real-time dependency laser arcs.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>3D Connection Lines</label>
                        <span className='desc'>Render dynamic cylindrical links between connected nodes</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showLines}
                          ariaLabel='Show connection lines'
                          onChange={(checked) => updateSetting('showLines', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Architecture Mesh (Imports)</label>
                        <span className='desc'>
                          Render real-time dependency laser arcs between imported code modules
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showArchitectureMesh}
                          ariaLabel='Show architecture mesh'
                          onChange={(checked) => updateSetting('showArchitectureMesh', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    {settings.showArchitectureMesh && (
                      <SettingRow>
                        <SettingLabelGroup>
                          <label>Mesh Glow & Intensity</label>
                          <span className='desc'>Base luminescence opacity for architectural import curves</span>
                        </SettingLabelGroup>
                        <ControlWrapper>
                          <SliderControl
                            min={0.05}
                            max={1.0}
                            step={0.05}
                            value={settings.architectureMeshIntensity}
                            unit=''
                            ariaLabel='Architecture mesh intensity'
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
                    <h2>Physics Simulation & Force Layout</h2>
                    <p>Fine-tune repulsive forces, spring tensions, and dampening for graph equilibrium.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Repulsion Strength</label>
                        <span className='desc'>Coulomb electrostatic force pushing unrelated nodes apart</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={10}
                          max={100}
                          step={5}
                          value={settings.repulsionStrength}
                          ariaLabel='Repulsion strength'
                          onChange={(val) => {
                            updateSetting('repulsionStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Spring Strength (Hooke&apos;s Law)</label>
                        <span className='desc'>Elastic tension pulling connected parent and child nodes together</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.1}
                          max={1.5}
                          step={0.05}
                          value={settings.springStrength}
                          ariaLabel='Spring strength'
                          onChange={(val) => {
                            updateSetting('springStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Spring Rest Length</label>
                        <span className='desc'>Ideal physical distance between connected nodes in 3D units</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={2}
                          max={15}
                          step={0.5}
                          value={settings.springRestLength}
                          unit='u'
                          ariaLabel='Spring rest length'
                          onChange={(val) => {
                            updateSetting('springRestLength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Velocity Damping (Friction)</label>
                        <span className='desc'>
                          Kinetic resistance absorbing velocity per frame to stabilize the layout
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.75}
                          max={0.99}
                          step={0.01}
                          value={settings.damping}
                          ariaLabel='Velocity damping'
                          onChange={(val) => {
                            updateSetting('damping', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Center Gravity (Centripetal Pull)</label>
                        <span className='desc'>
                          Gentle gravitational pull towards the origin to keep the grove coherent
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.005}
                          max={0.08}
                          step={0.005}
                          value={settings.centerForce}
                          ariaLabel='Center gravity force'
                          onChange={(val) => {
                            updateSetting('centerForce', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Sprout Impulse (Bloom Physics)</label>
                        <span className='desc'>
                          Initial explosive vector velocity given to newly sprouted nodes (Gource bloom effect)
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.5}
                          max={3.5}
                          step={0.1}
                          value={settings.sproutStrength}
                          unit='×'
                          ariaLabel='Sprout impulse'
                          onChange={(val) => {
                            updateSetting('sproutStrength', val);
                            unfreezePhysics();
                          }}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Auto-Freeze when Settled</label>
                        <span className='desc'>
                          Halt physics calculation once all node velocities fall below threshold (preserves 60fps)
                        </span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.autoFreeze}
                          ariaLabel='Auto-freeze physics'
                          onChange={(checked) => updateSetting('autoFreeze', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Agitate Simulation</label>
                        <span className='desc'>Re-awaken the physics engine and recalculate equilibrium</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ActionButton type='button' $variant='primary' onClick={() => unfreezePhysics()}>
                          Wake Physics Now ⚡
                        </ActionButton>
                      </ControlWrapper>
                    </SettingRow>
                  </SectionCard>
                </>
              )}

              {activeTab === 'timing' && (
                <>
                  <SectionHeader>
                    <h2>Diff & Replay Animation</h2>
                    <p>Fine-tune transition durations, stagger intervals, and diff highlight rings.</p>
                  </SectionHeader>
                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Diff Node Transition Time</label>
                        <span className='desc'>Duration for diff added/removed nodes to sprout or collapse</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={0.2}
                          max={1.5}
                          step={0.05}
                          value={settings.diffTransitionDuration}
                          unit='s'
                          ariaLabel='Diff transition duration'
                          onChange={(val) => updateSetting('diffTransitionDuration', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Diff Step Stagger Interval</label>
                        <span className='desc'>Delay between sequential node arrivals during diff playback</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <SliderControl
                          min={50}
                          max={600}
                          step={25}
                          value={settings.diffStaggerMs}
                          unit='ms'
                          ariaLabel='Diff stagger interval'
                          onChange={(val) => updateSetting('diffStaggerMs', val)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Celestial Sparkles Burst</label>
                        <span className='desc'>Emit particle sparkles when added or selected nodes appear</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showSparkles}
                          ariaLabel='Show sparkles'
                          onChange={(checked) => updateSetting('showSparkles', checked)}
                        />
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Diff Halos & Glow Rings</label>
                        <span className='desc'>Render neon instanced rings around changed nodes</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ToggleSwitch
                          checked={settings.showDiffHalos}
                          ariaLabel='Show diff halos'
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
                    <h2>Quick Presets & Configuration Backup</h2>
                    <p>Apply calibrated engine profiles or export/import your workspace settings as JSON.</p>
                  </SectionHeader>
                  <PresetGrid>
                    {(Object.keys(SETTINGS_PRESETS) as PresetKey[]).map((key) => {
                      const preset = SETTINGS_PRESETS[key];
                      return (
                        <PresetCard key={key}>
                          <div>
                            <h3>{preset.name}</h3>
                            <p>{preset.description}</p>
                          </div>
                          <ActionButton
                            type='button'
                            $variant='primary'
                            onClick={() => {
                              applyPreset(key);
                              unfreezePhysics();
                            }}
                          >
                            Apply Profile
                          </ActionButton>
                        </PresetCard>
                      );
                    })}
                  </PresetGrid>

                  <SectionCard>
                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Export Configuration</label>
                        <span className='desc'>Copy your customized configuration to the clipboard</span>
                      </SettingLabelGroup>
                      <ControlWrapper>
                        <ActionButton type='button' onClick={handleCopyJson}>
                          {copied ? 'Copied to Clipboard! ✓' : 'Copy JSON'}
                        </ActionButton>
                      </ControlWrapper>
                    </SettingRow>

                    <SettingRow>
                      <SettingLabelGroup>
                        <label>Import Configuration</label>
                        <span className='desc'>Paste a previously exported JSON config to restore it</span>
                      </SettingLabelGroup>
                    </SettingRow>

                    <JsonTextArea
                      placeholder='{"themePreset": "deep-space", "starCount": 1500, ...}'
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                    />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <ActionButton type='button' $variant='primary' onClick={handleApplyJson}>
                        Apply Imported JSON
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
