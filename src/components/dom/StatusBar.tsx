import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { PresentationHud } from './PresentationHud';
import { DiagnosticsIndicator } from './StatusBar/DiagnosticsIndicator';
import { MetricsBadges } from './StatusBar/MetricsBadges';
import { ProjectTools } from './StatusBar/ProjectTools';
import { CameraZoomControls } from './StatusBar/CameraZoomControls';
import { AutoQualityControl } from './StatusBar/AutoQualityControl';
import { PerformanceStatsPanel } from './StatusBar/PerformanceStatsPanel';
import { TimelineTools } from './StatusBar/TimelineTools';
import { useStatusBarShortcuts } from './StatusBar/useStatusBarShortcuts';
import {
  AUTO_QUALITY_STACK_STORAGE_KEY,
  evaluateAutoQuality,
  getFpsState,
  parseRestorationStack,
  useFpsMonitor,
  type RelaxationRecord,
} from './StatusBar/autoQuality';
import { useSettings } from '@/context/SettingsContext';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTimeouts } from '@/hooks/useTimeouts';
import { unfreezePhysics } from '@/components/canvas/physicsControl';
import { cn } from '@/lib/cn';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import type { PresentationStateDetail, PresentationNavDetail } from '@/components/canvas/PresentationMode';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import type { GraphMetricsDetail, CameraDistanceDetail } from './StatusBar/types';

export type { GraphMetricsDetail, CameraDistanceDetail, CameraZoomDetail } from './StatusBar/types';

export interface StatusBarProps {
  pathname?: string;
}

