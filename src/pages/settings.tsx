import React, { useState, useRef, useEffect } from 'react';
import { GetStaticProps } from 'next';
import Link from 'next/link';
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
import { emit } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';
import type { MessageKey } from '@/i18n';
import {
  SliderControl,
  ToggleSwitch,
  SegmentedControl,
  ColorSwatches,
} from '@/components/dom/Settings/SettingsControls';

type TabKey = 'theme' | 'camera' | 'icons' | 'labels' | 'mesh' | 'physics' | 'timing' | 'presets';

function ActionButton({
  variant = 'ghost',
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger' | 'ghost' }) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-[5px] text-[0.75rem] font-semibold transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-sky-400 focus-visible:outline-offset-1',
        variant === 'ghost' &&
          'border-white/12 bg-white/[0.06] text-white/75 hover:border-white/20 hover:bg-white/12 hover:text-white',
        variant === 'danger' &&
          'border-red-500/25 bg-red-500/[0.12] text-red-300 hover:border-red-500/40 hover:bg-red-500/[0.22]',
        variant === 'primary' && 'border-sky-400 bg-sky-600 text-white hover:bg-sky-700',
        className,
      )}
    >
      {children}
    </button>
  );
}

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

  // Isolamento estrito do evento nativo de wheel dentro do drawer de configurações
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
      emit('grove:fitcamera', { preview: true });
    }, 60);
    return () => {
      clearTimeout(t);
      document.documentElement.style.setProperty('--grove-settings-width', '0px');
      emit('grove:fitcamera', { preview: true });
    };
  }, []);

  // Synchronize CSS variable --grove-settings-width with panelWidth so 3D canvas viewport matches preview pane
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
    <div className='fixed bottom-[46px] left-0 right-3 top-[58px] z-15 flex justify-end pointer-events-none max-sm:bottom-[40px] max-sm:right-0 max-sm:top-[52px]'>
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className='absolute left-6 top-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[rgba(13,17,23,0.75)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(0,0,0,0.4)] backdrop-blur-[12px] select-none pointer-events-auto animate-fade-in max-sm:hidden'
      >
        <span className='h-[7px] w-[7px] rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]' />
        <span>{t('settings.livePreview')}</span>
        <span className='text-[0.6875rem] font-normal text-white/50'>{t('settings.resizeHint')}</span>
      </div>

      <div
        ref={drawerRef}
        style={{ width: panelWidth }}
        data-settings-panel
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className='relative flex h-full min-w-[340px] max-w-[90vw] flex-col pointer-events-auto shadow-[-16px_0_48px_-12px_rgba(0,0,0,0.85)] max-sm:w-screen max-sm:min-w-full'
      >
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            handlePointerDown(e);
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={handleResetWidth}
          aria-label={t('settings.resizeAria')}
          title={t('settings.resizeTitle')}
          className='group absolute -left-[5px] top-0 bottom-0 z-25 flex w-2.5 cursor-ew-resize items-center justify-center select-none touch-none max-sm:hidden'
        >
          <div
            className={cn(
              'absolute left-1 top-0 bottom-0 w-0.5 transition-all duration-150 group-hover:bg-sky-400 group-hover:shadow-[0_0_8px_rgba(56,189,248,0.6)]',
              isDragging ? 'bg-sky-400 shadow-[0_0_10px_#38bdf8]' : 'bg-white/12',
            )}
          />
          <div
            className={cn(
              'relative z-2 rounded px-0.5 py-1.5 text-sm font-bold leading-none tracking-[-2px] shadow-[0_2px_8px_rgba(0,0,0,0.5)] transition-all duration-150 group-hover:scale-110 group-hover:border-sky-400 group-hover:text-sky-400',
              isDragging
                ? 'border border-sky-400 bg-[rgba(13,17,23,0.9)] text-sky-400'
                : 'border border-white/20 bg-[rgba(13,17,23,0.9)] text-white/60',
            )}
          >
            ⋮
          </div>
        </div>

        <div
          style={{
            backdropFilter: `blur(${settings.uiGlassBlur ?? 20}px)`,
            WebkitBackdropFilter: `blur(${settings.uiGlassBlur ?? 20}px)`,
          }}
          className='relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[rgba(12,16,25,0.92)] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)] pointer-events-auto animate-slide-drawer-in max-sm:rounded-none max-sm:border-x-0'
        >
          <header className='flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-white/[0.02] p-3 px-4 max-sm:p-2.5 max-sm:px-3'>
            <div className='flex flex-wrap items-center gap-2'>
              <h1 className='m-0 whitespace-nowrap text-[0.9375rem] font-bold tracking-tight text-white'>
                {t('settings.title')}
              </h1>
              <span className='inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/25 bg-emerald-400/[0.12] px-[7px] py-0.5 text-[0.6875rem] font-semibold text-emerald-400 before:h-[5px] before:w-[5px] before:rounded-full before:bg-emerald-400 before:shadow-[0_0_6px_#34d399]'>
                {t('settings.synced')}
              </span>
            </div>
            <div className='flex flex-wrap items-center gap-3.5'>
              <ActionButton
                type='button'
                variant='ghost'
                onClick={() => {
                  resetDefaults();
                  unfreezePhysics();
                }}
              >
                {t('settings.resetDefaults')}
              </ActionButton>
              <Link href='/' passHref legacyBehavior>
                <a className='inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-sky-400 bg-sky-600 px-3 py-[5px] text-[0.75rem] font-semibold text-white no-underline transition-all hover:bg-sky-700 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-sky-400 focus-visible:outline-offset-1'>
                  {t('settings.return')}
                </a>
              </Link>
            </div>
          </header>

          <div className='flex flex-1 overflow-hidden max-md:flex-col'>
            <nav className='flex w-[170px] flex-shrink-0 flex-col gap-1 overflow-y-auto border-r border-white/[0.08] bg-white/[0.015] p-2 max-md:w-full max-md:flex-row max-md:overflow-x-auto max-md:border-b max-md:border-r-0 max-md:p-1.5'>
              {(
                [
                  { id: 'theme', icon: '🎨', labelKey: 'settings.tab.theme' },
                  { id: 'camera', icon: '🎥', labelKey: 'settings.tab.camera' },
                  { id: 'icons', icon: '💎', labelKey: 'settings.tab.icons' },
                  { id: 'labels', icon: '🏷️', labelKey: 'settings.tab.labels' },
                  { id: 'mesh', icon: '🕸️', labelKey: 'settings.tab.mesh' },
                  { id: 'physics', icon: '⚛️', labelKey: 'settings.tab.physics' },
                  { id: 'timing', icon: '⏱️', labelKey: 'settings.tab.timing' },
                  { id: 'presets', icon: '⚡', labelKey: 'settings.tab.presets' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                const tabTitle = t(tab.labelKey as MessageKey);
                return (
                  <button
                    key={tab.id}
                    type='button'
                    onClick={() => setActiveTab(tab.id)}
                    title={tabTitle}
                    className={cn(
                      'flex w-full items-center gap-2 whitespace-nowrap rounded-md border px-2 py-1.5 text-left text-[0.75rem] font-medium transition-all duration-150 cursor-pointer max-md:w-auto max-md:px-2 max-md:py-1 focus-visible:outline focus-visible:outline-1 focus-visible:outline-sky-400 focus-visible:outline-offset-1',
                      isActive
                        ? 'border-sky-400/35 bg-sky-400/[0.12] text-sky-400'
                        : 'border-transparent bg-transparent text-white/70 hover:bg-white/[0.05] hover:text-white',
                    )}
                  >
                    <span
                      className={cn(
                        'tab-icon inline-flex flex-shrink-0 items-center justify-center text-sm leading-none',
                        isActive ? 'text-sky-400' : 'text-white/50',
                      )}
                    >
                      {tab.icon}
                    </span>
                    <span className='truncate whitespace-nowrap'>{tabTitle}</span>
                  </button>
                );
              })}
            </nav>

            <main className='flex flex-1 flex-col gap-5 overflow-y-auto p-4 pb-5 pl-4.5 [scrollbar-gutter:stable] max-sm:gap-4 max-sm:p-3'>
              {activeTab === 'theme' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.theme.title')}</h2>
                    <p>{t('settings.theme.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.themePreset')}</label>
                        <span className='desc'>{t('settings.themePresetDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.accentColor')}</label>
                        <span className='desc'>{t('settings.accentColorDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ColorSwatches
                          value={settings.accentColor}
                          onChange={(hex) => updateSetting('accentColor', hex)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.starDensity')}</label>
                        <span className='desc'>{t('settings.starDensityDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={0}
                          max={3000}
                          step={100}
                          value={settings.starCount}
                          unit='★'
                          ariaLabel={t('settings.aria.starCount')}
                          onChange={(val) => updateSetting('starCount', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.starSpeed')}</label>
                        <span className='desc'>{t('settings.starSpeedDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={0.1}
                          max={2.0}
                          step={0.1}
                          value={settings.starSpeed}
                          unit='x'
                          ariaLabel={t('settings.aria.starSpeed')}
                          onChange={(val) => updateSetting('starSpeed', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.glassBlur')}</label>
                        <span className='desc'>{t('settings.glassBlurDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={4}
                          max={28}
                          step={2}
                          value={settings.uiGlassBlur}
                          unit='px'
                          ariaLabel={t('settings.aria.glassBlur')}
                          onChange={(val) => updateSetting('uiGlassBlur', val)}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'camera' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.camera.title')}</h2>
                    <p>{t('settings.camera.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.viewMode')}</label>
                        <span className='desc'>{t('settings.viewModeDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SegmentedControl<ViewMode>
                          options={[
                            { label: '3D', value: '3d' },
                            { label: '2D', value: '2d' },
                            { label: 'ISO', value: 'isometric' },
                          ]}
                          value={settings.viewMode}
                          onChange={(val) => updateSetting('viewMode', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.fov')}</label>
                        <span className='desc'>{t('settings.fovDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={30}
                          max={90}
                          step={5}
                          value={settings.cameraFov}
                          unit='°'
                          ariaLabel={t('settings.aria.cameraFov')}
                          onChange={(val) => updateSetting('cameraFov', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.cinematicFlight')}</label>
                        <span className='desc'>{t('settings.cinematicFlightDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={0.5}
                          max={4.0}
                          step={0.1}
                          value={settings.cinematicFlightDuration}
                          unit='s'
                          ariaLabel={t('settings.aria.cinematicFlight')}
                          onChange={(val) => updateSetting('cinematicFlightDuration', val)}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'icons' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.icons.title')}</h2>
                    <p>{t('settings.icons.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.iconStyle')}</label>
                        <span className='desc'>{t('settings.iconStyleDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.iconScale')}</label>
                        <span className='desc'>{t('settings.iconScaleDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={0.6}
                          max={1.6}
                          step={0.1}
                          value={settings.iconScale}
                          unit='x'
                          ariaLabel={t('settings.aria.iconScale')}
                          onChange={(val) => updateSetting('iconScale', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.iconInheritance')}</label>
                        <span className='desc'>{t('settings.iconInheritanceDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.iconInheritance}
                          ariaLabel={t('settings.aria.iconInheritance')}
                          onChange={(checked) => updateSetting('iconInheritance', checked)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.harmonicPalette')}</label>
                        <span className='desc'>{t('settings.harmonicPaletteDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.harmonicPalette}
                          ariaLabel={t('settings.aria.harmonicPalette')}
                          onChange={(checked) => updateSetting('harmonicPalette', checked)}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'labels' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.labels.title')}</h2>
                    <p>{t('settings.labels.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.labelVisibility')}</label>
                        <span className='desc'>{t('settings.labelVisibilityDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SegmentedControl<LabelMode>
                          options={[
                            { label: t('settings.labelMode.always'), value: 'always' },
                            { label: t('settings.labelMode.hover'), value: 'hover' },
                            { label: t('settings.labelMode.hidden'), value: 'hidden' },
                          ]}
                          value={settings.labelMode}
                          onChange={(val) => updateSetting('labelMode', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.badgeMode')}</label>
                        <span className='desc'>{t('settings.badgeModeDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SegmentedControl<BadgeMode>
                          options={[
                            { label: t('settings.badgeMode.full'), value: 'full' },
                            { label: t('settings.badgeMode.simple'), value: 'simple' },
                            { label: t('settings.badgeMode.hidden'), value: 'hidden' },
                          ]}
                          value={settings.badgeMode}
                          onChange={(val) => updateSetting('badgeMode', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.rotateOrbitals')}</label>
                        <span className='desc'>{t('settings.rotateOrbitalsDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.rotateOrbitals}
                          ariaLabel={t('settings.aria.rotateOrbitals')}
                          onChange={(checked) => updateSetting('rotateOrbitals', checked)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.hqMaterials')}</label>
                        <span className='desc'>{t('settings.hqMaterialsDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.highQualityMaterials}
                          ariaLabel={t('settings.aria.hqMaterials')}
                          onChange={(checked) => updateSetting('highQualityMaterials', checked)}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'mesh' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.mesh.title')}</h2>
                    <p>{t('settings.mesh.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.connectionLines')}</label>
                        <span className='desc'>{t('settings.connectionLinesDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.showLines}
                          ariaLabel={t('settings.aria.connectionLines')}
                          onChange={(checked) => updateSetting('showLines', checked)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.architectureMesh')}</label>
                        <span className='desc'>{t('settings.architectureMeshDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.showArchitectureMesh}
                          ariaLabel={t('settings.aria.architectureMesh')}
                          onChange={(checked) => updateSetting('showArchitectureMesh', checked)}
                        />
                      </div>
                    </div>

                    {settings.showArchitectureMesh && (
                      <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                        <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                          <label>{t('settings.meshIntensity')}</label>
                          <span className='desc'>{t('settings.meshIntensityDesc')}</span>
                        </div>
                        <div className='order-2 my-0.5 flex w-full items-center'>
                          <SliderControl
                            min={0.05}
                            max={1.0}
                            step={0.05}
                            value={settings.architectureMeshIntensity}
                            unit=''
                            ariaLabel={t('settings.aria.meshIntensity')}
                            onChange={(val) => updateSetting('architectureMeshIntensity', val)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {activeTab === 'physics' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.physics.title')}</h2>
                    <p>{t('settings.physics.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.repulsion')}</label>
                        <span className='desc'>{t('settings.repulsionDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.springStrength')}</label>
                        <span className='desc'>{t('settings.springStrengthDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.springRest')}</label>
                        <span className='desc'>{t('settings.springRestDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.damping')}</label>
                        <span className='desc'>{t('settings.dampingDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.centerForce')}</label>
                        <span className='desc'>{t('settings.centerForceDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.sprout')}</label>
                        <span className='desc'>{t('settings.sproutDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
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
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.autoFreeze')}</label>
                        <span className='desc'>{t('settings.autoFreezeDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.autoFreeze}
                          ariaLabel={t('settings.aria.autoFreeze')}
                          onChange={(checked) => updateSetting('autoFreeze', checked)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.agitate')}</label>
                        <span className='desc'>{t('settings.agitateDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ActionButton type='button' variant='primary' onClick={() => unfreezePhysics()}>
                          {t('settings.wakePhysics')}
                        </ActionButton>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'timing' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.timing.title')}</h2>
                    <p>{t('settings.timing.desc')}</p>
                  </div>
                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.diffTransition')}</label>
                        <span className='desc'>{t('settings.diffTransitionDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={0.2}
                          max={1.5}
                          step={0.05}
                          value={settings.diffTransitionDuration}
                          unit='s'
                          ariaLabel={t('settings.aria.diffTransition')}
                          onChange={(val) => updateSetting('diffTransitionDuration', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.diffStagger')}</label>
                        <span className='desc'>{t('settings.diffStaggerDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <SliderControl
                          min={50}
                          max={600}
                          step={25}
                          value={settings.diffStaggerMs}
                          unit='ms'
                          ariaLabel={t('settings.aria.diffStagger')}
                          onChange={(val) => updateSetting('diffStaggerMs', val)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.sparkles')}</label>
                        <span className='desc'>{t('settings.sparklesDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.showSparkles}
                          ariaLabel={t('settings.aria.sparkles')}
                          onChange={(checked) => updateSetting('showSparkles', checked)}
                        />
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.diffHalos')}</label>
                        <span className='desc'>{t('settings.diffHalosDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ToggleSwitch
                          checked={settings.showDiffHalos}
                          ariaLabel={t('settings.aria.diffHalos')}
                          onChange={(checked) => updateSetting('showDiffHalos', checked)}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'presets' && (
                <>
                  <div className='mb-1 [&>h2]:m-0 [&>h2]:mb-1 [&>h2]:text-[0.9375rem] [&>h2]:font-semibold [&>h2]:text-white [&>p]:m-0 [&>p]:text-[0.72rem] [&>p]:leading-snug [&>p]:text-white/55'>
                    <h2>{t('settings.presets.title')}</h2>
                    <p>{t('settings.presets.desc')}</p>
                  </div>
                  <div className='grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4'>
                    {(Object.keys(SETTINGS_PRESETS) as PresetKey[]).map((key) => {
                      return (
                        <div
                          key={key}
                          className='flex flex-col justify-between gap-3 rounded-lg border border-white/[0.08] bg-white/[0.03] p-4'
                        >
                          <div>
                            <h3 className='m-0 mb-1 text-[0.875rem] font-semibold text-white'>
                              {t(`settings.preset.${key}.name` as MessageKey)}
                            </h3>
                            <p className='m-0 text-[0.75rem] leading-relaxed text-white/60'>
                              {t(`settings.preset.${key}.desc` as MessageKey)}
                            </p>
                          </div>
                          <ActionButton
                            type='button'
                            variant='primary'
                            onClick={() => {
                              applyPreset(key);
                              unfreezePhysics();
                            }}
                          >
                            {t('settings.applyProfile')}
                          </ActionButton>
                        </div>
                      );
                    })}
                  </div>

                  <div className='flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4'>
                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.exportConfig')}</label>
                        <span className='desc'>{t('settings.exportConfigDesc')}</span>
                      </div>
                      <div className='order-2 my-0.5 flex w-full items-center'>
                        <ActionButton type='button' onClick={handleCopyJson}>
                          {copied ? t('settings.copiedClipboard') : t('settings.copyJson')}
                        </ActionButton>
                      </div>
                    </div>

                    <div className='flex flex-col gap-1.5 border-b border-white/[0.05] py-2.5 last:border-b-0 last:pb-0'>
                      <div className='contents [&>label]:order-1 [&>label]:block [&>label]:text-[0.8125rem] [&>label]:font-semibold [&>label]:tracking-tight [&>label]:text-white [&>span.desc]:order-3 [&>span.desc]:block [&>span.desc]:text-[0.7rem] [&>span.desc]:leading-snug [&>span.desc]:text-white/50'>
                        <label>{t('settings.importConfig')}</label>
                        <span className='desc'>{t('settings.importConfigDesc')}</span>
                      </div>
                    </div>

                    <textarea
                      placeholder='{"themePreset": "deep-space", "starCount": 1500, ...}'
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                      className='h-[120px] w-full resize-y rounded-md border border-white/12 bg-black/40 p-3 font-mono text-[0.75rem] text-sky-400 outline-none focus:border-transparent focus:outline-2 focus:outline-sky-400'
                    />

                    <div className='flex items-center gap-4'>
                      <ActionButton type='button' variant='primary' onClick={handleApplyJson}>
                        {t('settings.applyImported')}
                      </ActionButton>
                      {importStatus && (
                        <div className='inline-flex items-center gap-1.5 text-[0.75rem] text-emerald-400 animate-fade-in'>
                          {importStatus}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Settings — Node Grove' } };
};

// Renders the live interactive 3D project tree in the persistent canvas
SettingsPage.canvas = () => <HomeTree />;
