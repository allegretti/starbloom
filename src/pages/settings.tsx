import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import HomeTree from '@/components/canvas/HomeTree';
import HomeD3Tree from '@/components/d3/HomeD3Tree';
import {
  useSettings,
  DEFAULT_SETTINGS,
  StarBloomSettings,
  PresetKey,
  detectActivePreset,
  countModifiedFromDefault,
} from '@/context/SettingsContext';
import { pulsePhysics, unfreezePhysics } from '@/components/canvas/physicsControl';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { SettingsIcon } from '@/components/dom/NavIcons';
import { getPreviousPath } from '@/lib/navigationHistory';
import { cn } from '@/lib/cn';
import { StudioPanel } from '@/components/dom/StudioPanel';
import type { MessageKey } from '@/i18n';
import type { TechConfig } from '@/config/techIcons';
import type { GraphMetricsDetail } from '@/components/dom/StatusBar';
import {
  ActionButton,
  SettingsDomainIcon,
  type PendingAction,
  type StudioTabKey,
} from '@/components/dom/Settings/SettingsShared';
import { GeneralTabSection } from '@/components/dom/Settings/GeneralTabSection';
import { VisualTabsSection } from '@/components/dom/Settings/VisualTabsSection';
import { AtomsTabSection } from '@/components/dom/Settings/AtomsTabSection';
import { PhysicsTabSection } from '@/components/dom/Settings/PhysicsTabSection';
import { WorkspaceTabsSection } from '@/components/dom/Settings/WorkspaceTabsSection';

const PRESET_KEYS: PresetKey[] = ['default', 'performance', 'ultra', 'minimal', 'gource', 'lightStudio'];

interface PageProps {
  title: string;
}