export function StatusBar({ pathname: propPathname }: StatusBarProps = {}) {
  const router = useRouter();
  const currentPath = propPathname || router?.pathname || '/';

  const isTimeline = currentPath === '/timeline';
  const isSettings = currentPath === '/settings';
  const isVideo = currentPath === '/video';
  const isDiagnostics = currentPath === '/diagnostics';
  const isProject = !isTimeline && !isSettings && !isVideo && !isDiagnostics;
  const { t } = useTranslation();
  const { settings, updateSetting, updateMultiple } = useSettings();
  const [metrics, setMetrics] = useState<GraphMetricsDetail>({
    nodesCount: 0,
    linksCount: 0,
    isPhysicsFrozen: false,
    fitDistance: 25,
  });

  const [currentDistance, setCurrentDistance] = useState<number>(25);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPerformancePanelOpen, setIsPerformancePanelOpen] = useState(false);

  // Auto-quality is a 3D-only feature: the 2D D3 tree has its own renderer.
  // Hiding the control from the status bar also turns the optimizer off.
  // Timeline and Video routes always keep the 3D WebGL scene mounted.
  const is2dScene = settings.viewMode === '2d' && !isTimeline && !isVideo;
  const autoQualityActive = settings.autoQuality && settings.showAutoQualityStatusBar && !is2dScene;
  // Keep the FPS readout live even when Auto-quality is off: the counter is also
  // used by dev mode and lets the user decide whether to turn the optimizer on.
  const { fps, history: fpsHistory } = useFpsMonitor(settings.devMode || !is2dScene);
  const fpsState = getFpsState(fps, settings.autoQualityTargetFps, settings.autoQualityDegradationTolerance);

  const [isPresentationActive, setIsPresentationActive] = useState(false);
  const [presentationState, setPresentationState] = useState<PresentationStateDetail | null>(null);
  const isPresentationActiveRef = React.useRef(isPresentationActive);
  isPresentationActiveRef.current = isPresentationActive;

  const [isTimelineHistoryOpen, setIsTimelineHistoryOpen] = useState(false);
  useStarBloomEvent<{ open?: boolean }>('starbloom:timelinehistorystate', (detail) => {
    if (detail && detail.open !== undefined) {
      setIsTimelineHistoryOpen(detail.open);
    }
  });

  const diag = useDiagnostics();
  const [internalAuditReport, setInternalAuditReport] = useState<AuditReport | null>(null);
  const [internalComplexityReport, setInternalComplexityReport] = useState<ComplexityReport | null>(null);
  const [internalOutdatedReport, setInternalOutdatedReport] = useState<OutdatedReport | null>(null);

  useStarBloomEvent<AuditReport>('starbloom:auditreport', (detail) => {
    if (detail) setInternalAuditReport(detail);
  });
  useStarBloomEvent<ComplexityReport>('starbloom:complexityreport', (detail) => {
    if (detail) setInternalComplexityReport(detail);
  });
  useStarBloomEvent<OutdatedReport>('starbloom:outdatedreport', (detail) => {
    if (detail) setInternalOutdatedReport(detail);
  });

  const auditReport = diag.auditReport ?? internalAuditReport;
  const complexityReport = diag.complexityReport ?? internalComplexityReport;
  const outdatedReport = diag.outdatedReport ?? internalOutdatedReport;

  const { schedule } = useTimeouts();

  // Auto-quality: a bidirectional optimizer. It relaxes one feature when the
  // moving average drops below the degradation tolerance and restores the most
  // recently relaxed feature once FPS stays above the restoration tolerance for
  // the whole observation window. The cooldown lets each change settle before
  // the next decision, avoiding a full cascade in one burst.
  const restorationStackRef = React.useRef<RelaxationRecord[]>([]);
  const lastAutoQualityActionRef = React.useRef(0);

  // Restore the relaxation stack persisted by a previous session so quality can
  // still be upgraded after a reload (settings themselves are persisted too).
  useEffect(() => {
    try {
      const stored = localStorage.getItem(AUTO_QUALITY_STACK_STORAGE_KEY);
      if (!stored) return;
      restorationStackRef.current = parseRestorationStack(JSON.parse(stored));
    } catch {
      // Ignore unreadable or malformed persisted stacks.
    }
  }, []);

  useEffect(() => {
    if (!autoQualityActive) return;

    const action = evaluateAutoQuality({
      history: fpsHistory,
      settings,
      stack: restorationStackRef.current,
      now: Date.now(),
      lastActionAt: lastAutoQualityActionRef.current,
    });
    if (!action) return;

    lastAutoQualityActionRef.current = Date.now();
    if (action.kind === 'degrade') {
      restorationStackRef.current = [...restorationStackRef.current, action.record];
    } else {
      restorationStackRef.current = restorationStackRef.current.slice(0, action.index);
    }
    try {
      localStorage.setItem(AUTO_QUALITY_STACK_STORAGE_KEY, JSON.stringify(restorationStackRef.current));
    } catch {
      // Persistence is best-effort; the in-memory stack keeps working.
    }

    updateMultiple(action.changes);
    setToastMessage(
      t(action.kind === 'degrade' ? 'status.autoQualityApplied' : 'status.autoQualityRestored', {
        feature: t(action.step.featureKey),
      }),
    );
    schedule('toast', () => setToastMessage(null), 3000);
  }, [autoQualityActive, fpsHistory, settings, updateMultiple, t, schedule]);

  useStarBloomEvent<GraphMetricsDetail>('starbloom:graphmetrics', (detail) => {
    if (detail) {
      setMetrics((prev) => ({
        ...prev,
        nodesCount: detail.nodesCount ?? prev.nodesCount,
        linksCount: detail.linksCount ?? prev.linksCount,
        isPhysicsFrozen: detail.isPhysicsFrozen ?? prev.isPhysicsFrozen,
        fitDistance: detail.fitDistance && detail.fitDistance > 0 ? detail.fitDistance : prev.fitDistance,
      }));
    }
  });

  useStarBloomEvent<CameraDistanceDetail>('starbloom:cameradistance', (detail) => {
    if (detail?.distance) {
      setCurrentDistance(detail.distance);
    }
  });

  useStarBloomEvent('starbloom:openauditmodal', () => {
    if (router) {
      void router.push('/diagnostics?tab=security');
    }
  });

  useStarBloomEvent('starbloom:openqualitymodal', () => {
    if (router) {
      void router.push('/diagnostics?tab=quality');
    }
  });

  useStarBloomEvent<PresentationStateDetail>('starbloom:presentationstate', (detail) => {
    if (detail) {
      setPresentationState(detail);
      setIsPresentationActive(detail.active);
    }
  });

  useStatusBarShortcuts({
    updateSetting,
    isTimeline,
    viewMode: is2dScene ? '2d' : settings.viewMode === '2d' ? '3d' : settings.viewMode,
    showArchitectureMesh: settings.showArchitectureMesh,
    isPresentationActiveRef,
  });

  const auditErrors = (auditReport?.summary?.critical ?? 0) + (auditReport?.summary?.high ?? 0);
  const auditWarnings = (auditReport?.summary?.moderate ?? 0) + (auditReport?.summary?.low ?? 0);

  const complexityErrors = complexityReport?.summary?.overThresholdCount ?? 0;

  const outdatedErrors = outdatedReport?.summary?.deprecated ?? 0;
  const outdatedWarnings =
    (outdatedReport?.summary?.major ?? 0) +
    (outdatedReport?.summary?.minor ?? 0) +
    (outdatedReport?.summary?.patch ?? 0);

  const errorsCount = auditErrors + complexityErrors + outdatedErrors;
  const warningsCount = auditWarnings + outdatedWarnings;

  const errorTab: 'security' | 'quality' | 'outdated' =
    auditErrors > 0 ? 'security' : complexityErrors > 0 ? 'quality' : outdatedErrors > 0 ? 'outdated' : 'security';
  const warningTab: 'security' | 'quality' | 'outdated' =
    auditWarnings > 0 ? 'security' : outdatedWarnings > 0 ? 'outdated' : 'security';

  const handleDiagnosticsNavigate = (targetTab?: 'security' | 'quality' | 'outdated') => {
    if (router) {
      const url = targetTab ? `/diagnostics?tab=${targetTab}` : '/diagnostics';
      void router.push(url);
    }
  };

  return (
    <>
      <footer
        data-testid='status-bar'
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className='fixed bottom-0 left-0 right-0 z-[90] flex h-[38px] select-none items-center justify-between gap-2 overflow-x-auto border-t border-white/[0.08] bg-[var(--starbloom-bg,rgba(13,14,18,0.88))] px-2 shadow-[0_-4px_20px_rgba(0,0,0,0.35)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [backdrop-filter:blur(var(--starbloom-glass-blur,14px))] [-webkit-backdrop-filter:blur(var(--starbloom-glass-blur,14px))] sm:gap-3 sm:px-4'>
        <div className='flex flex-shrink-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2'>
          <div
            role='group'
            aria-label={t('status.switch3d')}
            data-testid='view-mode-group'
            className='inline-flex h-[26px] items-center rounded-md border border-white/[0.08] bg-white/[0.03] p-0.5'>
            {(
              [
                { value: '3d', label: '3D', title: `${t('status.viewMode3dTitle')} (3)` },
                { value: '2d', label: '2D', title: `${t('status.viewMode2dTitle')} (2)` },
                { value: 'isometric', label: 'ISO', title: 'ISO' },
              ] as const
            ).map((opt) => {
              const active = settings.viewMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type='button'
                  aria-pressed={active}
                  title={opt.title}
                  data-testid={`view-mode-${opt.value}`}
                  onClick={() => updateSetting('viewMode', opt.value)}
                  className={cn(
                    'inline-flex h-[20px] cursor-pointer items-center justify-center rounded px-1.5 text-[10.5px] font-semibold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-1',
                    active
                      ? opt.value === '3d'
                        ? 'bg-sky-500/20 text-sky-200 shadow-sm'
                        : 'bg-amber-500/20 text-amber-200 shadow-sm'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-white',
                  )}>
                  {opt.label}
                </button>
              );
            })}
          </div>

          {is2dScene && (
            <>
              <button
                type='button'
                onClick={() => {
                  const nextStyle = settings.d3NodeStyle === 'deluxe' ? 'classic' : 'deluxe';
                  updateSetting('d3NodeStyle', nextStyle);
                }}
                title={
                  settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleClassicTitle') : t('status.d3StyleDeluxeTitle')
                }
                aria-label={settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleClassic') : t('status.d3StyleDeluxe')}
                data-testid='d3-style-button'
                className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 text-[11px] font-semibold text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.25)] transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent'>
                <span>
                  {settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleDeluxe') : t('status.d3StyleClassic')}
                </span>
              </button>

              <button
                type='button'
                onClick={() => {
                  const nextLayout = settings.d3Layout === 'radial' ? 'force' : 'radial';
                  updateSetting('d3Layout', nextLayout);
                }}
                title={
                  settings.d3Layout === 'radial' ? t('status.d3LayoutForceTitle') : t('status.d3LayoutRadialTitle')
                }
                aria-label={settings.d3Layout === 'radial' ? t('status.d3LayoutForce') : t('status.d3LayoutRadial')}
                data-testid='d3-layout-button'
                className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 text-[11px] font-semibold text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.25)] transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent'>
                <span>{settings.d3Layout === 'radial' ? t('status.d3LayoutRadial') : t('status.d3LayoutForce')}</span>
              </button>
            </>
          )}

          <div className='h-4 w-px shrink-0 bg-white/[0.08]' aria-hidden='true' />

          <MetricsBadges nodesCount={metrics.nodesCount} />

          {settings.devMode && (
            <button
              type='button'
              onClick={() => setIsPerformancePanelOpen((open) => !open)}
              aria-label={t('status.performanceMonitor')}
              aria-expanded={isPerformancePanelOpen}
              aria-controls={isPerformancePanelOpen ? 'performance-stats-panel' : undefined}
              title={t('status.performanceMonitor')}
              data-testid='dev-fps-button'
              className={cn(
                'inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 font-mono text-[10px] font-bold tabular-nums transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 focus-visible:outline-offset-1',
                isPerformancePanelOpen
                  ? 'border-emerald-300/50 bg-emerald-400/15 text-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.18)]'
                  : 'border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-200/80 hover:border-emerald-300/40 hover:bg-emerald-300/10 hover:text-emerald-100',
              )}>
              <span className='h-1.5 w-1.5 rounded-full bg-current opacity-80' aria-hidden='true' />
              <span>{fps} FPS</span>
            </button>
          )}

          <DiagnosticsIndicator
            errorsCount={errorsCount}
            warningsCount={warningsCount}
            errorTab={errorTab}
            warningTab={warningTab}
            onNavigate={handleDiagnosticsNavigate}
          />

          {!is2dScene && settings.showAutoQualityStatusBar && (
            <AutoQualityControl
              enabled={settings.autoQuality}
              targetFps={settings.autoQualityTargetFps}
              fps={fps}
              state={fpsState}
              onToggle={() => updateSetting('autoQuality', !settings.autoQuality)}
              onTargetChange={(target) => updateSetting('autoQualityTargetFps', target)}
            />
          )}

          {isProject && (
            <button
              type='button'
              onClick={unfreezePhysics}
              title={metrics.isPhysicsFrozen ? t('status.physicsFrozenTitle') : t('status.physicsActiveTitle')}
              data-testid='physics-status-button'
              className='inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300 transition-all hover:border-emerald-400/30 hover:bg-emerald-500/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-1'>
              <span
                className={cn(
                  'h-1.5 w-1.5 flex-shrink-0 rounded-full transition-all duration-300',
                  !metrics.isPhysicsFrozen
                    ? 'animate-pulse bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
                    : 'bg-slate-500 opacity-60',
                )}
              />
              <span className='hidden xl:inline'>
                {metrics.isPhysicsFrozen ? t('status.physicsSettled') : t('status.physicsActive')}
              </span>
            </button>
          )}
        </div>

        <div className='h-4 w-px shrink-0 bg-white/[0.08]' aria-hidden='true' />

        <div
          data-testid='status-bar-center'
          className='flex min-w-0 flex-1 items-center justify-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
          {isProject && <ProjectTools isPresentationActive={isPresentationActive} />}

          {isTimeline && (
            <TimelineTools
              isTimelineHistoryOpen={isTimelineHistoryOpen}
              showTimelineAvatar={settings.showTimelineAvatar}
              proportionalSizing={settings.proportionalSizing}
              timelineMode={settings.timelineMode}
              onToggleAvatar={() => updateSetting('showTimelineAvatar', !settings.showTimelineAvatar)}
              onToggleProportionalSizing={() => updateSetting('proportionalSizing', !settings.proportionalSizing)}
              onToggleTimelineMode={() =>
                updateSetting('timelineMode', settings.timelineMode === 'time' ? 'commits' : 'time')
              }
            />
          )}
        </div>

        <div className='h-4 w-px shrink-0 bg-white/[0.08]' aria-hidden='true' />

        {/* Right cluster: camera controls. It is the group that must stay
            reachable on a phone, so it comes first in reading order here and the
            decorative metrics in the middle are the ones that scroll. */}
        <div className='flex flex-shrink-0 items-center gap-1.5'>
          <CameraZoomControls fitDistance={metrics.fitDistance} distance={currentDistance} />
          <button
            type='button'
            onClick={() => emit('starbloom:openshortcuts')}
            title={`${t('shortcuts.title')} (?)`}
            aria-label={t('shortcuts.title')}
            data-testid='shortcuts-help-button'
            className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] font-mono text-[11px] font-bold text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-1'>
            ?
          </button>
        </div>

        {toastMessage && (
          <div
            role='status'
            className='pointer-events-none fixed bottom-14 left-1/2 z-[100] -translate-x-1/2 rounded-lg border border-sky-400/30 bg-slate-900/90 px-3.5 py-1.5 text-center font-mono text-xs text-sky-200 shadow-xl backdrop-blur-md'>
            {toastMessage}
          </div>
        )}

        {isPresentationActive && (
          <PresentationHud
            waypoint={presentationState?.currentWaypoint ?? null}
            index={presentationState?.currentWaypointIndex ?? 0}
            total={presentationState?.totalWaypoints ?? 1}
            isPaused={Boolean(presentationState?.paused)}
            onTogglePause={() => emit<PresentationNavDetail>('starbloom:presentationnav', { action: 'togglePause' })}
            onNext={() => emit<PresentationNavDetail>('starbloom:presentationnav', { action: 'next' })}
            onPrev={() => emit<PresentationNavDetail>('starbloom:presentationnav', { action: 'prev' })}
            onJump={(idx) => emit<PresentationNavDetail>('starbloom:presentationnav', { action: 'jump', index: idx })}
            onClose={() => emit<PresentationNavDetail>('starbloom:presentationnav', { action: 'stop' })}
          />
        )}
      </footer>
      {settings.devMode && isPerformancePanelOpen && (
        <PerformanceStatsPanel onClose={() => setIsPerformancePanelOpen(false)} />
      )}
    </>
  );
}

export default StatusBar;
