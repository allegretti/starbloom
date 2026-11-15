import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import HomeTree from '@/components/canvas/HomeTree';
import HomeD3Tree from '@/components/d3/HomeD3Tree';
import {
  useSettings,
  DEFAULT_SETTINGS,
  GroveSettings,
  ThemePreset,
  IconStyle,
  LodMode,
  LabelMode,
  BadgeMode,
  ViewMode,
  D3NodeStyle,
  TimeFormat,
  ScreenshotResolution,
  ScreenshotAction,
  SETTINGS_PRESETS,
  PresetKey,
  detectActivePreset,
  countModifiedFromDefault,
} from '@/context/SettingsContext';
import { pulsePhysics, replaySprout, unfreezePhysics } from '@/components/canvas/physicsControl';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { SettingsIcon } from '@/components/dom/NavIcons';
import { getPreviousPath } from '@/lib/navigationHistory';
import { cn } from '@/lib/cn';
import { StudioPanel } from '@/components/dom/StudioPanel';
import type { MessageKey } from '@/i18n';
import type { TechConfig } from '@/config/techIcons';
import type { GraphMetricsDetail } from '@/components/dom/StatusBar';
import {
  SliderControl,
  ToggleSwitch,
  SegmentedControl,
  ColorSwatches,
  ThemePresetCards,
  SettingRow,
} from '@/components/dom/Settings/SettingsControls';
import {
  DEGRADATION_TOLERANCE_RANGE,
  OBSERVATION_SECONDS_RANGE,
  RESTORATION_TOLERANCE_RANGE,
} from '@/components/dom/StatusBar/autoQuality';

type StudioTabKey =
  | 'general'
  | 'appearance'
  | 'cosmos'
  | 'camera'
  | 'atoms'
  | 'physics'
  | 'project'
  | 'diagnostics'
  | 'diff'
  | 'profiles'
  | 'advanced';

type PendingAction =
  { type: 'reset-defaults' | 'reset-ui' | 'reset-all' } | { type: 'profile'; preset: PresetKey } | null;

const PRESET_KEYS: PresetKey[] = ['default', 'performance', 'ultra', 'minimal', 'gource'];

function ActionButton({
  variant = 'ghost',
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger' | 'ghost' | 'accent' }) {
  return (
    <button
      type='button'
      {...props}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-[5px] text-[0.74rem] font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'ghost' &&
          'border-white/12 bg-white/[0.06] text-white/80 hover:border-white/25 hover:bg-white/12 hover:text-white',
        variant === 'danger' &&
          'border-red-500/25 bg-red-500/[0.12] text-red-300 hover:border-red-500/40 hover:bg-red-500/[0.22]',
        variant === 'primary' &&
          'border-grove-accent bg-grove-accent/25 text-white hover:bg-grove-accent/35 shadow-[0_0_12px_rgb(var(--grove-accent-rgb)/0.2)]',
        variant === 'accent' &&
          'border-grove-accent/45 bg-grove-accent/15 text-grove-accent hover:border-grove-accent hover:bg-grove-accent/25',
        className,
      )}>
      {children}
    </button>
  );
}

function SubgroupHeader({ title }: { title: string }) {
  return (
    <div className='mt-2 flex items-center gap-2 pt-1 first:mt-0 first:pt-0'>
      <span className='text-[11px] font-bold uppercase tracking-[0.08em] text-grove-accent/90'>{title}</span>
      <div className='h-px flex-1 bg-white/[0.08]' />
    </div>
  );
}

function isSettingModified<K extends keyof GroveSettings>(settings: GroveSettings, key: K): boolean {
  const a = settings[key];
  const b = DEFAULT_SETTINGS[key];
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) >= 0.0001;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a.toLowerCase() !== b.toLowerCase();
  }
  return a !== b;
}

interface PageProps {
  title: string;
}