export default function SettingsPage() {
  const { t, resetLocale } = useTranslation();
  const router = useRouter();
  const { settings, updateSetting, updateMultiple, applyPreset, resetDefaults, exportJson, importJson } = useSettings();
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
      emit('starbloom:previewdiff', { active: false });
      emit('starbloom:selectnode', { nodeId: null });
    };
  }, []);

  // Listen to graph scan data so Node Zoom & Flight Test pick rich real nodes from the user's project
  useStarBloomEvent<Record<string, TechConfig>>('starbloom:scandata', (detail) => {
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

  useStarBloomEvent<GraphMetricsDetail>('starbloom:graphmetrics', (detail) => {
    if (detail && detail.isPhysicsFrozen !== undefined) {
      setIsPhysicsFrozen(detail.isPhysicsFrozen);
    }
  });

  useStarBloomEvent<{ active?: boolean }>('starbloom:previewdiffstate', (detail) => {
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
      emit('starbloom:selectnode', { nodeId: targetNode });
    } else if (activeTab !== 'atoms' && prevTab === 'atoms' && isNodeZoomActive) {
      setIsNodeZoomActive(false);
      emit('starbloom:selectnode', { nodeId: null });
    }
  }, [activeTab, exemplarIndex, exemplarNodeIds, isNodeZoomActive]);

  const handleToggleNodeZoom = () => {
    if (isNodeZoomActive) {
      setIsNodeZoomActive(false);
      emit('starbloom:selectnode', { nodeId: null });
    } else {
      const targetNode = exemplarNodeIds[exemplarIndex % exemplarNodeIds.length] ?? 'package.json';
      setIsNodeZoomActive(true);
      emit('starbloom:selectnode', { nodeId: targetNode });
    }
  };

  const handleCycleExemplarNode = () => {
    const nextIdx = (exemplarIndex + 1) % exemplarNodeIds.length;
    setExemplarIndex(nextIdx);
    const targetNode = exemplarNodeIds[nextIdx] ?? 'package.json';
    setIsNodeZoomActive(true);
    emit('starbloom:selectnode', { nodeId: targetNode });
  };

  const handleTestFlight = () => {
    const idx = flightToggleIndexRef.current % exemplarNodeIds.length;
    flightToggleIndexRef.current += 1;
    const targetNode = exemplarNodeIds[idx] ?? 'package.json';
    emit('starbloom:selectnode', { nodeId: targetNode });
  };

  const handleSimulateDiff = () => {
    if (isSimulatingDiff) {
      emit('starbloom:previewdiff', { active: false });
      return;
    }
    emit('starbloom:previewdiff', {
      active: true,
      staggerMs: settings.diffStaggerMs,
      transitionSec: settings.diffTransitionDuration,
    });
  };

  const handlePhysicsChange = <K extends keyof StarBloomSettings>(
    key: K,
    value: StarBloomSettings[K],
    pulse = 0.45,
  ) => {
    updateSetting(key, value);
    if (pulse > 0) {
      pulsePhysics(pulse);
    } else {
      unfreezePhysics();
    }
  };

  const resetSingle = <K extends keyof StarBloomSettings>(key: K, isPhysics = false) => {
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
    a.download = 'starbloom-settings.json';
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

  const SIDEBAR_GROUPS: StudioTabKey[][] = [
    ['general', 'appearance', 'cosmos', 'camera'],
    ['atoms', 'physics'],
    ['project', 'diagnostics', 'diff'],
    ['profiles', 'advanced'],
  ];

  const TAB_MAP: Record<StudioTabKey, MessageKey> = {
    general: 'settings.studio.tab.general',
    appearance: 'settings.studio.tab.appearance',
    cosmos: 'settings.studio.tab.cosmos',
    camera: 'settings.studio.tab.camera',
    atoms: 'settings.studio.tab.atoms',
    physics: 'settings.studio.tab.physics',
    project: 'settings.studio.tab.project',
    diagnostics: 'settings.studio.tab.diagnostics',
    diff: 'settings.studio.tab.diff',
    profiles: 'settings.studio.tab.profiles',
    advanced: 'settings.studio.tab.advanced',
  };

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
      for (const key of ['starbloom:settings:panel-width', 'starbloom:diagnostics:panel-width']) {
        localStorage.removeItem(key);
      }
      resetLocale();
      resetDefaults(false);
      emit('starbloom:panelwidthreset');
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

  const hasAnySearchMatch =
    !isSearching ||
    matchesSearch(
      t('settings.timeFormat'),
      t('settings.autoQualityStatusBar'),
      t('settings.autoQualityDegradationTolerance'),
      t('settings.autoQualityRestorationTolerance'),
      t('settings.autoQualityObservationSeconds'),
      t('settings.screenshotResolution'),
      t('settings.screenshotAction'),
      t('settings.themePreset'),
      t('settings.accentColor'),
      t('settings.harmonicPalette'),
      t('settings.glassBlur'),
      t('settings.starSize'),
      t('settings.starDensity'),
      t('settings.starSpeed'),
      t('settings.viewMode'),
      t('settings.d3NodeStyle'),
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
      t('settings.connectionLineIntensity'),
      t('settings.connectionLineColor'),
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
      t('settings.boxContained'),
      t('settings.boxSize'),
      t('settings.autoFitToScreen'),
      t('settings.autoFitMaxZoom'),
      t('settings.occlusionCulling'),
      t('settings.occlusionCullingDistance'),
      t('settings.diffHalos'),
      t('settings.sparkles'),
      t('settings.diffTransition'),
      t('settings.diffStagger'),
      t('settings.timelineCameraFollow'),
      t('settings.loadRemoteAvatars'),
      t('settings.timelineBeamDuration'),
      t('settings.showAuditHalos'),
      t('settings.showOutdatedHalos'),
      t('settings.showComplexityHalos'),
      t('settings.treatHighComplexityAsError'),
      t('settings.exportConfig'),
      t('settings.importConfig'),
      t('settings.studio.advanced.devMode'),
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
      'avatar',
      'offline',
      'developer',
    );

  return (
    <>
      {settings.viewMode === '2d' && <HomeD3Tree />}
      <div className='pointer-events-none fixed inset-x-0 bottom-[44px] top-[60px] z-30 flex justify-end px-3 max-md:bottom-[40px] max-md:top-[56px] max-md:px-1.5'>
        {/* Right Frosted Glass StarBloom Studio Drawer */}
        <StudioPanel
          storageKey='starbloom:settings:panel-width'
          color='purple'
          defaultWidthRatio={0.5}
          dataSettingsPanel
          className='border border-[var(--starbloom-border,rgba(255,255,255,0.1))] bg-[var(--starbloom-bg-panel,rgba(14,17,26,0.84))] text-[var(--starbloom-text,#f8fafc)] shadow-[-12px_0_44px_rgba(0,0,0,0.6)] [backdrop-filter:blur(var(--starbloom-glass-blur,14px))] [-webkit-backdrop-filter:blur(var(--starbloom-glass-blur,14px))]'>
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

          {/* 2. Quick Profiles Bar */}
          <div className='flex flex-shrink-0 items-center border-b border-white/[0.07] bg-black/20 px-4 py-2'>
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
                      'flex-shrink-0 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent',
                      isCurrent
                        ? 'border-starbloom-accent/60 bg-starbloom-accent/20 text-starbloom-accent shadow-[0_0_10px_rgb(var(--starbloom-accent-rgb)/0.18)]'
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

          {/* 3. Two-Column Split Workspace (macOS System Settings pattern) */}
          <div className='flex min-h-0 flex-1 overflow-hidden'>
            {/* Left Navigation Sidebar */}
            <nav
              aria-label={t('settings.title')}
              className='flex w-[196px] flex-shrink-0 flex-col border-r border-white/[0.07] bg-black/25 max-sm:w-[148px]'>
              {/* Sidebar Inset Search Input */}
              <div className='border-b border-white/[0.06] p-2.5'>
                <div className='relative flex items-center'>
                  <svg
                    width='12'
                    height='12'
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
                    className='w-full rounded-lg border border-white/10 bg-white/[0.05] py-1.5 pl-7 pr-6 text-[0.74rem] text-white placeholder:text-white/35 outline-none transition-colors focus:border-starbloom-accent/55 focus:bg-white/[0.08]'
                  />
                  {isSearching && (
                    <button
                      type='button'
                      onClick={() => setSearchQuery('')}
                      aria-label={t('settings.studio.searchClear')}
                      className='absolute right-1.5 cursor-pointer rounded px-1 text-[11px] text-white/50 hover:text-white'>
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Grouped Vertical Sidebar Navigation */}
              <div
                role='tablist'
                aria-orientation='vertical'
                aria-label={t('settings.title')}
                className='starbloom-scroll flex flex-1 flex-col gap-0.5 overflow-y-auto p-2'>
                {SIDEBAR_GROUPS.map((group, groupIdx) => (
                  <React.Fragment key={group.join('-')}>
                    {groupIdx > 0 && <div aria-hidden='true' className='my-1.5 border-t border-white/[0.06]' />}
                    {group.map((tabKey) => {
                      const selected = !isSearching && activeTab === tabKey;
                      const label = t(TAB_MAP[tabKey]);
                      return (
                        <button
                          key={tabKey}
                          type='button'
                          role='tab'
                          aria-selected={selected}
                          aria-label={label}
                          title={label}
                          onClick={() => {
                            if (isSearching) setSearchQuery('');
                            setActiveTab(tabKey);
                          }}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent',
                            selected
                              ? 'bg-starbloom-accent/22 text-white shadow-[inset_0_0_0_1px_rgb(var(--starbloom-accent-rgb)/0.45)]'
                              : 'text-white/65 hover:bg-white/[0.05] hover:text-white',
                          )}>
                          <SettingsDomainIcon domain={tabKey} size='sm' />
                          <span className='truncate text-[12.5px] font-medium leading-tight'>{label}</span>
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>
            </nav>

            {/* Right Scrollable Domain Content Pane */}
            <div role='tabpanel' className='starbloom-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
              {!hasAnySearchMatch && (
                <div className='flex flex-col items-center justify-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] py-10 text-center text-xs text-white/50'>
                  <span>{t('settings.studio.noResults')}</span>
                </div>
              )}

              <GeneralTabSection
                settings={settings}
                updateSetting={updateSetting}
                resetSingle={resetSingle}
                matchesSearch={matchesSearch}
                showSection={showSection}
                isSearching={isSearching}
              />

              <VisualTabsSection
                settings={settings}
                updateSetting={updateSetting}
                updateMultiple={updateMultiple}
                resetSingle={resetSingle}
                matchesSearch={matchesSearch}
                showSection={showSection}
                isSearching={isSearching}
                handleTestFlight={handleTestFlight}
              />

              <AtomsTabSection
                settings={settings}
                updateSetting={updateSetting}
                resetSingle={resetSingle}
                matchesSearch={matchesSearch}
                showSection={showSection}
                isSearching={isSearching}
                isNodeZoomActive={isNodeZoomActive}
                handleToggleNodeZoom={handleToggleNodeZoom}
                exemplarNodeIds={exemplarNodeIds}
                handleCycleExemplarNode={handleCycleExemplarNode}
              />

              <PhysicsTabSection
                settings={settings}
                updateSetting={updateSetting}
                resetSingle={resetSingle}
                matchesSearch={matchesSearch}
                showSection={showSection}
                isSearching={isSearching}
                isPhysicsFrozen={isPhysicsFrozen}
                handlePhysicsChange={handlePhysicsChange}
              />

              <WorkspaceTabsSection
                settings={settings}
                updateSetting={updateSetting}
                resetSingle={resetSingle}
                matchesSearch={matchesSearch}
                showSection={showSection}
                isSearching={isSearching}
                isSimulatingDiff={isSimulatingDiff}
                handleSimulateDiff={handleSimulateDiff}
                activePreset={activePreset}
                requestPreset={requestPreset}
                copied={copied}
                handleCopyJson={handleCopyJson}
                handleDownloadJson={handleDownloadJson}
                fileInputRef={fileInputRef}
                handleUploadFile={handleUploadFile}
                jsonInput={jsonInput}
                setJsonInput={setJsonInput}
                handleImportJson={handleImportJson}
                importStatus={importStatus}
                setPendingAction={setPendingAction}
              />
            </div>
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
  return { props: { title: 'Settings - StarBloom' } };
};