export default function SettingsPage() {
  const { t, resetLocale } = useTranslation();
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }
  const { settings, updateSetting, applyPreset, resetDefaults, exportJson, importJson } = useSettings();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const handleClose = useCallback(() => {
    const target = getPreviousPath('/settings');
    if (router) {
      void router.push(target);
    } else if (typeof window !== 'undefined') {
      window.location.href = target;
    }
  }, [router]);

  // Handle ESC key to return to previous page
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingAction) {
          setPendingAction(null);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, pendingAction]);

  const [activeTab, setActiveTab] = useState<StudioTabKey>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [importStatus, setImportStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Live 3D canvas telemetry & simulation state
  const [isPhysicsFrozen, setIsPhysicsFrozen] = useState(false);
  const [isSimulatingDiff, setIsSimulatingDiff] = useState(false);
  const [scanMap, setScanMap] = useState<Record<string, TechConfig> | null>(null);
  const [isNodeZoomActive, setIsNodeZoomActive] = useState(false);
  const [exemplarIndex, setExemplarIndex] = useState(0);
  const flightToggleIndexRef = useRef(0);

  // Page-specific cleanup when leaving Settings (panel layout is handled by StudioPanel).
  useEffect(() => {
    return () => {
      emit('grove:previewdiff', { active: false });
      emit('grove:selectnode', { nodeId: null });
    };
  }, []);

  // Listen to graph scan data so Node Zoom & Flight Test pick rich real nodes from the user's project
  useGroveEvent<Record<string, TechConfig>>('grove:scandata', (detail) => {
    if (detail && typeof detail === 'object') {
      setScanMap(detail);
    }
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/git/scan?ref=WORKTREE')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.scan) {
          setScanMap((prev) => prev ?? data.scan);
        }
      })
      .catch(() => {
        // Silent fallback in offline/unit-test environments
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useGroveEvent<GraphMetricsDetail>('grove:graphmetrics', (detail) => {
    if (detail && detail.isPhysicsFrozen !== undefined) {
      setIsPhysicsFrozen(detail.isPhysicsFrozen);
    }
  });

  useGroveEvent<{ active?: boolean }>('grove:previewdiffstate', (detail) => {
    setIsSimulatingDiff(Boolean(detail?.active));
  });

  // Ranked exemplar nodes: first nodes with BOTH 3D icon + corner badge (e.g. tsconfig.json), then tech SVG icons, then core anchors
  const exemplarNodeIds = useMemo(() => {
    if (!scanMap) return ['package.json', 'root'];
    const both: string[] = [];
    const withIcon: string[] = [];
    for (const [id, cfg] of Object.entries(scanMap)) {
      if (id === 'root' || cfg.kind === 'group') continue;
      if (cfg.icon && cfg.badge) {
        both.push(id);
      } else if (cfg.icon && cfg.icon !== 'folder') {
        withIcon.push(id);
      }
    }
    const combined = [...both, ...withIcon, 'package.json', 'root'].filter((id, idx, arr) => {
      return arr.indexOf(id) === idx && (scanMap[id] !== undefined || id === 'package.json' || id === 'root');
    });
    return combined.length > 0 ? combined : ['package.json'];
  }, [scanMap]);

  // Automatic Node Zoom when entering the 'atoms' tab; restore overview when leaving 'atoms'
  const prevTabRef = useRef<StudioTabKey>(activeTab);
  useEffect(() => {
    const prevTab = prevTabRef.current;
    prevTabRef.current = activeTab;

    if (activeTab === 'atoms' && prevTab !== 'atoms') {
      const targetNode = exemplarNodeIds[exemplarIndex % exemplarNodeIds.length] ?? 'package.json';
      setIsNodeZoomActive(true);
      emit('grove:selectnode', { nodeId: targetNode });
    } else if (activeTab !== 'atoms' && prevTab === 'atoms' && isNodeZoomActive) {
      setIsNodeZoomActive(false);
      emit('grove:selectnode', { nodeId: null });
    }
  }, [activeTab, exemplarIndex, exemplarNodeIds, isNodeZoomActive]);

  const handleToggleNodeZoom = () => {
    if (isNodeZoomActive) {
      setIsNodeZoomActive(false);
      emit('grove:selectnode', { nodeId: null });
    } else {
      const targetNode = exemplarNodeIds[exemplarIndex % exemplarNodeIds.length] ?? 'package.json';
      setIsNodeZoomActive(true);
      emit('grove:selectnode', { nodeId: targetNode });
    }
  };

  const handleCycleExemplarNode = () => {
    const nextIdx = (exemplarIndex + 1) % exemplarNodeIds.length;
    setExemplarIndex(nextIdx);
    const targetNode = exemplarNodeIds[nextIdx] ?? 'package.json';
    setIsNodeZoomActive(true);
    emit('grove:selectnode', { nodeId: targetNode });
  };

  const handleTestFlight = () => {
    const idx = flightToggleIndexRef.current % exemplarNodeIds.length;
    flightToggleIndexRef.current += 1;
    const targetNode = exemplarNodeIds[idx] ?? 'package.json';
    emit('grove:selectnode', { nodeId: targetNode });
  };

  const handleSimulateDiff = () => {
    if (isSimulatingDiff) {
      emit('grove:previewdiff', { active: false });
      return;
    }
    emit('grove:previewdiff', {
      active: true,
      staggerMs: settings.diffStaggerMs,
      transitionSec: settings.diffTransitionDuration,
    });
  };

  const handlePhysicsChange = <K extends keyof GroveSettings>(key: K, value: GroveSettings[K], pulse = 0.45) => {
    updateSetting(key, value);
    if (pulse > 0) {
      pulsePhysics(pulse);
    } else {
      unfreezePhysics();
    }
  };

  const resetSingle = <K extends keyof GroveSettings>(key: K, isPhysics = false) => {
    updateSetting(key, DEFAULT_SETTINGS[key]);
    if (isPhysics) {
      pulsePhysics(0.45);
    }
  };

  const handleCopyJson = async () => {
    const json = exportJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setJsonInput(json);
    }
  };

  const handleDownloadJson = () => {
    const json = exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grove-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = () => {
    if (!jsonInput.trim()) return;
    const ok = importJson(jsonInput);
    if (ok) {
      setImportStatus({ ok: true, text: t('settings.configApplied') });
      setJsonInput('');
      pulsePhysics(0.5);
    } else {
      setImportStatus({ ok: false, text: t('settings.configInvalid') });
    }
    setTimeout(() => setImportStatus(null), 3500);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const ok = importJson(content);
      if (ok) {
        setImportStatus({ ok: true, text: t('settings.configApplied') });
        pulsePhysics(0.5);
      } else {
        setImportStatus({ ok: false, text: t('settings.configInvalid') });
      }
      setTimeout(() => setImportStatus(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activePreset = useMemo(() => detectActivePreset(settings), [settings]);
  const modifiedCount = useMemo(() => countModifiedFromDefault(settings), [settings]);
  // Hiding the Auto-quality control from the status bar also turns the optimizer off.
  const autoQualityAdjustable = settings.autoQuality && settings.showAutoQualityStatusBar;

  const TABS: { key: StudioTabKey; labelKey: MessageKey; icon: string }[] = [
    { key: 'general', labelKey: 'settings.studio.tab.general', icon: '⚙' },
    { key: 'appearance', labelKey: 'settings.studio.tab.appearance', icon: '✦' },
    { key: 'cosmos', labelKey: 'settings.studio.tab.cosmos', icon: '✧' },
    { key: 'camera', labelKey: 'settings.studio.tab.camera', icon: '🎥' },
    { key: 'atoms', labelKey: 'settings.studio.tab.atoms', icon: '💎' },
    { key: 'physics', labelKey: 'settings.studio.tab.physics', icon: '⚡' },
    { key: 'project', labelKey: 'settings.studio.tab.project', icon: '📁' },
    { key: 'diagnostics', labelKey: 'settings.studio.tab.diagnostics', icon: '🩺' },
    { key: 'diff', labelKey: 'settings.studio.tab.diff', icon: '↔' },
    { key: 'profiles', labelKey: 'settings.studio.tab.profiles', icon: '▤' },
    { key: 'advanced', labelKey: 'settings.studio.tab.advanced', icon: '⌘' },
  ];

  const requestPreset = (presetKey: PresetKey) => {
    if (activePreset === 'custom') {
      setPendingAction({ type: 'profile', preset: presetKey });
      return;
    }
    applyPreset(presetKey, 'replace');
    pulsePhysics(0.6);
  };

  const confirmPendingAction = (profileMode: 'merge' | 'replace' = 'merge') => {
    if (!pendingAction) return;
    if (pendingAction.type === 'profile') {
      applyPreset(pendingAction.preset, profileMode);
      pulsePhysics(0.6);
    } else if (pendingAction.type === 'reset-defaults') {
      resetDefaults();
      pulsePhysics(0.5);
    } else if (pendingAction.type === 'reset-ui') {
      for (const key of ['grove:settings:panel-width', 'grove:diagnostics:panel-width']) {
        localStorage.removeItem(key);
      }
      resetLocale();
      resetDefaults(false);
      emit('grove:panelwidthreset');
      pulsePhysics(0.5);
    } else {
      localStorage.clear();
      resetDefaults(false);
      pulsePhysics(0.5);
    }
    setPendingAction(null);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;
  const matchesSearch = (...terms: string[]) => {
    if (!isSearching) return true;
    return terms.some((term) => term.toLowerCase().includes(normalizedQuery));
  };

  const showSection = (tabKey: StudioTabKey, sectionTerms: string[]) => {
    if (!isSearching) return activeTab === tabKey;
    return matchesSearch(...sectionTerms);
  };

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
  ];

  const isOrthoView = settings.viewMode !== '3d';

  const hasAnySearchMatch =
    !isSearching ||
    matchesSearch(
      t('settings.themePreset'),
      t('settings.accentColor'),
      t('settings.harmonicPalette'),
      t('settings.glassBlur'),
      t('settings.starSize'),
      t('settings.starDensity'),
      t('settings.starSpeed'),
      t('settings.viewMode'),
      t('settings.fov'),
      t('settings.cinematicFlight'),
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
      t('settings.connectionLines'),
      t('settings.architectureMesh'),
      t('settings.meshIntensity'),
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
      t('settings.diffHalos'),
      t('settings.sparkles'),
      t('settings.diffTransition'),
      t('settings.diffStagger'),
      t('settings.treatHighComplexityAsError'),
      t('settings.exportConfig'),
      t('settings.importConfig'),
      'blur',
      'fov',
      'spring',
      'diff',
      'json',
      'preset',
      'diagnostic',
      'project',
      'halo',
      'complexity',
    );

  return (
    <>
      {settings.viewMode === '2d' && <HomeD3Tree />}
      <div className='pointer-events-none fixed inset-x-0 bottom-[44px] top-[60px] z-30 flex justify-end px-3 max-md:bottom-[40px] max-md:top-[56px] max-md:px-1.5'>
        {/* Right Frosted Glass Grove Studio Drawer */}
        <StudioPanel
          storageKey='grove:settings:panel-width'
          color='purple'
          defaultWidthRatio={0.5}
          dataSettingsPanel
          className='border border-[var(--grove-border,rgba(255,255,255,0.1))] bg-[var(--grove-bg-panel,rgba(14,17,26,0.84))] text-[var(--grove-text,#f8fafc)] shadow-[-12px_0_44px_rgba(0,0,0,0.6)] [backdrop-filter:blur(var(--grove-glass-blur,14px))] [-webkit-backdrop-filter:blur(var(--grove-glass-blur,14px))]'>
          {/* 1. Studio Top Header */}
          <div className='flex flex-shrink-0 items-center justify-between border-b border-white/[0.08] bg-slate-900/60 px-4 py-3'>
            <div className='flex min-w-0 items-center gap-3'>
              <div className='flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-purple-500/30 bg-purple-500/[0.18] text-purple-400'>
                <SettingsIcon size={18} />
              </div>
              <div className='min-w-0'>
                <h1 className='m-0 truncate text-base font-bold tracking-tight text-white'>{t('settings.title')}</h1>
                <div className='flex flex-wrap items-center gap-2 text-[0.72rem] text-white/55'>
                  <span className='inline-flex items-center gap-1.5 font-medium text-emerald-300/90'>
                    <span className='h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]' />
                    {t('settings.synced')}
                  </span>
                  <span aria-hidden='true' className='text-white/20'>
                    •
                  </span>
                  <span className='font-mono text-[11px] text-white/45'>{t('settings.studio.shortcutHint')}</span>
                </div>
              </div>
            </div>

            <div className='flex items-center gap-2'>
              <ActionButton variant='danger' onClick={() => setPendingAction({ type: 'reset-defaults' })}>
                {t('settings.resetDefaults')}
                {modifiedCount > 0 && (
                  <span className='rounded-full bg-red-500/25 px-1.5 py-0 font-mono text-[10px] text-red-200'>
                    {modifiedCount}
                  </span>
                )}
              </ActionButton>
              <button
                type='button'
                onClick={handleClose}
                aria-label={t('common.close')}
                title={t('common.close')}
                data-testid='settings-close-button'
                className='group flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition-all duration-150 hover:border-white/20 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400'>
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2.2'
                  strokeLinecap='round'
                  strokeLinejoin='round'>
                  <line x1='18' y1='6' x2='6' y2='18' />
                  <line x1='6' y1='6' x2='18' y2='18' />
                </svg>
              </button>
            </div>
          </div>

          {/* 2. Quick Profiles Bar + Instant Filter */}
          <div className='flex flex-shrink-0 flex-col gap-2 border-b border-white/[0.07] bg-black/20 px-4 py-2.5'>
            {/* Search input */}
            <div className='relative flex items-center'>
              <svg
                width='13'
                height='13'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
                className='pointer-events-none absolute left-2.5 text-white/40'>
                <circle cx='11' cy='11' r='8' />
                <line x1='21' y1='21' x2='16.65' y2='16.65' />
              </svg>
              <input
                type='search'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('settings.studio.searchPlaceholder')}
                aria-label={t('settings.studio.searchPlaceholder')}
                className='w-full rounded-lg border border-white/10 bg-white/[0.04] py-1.5 pl-8 pr-7 text-[0.78rem] text-white placeholder:text-white/35 outline-none transition-colors focus:border-grove-accent/55 focus:bg-white/[0.07]'
              />
              {isSearching && (
                <button
                  type='button'
                  onClick={() => setSearchQuery('')}
                  aria-label={t('settings.studio.searchClear')}
                  className='absolute right-2 cursor-pointer rounded px-1 text-xs text-white/50 hover:text-white'>
                  ✕
                </button>
              )}
            </div>

            {/* 1-Click Quick Presets Strip */}
            <div data-testid='quick-profiles-strip' className='flex flex-wrap items-center gap-1.5 py-0.5'>
              <span className='flex-shrink-0 text-[10.5px] font-semibold uppercase tracking-wider text-white/40'>
                {t('settings.studio.profilesLabel')}:
              </span>
              {PRESET_KEYS.map((pKey) => {
                const isCurrent = activePreset === pKey;
                return (
                  <button
                    key={pKey}
                    type='button'
                    onClick={() => requestPreset(pKey)}
                    title={t(`settings.preset.${pKey}.desc` as MessageKey)}
                    aria-pressed={isCurrent}
                    className={cn(
                      'flex-shrink-0 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent',
                      isCurrent
                        ? 'border-grove-accent/60 bg-grove-accent/20 text-grove-accent shadow-[0_0_10px_rgb(var(--grove-accent-rgb)/0.18)]'
                        : 'border-white/10 bg-white/[0.04] text-white/65 hover:border-white/20 hover:bg-white/[0.08] hover:text-white',
                    )}>
                    {t(`settings.preset.${pKey}.name` as MessageKey)}
                  </button>
                );
              })}
              {activePreset === 'custom' && (
                <span className='flex-shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-amber-200'>
                  {t('settings.studio.customProfile')} • {t('settings.studio.modifiedCount', { count: modifiedCount })}
                </span>
              )}
            </div>
          </div>

          {/* 3. Studio Domain Navigation Tabs (hidden while filtering across all domains) */}
          {!isSearching && (
            <div
              role='tablist'
              aria-label={t('settings.title')}
              className='flex flex-shrink-0 flex-wrap gap-1 border-b border-white/[0.08] bg-black/25 p-1.5'>
              {TABS.map((tab) => {
                const selected = activeTab === tab.key;
                const label = t(tab.labelKey);
                return (
                  <button
                    key={tab.key}
                    type='button'
                    role='tab'
                    aria-selected={selected}
                    aria-label={label}
                    title={label}
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      'flex min-h-[48px] flex-none cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border px-2.5 py-1.5 text-center transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent',
                      selected
                        ? 'border-grove-accent/45 bg-grove-accent/15 text-grove-accent shadow-[0_2px_10px_rgb(var(--grove-accent-rgb)/0.14)]'
                        : 'border-transparent bg-transparent text-white/55 hover:bg-white/[0.05] hover:text-white/90',
                    )}>
                    <span aria-hidden='true' className='text-[13px] leading-none'>
                      {tab.icon}
                    </span>
                    <span className='whitespace-nowrap text-center text-[10px] font-semibold leading-tight'>
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 4. Scrollable Domain Content */}
          <div role='tabpanel' className='grove-scroll flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4'>
            {!hasAnySearchMatch && (
              <div className='flex flex-col items-center justify-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] py-10 text-center text-xs text-white/50'>
                <span>{t('settings.studio.noResults')}</span>
              </div>
            )}

            {/* =================================================================
              DOMAIN 1: GENERAL
             ================================================================= */}
            {showSection('general', [
              t('settings.timeFormat'),
              t('settings.timeFormatDesc'),
              'time',
              '12h',
              '24h',
              'clock',
              t('settings.autoQualityStatusBar'),
              t('settings.autoQualityStatusBarDesc'),
              'auto-quality',
              'fps',
              'optimizer',
              t('settings.screenshotResolution'),
              t('settings.screenshotResolutionDesc'),
              t('settings.screenshotAction'),
              t('settings.screenshotActionDesc'),
              'screenshot',
              'capture',
              '4k',
              'clipboard',
            ]) && (
              <section className='flex flex-col gap-3'>
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.general.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.general.desc')}
                  </p>
                </div>

                {matchesSearch(
                  t('settings.timeFormat'),
                  t('settings.timeFormatDesc'),
                  'time',
                  '12h',
                  '24h',
                  'clock',
                ) && (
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
                )}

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
                  t('settings.autoQualityDegradationToleranceDesc'),
                  'auto-quality',
                  'tolerance',
                  'degradation',
                ) && (
                  <SettingRow
                    label={t('settings.autoQualityDegradationTolerance')}
                    description={t('settings.autoQualityDegradationToleranceDesc')}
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

                {matchesSearch(
                  t('settings.screenshotResolution'),
                  t('settings.screenshotResolutionDesc'),
                  'screenshot',
                  'capture',
                  '4k',
                  'resolution',
                ) && (
                  <SettingRow
                    label={t('settings.screenshotResolution')}
                    description={t('settings.screenshotResolutionDesc')}
                    isModified={isSettingModified(settings, 'screenshotResolution')}
                    onReset={() => resetSingle('screenshotResolution')}
                    resetTitle={t('settings.studio.resetItem')}>
                    <SegmentedControl<ScreenshotResolution>
                      value={settings.screenshotResolution}
                      onChange={(val) => updateSetting('screenshotResolution', val)}
                      options={[
                        { label: t('status.screenshot4k'), value: '4k' },
                        { label: t('status.screenshotHd'), value: 'hd' },
                      ]}
                    />
                  </SettingRow>
                )}

                {matchesSearch(
                  t('settings.screenshotAction'),
                  t('settings.screenshotActionDesc'),
                  'screenshot',
                  'capture',
                  'clipboard',
                  'download',
                ) && (
                  <SettingRow
                    label={t('settings.screenshotAction')}
                    description={t('settings.screenshotActionDesc')}
                    isModified={isSettingModified(settings, 'screenshotAction')}
                    onReset={() => resetSingle('screenshotAction')}
                    resetTitle={t('settings.studio.resetItem')}>
                    <SegmentedControl<ScreenshotAction>
                      value={settings.screenshotAction}
                      onChange={(val) => updateSetting('screenshotAction', val)}
                      options={[
                        { label: t('status.screenshotDownload'), value: 'download' },
                        { label: t('status.screenshotCopy'), value: 'clipboard' },
                      ]}
                    />
                  </SettingRow>
                )}
              </section>
            )}

            {/* =================================================================
              DOMAIN 2: APPEARANCE
             ================================================================= */}
            {showSection('appearance', [
              t('settings.themePreset'),
              t('settings.accentColor'),
              t('settings.harmonicPalette'),
              t('settings.glassBlur'),
              'theme',
              'blur',
              'color',
              'glass',
            ]) && (
              <section className='flex flex-col gap-3'>
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.appearance.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.appearance.desc')}
                  </p>
                </div>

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
                      onChange={(val) => updateSetting('themePreset', val)}
                    />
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

                {matchesSearch(
                  t('settings.harmonicPalette'),
                  t('settings.harmonicPaletteDesc'),
                  'harmonic',
                  'palette',
                ) && (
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
              </section>
            )}

            {/* =================================================================
              DOMAIN 3: COSMOS
             ================================================================= */}
            {showSection('cosmos', [
              t('settings.starSize'),
              t('settings.starDensity'),
              t('settings.starSpeed'),
              'star',
              'size',
              'cosmos',
            ]) && (
              <section className='flex flex-col gap-3'>
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.cosmos.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.cosmos.desc')}
                  </p>
                </div>

                {matchesSearch(t('settings.starSize'), t('settings.starSizeDesc'), 'star', 'size', 'cosmos') && (
                  <SettingRow
                    label={t('settings.starSize')}
                    description={t('settings.starSizeDesc')}
                    isModified={isSettingModified(settings, 'starSize')}
                    onReset={() => resetSingle('starSize')}
                    resetTitle={t('settings.studio.resetItem')}>
                    <SliderControl
                      min={1}
                      max={64}
                      step={1}
                      unit='x'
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
                    isModified={isSettingModified(settings, 'starCount')}
                    onReset={() => resetSingle('starCount')}
                    resetTitle={t('settings.studio.resetItem')}>
                    <SliderControl
                      min={0}
                      max={3000}
                      step={100}
                      unit='★'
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
                    isModified={isSettingModified(settings, 'starSpeed')}
                    onReset={() => resetSingle('starSpeed')}
                    resetTitle={t('settings.studio.resetItem')}>
                    <SliderControl
                      min={0}
                      max={3}
                      step={0.1}
                      unit='x'
                      defaultValue={DEFAULT_SETTINGS.starSpeed}
                      minLabel={t('settings.studio.scale.static')}
                      maxLabel={t('settings.studio.scale.warp')}
                      value={settings.starSpeed}
                      ariaLabel={t('settings.aria.starSpeed')}
                      onChange={(val) => updateSetting('starSpeed', val)}
                    />
                  </SettingRow>
                )}
              </section>
            )}

            {/* =================================================================
              DOMAIN 4: CAMERA & NAVIGATION (3 settings + Live Flight Test)
             ================================================================= */}
            {showSection('camera', [
              t('settings.viewMode'),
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
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.tab.camera')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>{t('settings.camera.desc')}</p>
                </div>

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

                {matchesSearch(
                  t('settings.cinematicFlight'),
                  t('settings.cinematicFlightDesc'),
                  'flight',
                  'camera',
                ) && (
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
              </section>
            )}

            {/* =================================================================
              DOMAIN 3: ATOMS, 3D ICONS & LABELS (7 settings + Auto Node Zoom)
             ================================================================= */}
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
                <div className='flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5'>
                  <div className='min-w-[200px] flex-1'>
                    <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.atoms.title')}</h2>
                    <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                      {t('settings.studio.atoms.desc')}
                    </p>
                  </div>
                  <div className='flex items-center gap-1.5'>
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
                  </div>
                </div>

                <SubgroupHeader title={t('settings.studio.group.geometry')} />

                {matchesSearch(
                  t('settings.iconStyle'),
                  t('settings.iconStyleDesc'),
                  'icon',
                  'wireframe',
                  'extrude',
                ) && (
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

                <SubgroupHeader title={t('settings.studio.group.plates')} />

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
              </section>
            )}

            {/* =================================================================
              DOMAIN 4: NETWORK STRUCTURE & FORCE PHYSICS (10 settings)
             ================================================================= */}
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
                <div className='flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5'>
                  <div className='min-w-[200px] flex-1'>
                    <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.physics.title')}</h2>
                    <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                      {t('settings.studio.physics.desc')}
                    </p>
                  </div>

                  <div className='flex items-center gap-2'>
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
                  </div>
                </div>

                <SubgroupHeader title={t('settings.studio.group.connections')} />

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

                {matchesSearch(
                  t('settings.architectureMesh'),
                  t('settings.architectureMeshDesc'),
                  'mesh',
                  'imports',
                ) && (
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

                <SubgroupHeader title={t('settings.studio.group.forces')} />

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

                <SubgroupHeader title={t('settings.studio.group.boundary')} />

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
              </section>
            )}

            {/* =================================================================
              DOMAIN 5: PROJECT
             ================================================================= */}
            {showSection('project', [
              t('settings.autoFitToScreen'),
              t('settings.autoFitToScreenDesc'),
              'auto-fit',
              'framing',
              'zoom',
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
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.project.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.project.desc')}
                  </p>
                </div>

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
              </section>
            )}

            {/* =================================================================
              DOMAIN 6: DIAGNOSTICS
             ================================================================= */}
            {showSection('diagnostics', [
              t('settings.studio.tab.diagnostics'),
              t('settings.treatHighComplexityAsError'),
              t('settings.treatHighComplexityAsErrorDesc'),
              'diagnostic',
              'halo',
              'complexity',
              'cve',
              'security',
            ]) && (
              <section className='flex flex-col gap-3'>
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.diagnostics.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.diagnostics.desc')}
                  </p>
                </div>

                <SubgroupHeader title={t('settings.studio.group.halos')} />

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
              t('settings.timelineBeamDuration'),
              'diff',
              'sparkle',
              'stagger',
              'timeline',
              'avatar',
              'laser',
            ]) && (
              <section className='flex flex-col gap-3'>
                <div className='flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5'>
                  <div className='min-w-[200px] flex-1'>
                    <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.diff.title')}</h2>
                    <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                      {t('settings.studio.diff.desc')}
                    </p>
                  </div>

                  <ActionButton variant={isSimulatingDiff ? 'primary' : 'accent'} onClick={handleSimulateDiff}>
                    {isSimulatingDiff ? t('settings.studio.simulatingDiff') : t('settings.studio.simulateDiff')}
                  </ActionButton>
                </div>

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

                {matchesSearch(
                  t('settings.diffTransition'),
                  t('settings.diffTransitionDesc'),
                  'diff',
                  'transition',
                ) && (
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
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.profiles.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.profiles.desc')}
                  </p>
                </div>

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
                              ? 'border-grove-accent/55 bg-grove-accent/10'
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
                      className='w-full resize-y rounded-lg border border-white/12 bg-black/45 p-2.5 font-mono text-[0.74rem] text-slate-200 outline-none focus:border-grove-accent'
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
                <div className='border-b border-white/[0.07] pb-2'>
                  <h2 className='m-0 text-[0.95rem] font-bold text-white'>{t('settings.studio.advanced.title')}</h2>
                  <p className='mt-0.5 text-[0.76rem] leading-[1.4] text-white/50'>
                    {t('settings.studio.advanced.desc')}
                  </p>
                </div>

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

                <div className='mt-2 flex flex-wrap gap-2 border-t border-white/[0.08] pt-3'>
                  <ActionButton variant='danger' onClick={() => setPendingAction({ type: 'reset-ui' })}>
                    {t('settings.resetUiDefaults')}
                  </ActionButton>
                  <ActionButton variant='danger' onClick={() => setPendingAction({ type: 'reset-all' })}>
                    {t('settings.resetAllDefaults')}
                  </ActionButton>
                </div>
              </section>
            )}
          </div>
        </StudioPanel>
      </div>
      {pendingAction && (
        <div
          className='fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm'
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPendingAction(null);
          }}>
          <div
            role={pendingAction.type === 'profile' ? 'dialog' : 'alertdialog'}
            aria-modal='true'
            aria-labelledby='settings-confirm-title'
            aria-describedby='settings-confirm-description'
            className='w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/95 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)]'>
            <h2 id='settings-confirm-title' className='m-0 text-base font-bold text-white'>
              {pendingAction.type === 'profile'
                ? t('settings.profileConflict.title')
                : t(`settings.confirm.${pendingAction.type}.title` as MessageKey)}
            </h2>
            <p id='settings-confirm-description' className='mb-0 mt-2 text-sm leading-relaxed text-white/65'>
              {pendingAction.type === 'profile'
                ? t('settings.profileConflict.desc', {
                    profile: t(`settings.preset.${pendingAction.preset}.name` as MessageKey),
                  })
                : t(`settings.confirm.${pendingAction.type}.desc` as MessageKey)}
            </p>
            <div className='mt-5 flex flex-wrap justify-end gap-2'>
              <ActionButton variant='ghost' onClick={() => setPendingAction(null)}>
                {t('settings.confirm.cancel')}
              </ActionButton>
              {pendingAction.type === 'profile' ? (
                <>
                  <ActionButton variant='accent' onClick={() => confirmPendingAction('merge')}>
                    {t('settings.profileConflict.merge')}
                  </ActionButton>
                  <ActionButton variant='danger' onClick={() => confirmPendingAction('replace')}>
                    {t('settings.profileConflict.replace')}
                  </ActionButton>
                </>
              ) : (
                <ActionButton variant='danger' onClick={() => confirmPendingAction()}>
                  {t('settings.confirm.proceed')}
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

SettingsPage.canvas = () => <HomeTree />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Settings - Node Grove' } };
};
