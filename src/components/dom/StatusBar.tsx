import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ShortcutKbd } from './StatusBar/ShortcutKbd';
import { RecordingHud, VideoExportModal } from './VideoExport';
import { PresentationHud } from './PresentationHud';
import { DiagnosticsIndicator } from './StatusBar/DiagnosticsIndicator';
import { MetricsBadges } from './StatusBar/MetricsBadges';
import { ProjectTools } from './StatusBar/ProjectTools';
import { CaptureControls } from './StatusBar/CaptureControls';
import { CameraZoomControls } from './StatusBar/CameraZoomControls';
import { requestFit, requestZoomStep } from './StatusBar/camera';
import type { ScreenshotOptions } from './StatusBar/CaptureControls';
import { useSettings } from '@/context/SettingsContext';
import { useVideoRecorder, VideoExportEventDetail } from '@/hooks/useVideoRecorder';
import { useTimeouts } from '@/hooks/useTimeouts';
import { unfreezePhysics } from '@/components/canvas/physicsControl';
import { cn } from '@/lib/cn';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import type { PresentationStateDetail, PresentationNavDetail } from '@/components/canvas/PresentationMode';
import type { TimeMachineToggleDetail } from './TimeMachine/types';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import type { GraphMetricsDetail, CameraDistanceDetail } from './StatusBar/types';

export type { GraphMetricsDetail, CameraDistanceDetail, CameraZoomDetail } from './StatusBar/types';

export interface StatusBarProps {
  pathname?: string;
}

export function StatusBar({ pathname: propPathname }: StatusBarProps = {}) {
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }
  const currentPath = propPathname || router?.pathname || '/';

  const isTimeline = currentPath === '/timeline';
  const isSettings = currentPath === '/settings';
  const isProject = !isTimeline && !isSettings;
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();
  const [metrics, setMetrics] = useState<GraphMetricsDetail>({
    nodesCount: 0,
    linksCount: 0,
    isPhysicsFrozen: false,
    fitDistance: 25,
  });

  const [currentDistance, setCurrentDistance] = useState<number>(25);
  const [isFlashing, setIsFlashing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { isRecording, durationSec, startRecording, stopRecording } = useVideoRecorder();
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const isRecordingRef = React.useRef(isRecording);
  isRecordingRef.current = isRecording;

  const [isPresentationActive, setIsPresentationActive] = useState(false);
  const [presentationState, setPresentationState] = useState<PresentationStateDetail | null>(null);
  const isPresentationActiveRef = React.useRef(isPresentationActive);
  isPresentationActiveRef.current = isPresentationActive;

  const [isTimeMachineActive, setIsTimeMachineActive] = useState(false);
  const isTimeMachineActiveRef = React.useRef(isTimeMachineActive);
  isTimeMachineActiveRef.current = isTimeMachineActive;

  const [isTimelineHistoryOpen, setIsTimelineHistoryOpen] = useState(false);
  useGroveEvent<{ open?: boolean }>('grove:timelinehistorystate', (detail) => {
    if (detail && detail.open !== undefined) {
      setIsTimelineHistoryOpen(detail.open);
    }
  });

  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [complexityReport, setComplexityReport] = useState<ComplexityReport | null>(null);
  const [outdatedReport, setOutdatedReport] = useState<OutdatedReport | null>(null);

  const { schedule } = useTimeouts();

  const fetchAuditReport = useCallback(async (fresh = false, signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/audit/report${fresh ? '?fresh=true' : ''}`, { signal });
      if (!res.ok || signal?.aborted) return;
      const data: AuditReport = await res.json();
      if (signal?.aborted) return;
      setAuditReport(data);
      emit('grove:auditreport', data);
    } catch {
      // Network failures and cancellations are silent: the badge stays empty.
    }
  }, []);

  const fetchOutdatedReport = useCallback(async (fresh = false, signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/package/outdated${fresh ? '?fresh=true' : ''}`, { signal });
      if (!res.ok || signal?.aborted) return;
      const data: OutdatedReport = await res.json();
      if (signal?.aborted) return;
      setOutdatedReport(data);
      emit('grove:outdatedreport', data);
    } catch {
      // Network failures and cancellations are silent
    }
  }, []);

  const fetchComplexityReport = useCallback(async (fresh = false, signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/analysis/complexity${fresh ? '?fresh=true' : ''}`, { signal });
      if (!res.ok || signal?.aborted) return;
      const data: ComplexityReport = await res.json();
      if (signal?.aborted) return;
      setComplexityReport(data);
      emit('grove:complexityreport', data);
    } catch {
      // Network failures and cancellations are silent
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchAuditReport(false, controller.signal);
    fetchOutdatedReport(false, controller.signal);
    fetchComplexityReport(false, controller.signal);
    return () => controller.abort();
  }, [fetchAuditReport, fetchOutdatedReport, fetchComplexityReport]);

  const triggerScreenshot = useCallback(
    (options?: ScreenshotOptions) => {
      setIsFlashing(true);
      schedule('flash', () => setIsFlashing(false), 350);

      emit('grove:capturescreenshot', {
        highRes: options?.highRes ?? true,
        copyToClipboard: options?.copyToClipboard ?? false,
      });
    },
    [schedule],
  );

  useGroveEvent<GraphMetricsDetail>('grove:graphmetrics', (detail) => {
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

  useGroveEvent<CameraDistanceDetail>('grove:cameradistance', (detail) => {
    if (detail?.distance) {
      setCurrentDistance(detail.distance);
    }
  });

  useGroveEvent<{ ok: boolean; copied?: boolean; error?: string }>('grove:screenshotcompleted', (detail) => {
    if (detail?.ok) {
      setToastMessage(detail.copied ? t('status.toastCopied') : t('status.toastSaved'));
    } else {
      setToastMessage(t('status.toastSnapshotFailed', { error: detail?.error || t('common.unknownError') }));
    }
    schedule('toast', () => setToastMessage(null), 3000);
  });

  useGroveEvent<VideoExportEventDetail>('grove:videoexportcompleted', (detail) => {
    if (detail?.ok) {
      setToastMessage(t('status.toastVideoExported', { format: detail.format.toUpperCase() }));
    } else {
      setToastMessage(t('status.toastVideoFailed', { error: detail?.error || t('common.unknownError') }));
    }
    schedule('toast', () => setToastMessage(null), 3500);
  });

  useGroveEvent<OutdatedReport>('grove:outdatedreport', (detail) => {
    if (detail) setOutdatedReport(detail);
  });

  useGroveEvent<ComplexityReport>('grove:complexityreport', (detail) => {
    if (detail) setComplexityReport(detail);
  });

  useGroveEvent('grove:openauditmodal', () => {
    if (router) {
      void router.push('/diagnostics?tab=security');
    }
  });

  useGroveEvent('grove:openqualitymodal', () => {
    if (router) {
      void router.push('/diagnostics?tab=quality');
    }
  });

  useGroveEvent<PresentationStateDetail>('grove:presentationstate', (detail) => {
    if (detail) {
      setPresentationState(detail);
      setIsPresentationActive(detail.active);
    }
  });

  useGroveEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', (detail) => {
    if (detail?.active !== undefined) {
      setIsTimeMachineActive(detail.active);
    } else {
      setIsTimeMachineActive((prev) => !prev);
    }
  });

  useGroveEvent('grove:timemachineexit', () => setIsTimeMachineActive(false));

  // Keyboard navigation: F = fit, S = 4K screenshot, V = video recording, P = presentation tour, T = time machine, + / = = zoom in, - / _ = zoom out
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        requestFit();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        triggerScreenshot({ highRes: true });
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        if (isRecordingRef.current) {
          stopRecording();
        } else {
          setIsVideoModalOpen(true);
        }
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        emit('grove:presentationtoggle', { active: !isPresentationActiveRef.current });
      } else if (e.key === 'Escape' && isPresentationActiveRef.current) {
        e.preventDefault();
        emit('grove:presentationtoggle', { active: false });
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        emit('grove:timemachinetoggle', { active: !isTimeMachineActiveRef.current });
      } else if (e.key === 'Escape' && isTimeMachineActiveRef.current) {
        e.preventDefault();
        emit('grove:timemachinetoggle', { active: false });
      } else if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        if (router?.pathname === '/diagnostics') {
          void router.push('/');
        } else if (router) {
          void router.push('/diagnostics?tab=security');
        }
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        if (router?.pathname === '/diagnostics') {
          void router.push('/');
        } else if (router) {
          void router.push('/diagnostics?tab=quality');
        }
      } else if (isTimeline && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        emit('grove:timelinehistorytoggle');
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        emit('grove:minimaptoggle');
      } else if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const next = !settings.showArchitectureMesh;
        updateSetting('showArchitectureMesh', next);
        emit('grove:togglemesh', { enabled: next });
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        requestZoomStep(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        requestZoomStep(-1);
      } else if (e.key === '2') {
        e.preventDefault();
        updateSetting('viewMode', '2d');
      } else if (e.key === '3') {
        e.preventDefault();
        updateSetting('viewMode', '3d');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stopRecording, updateSetting, triggerScreenshot, isTimeline, router, settings.showArchitectureMesh]);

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
    <footer
      data-testid='status-bar'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-0 left-0 right-0 z-[90] flex h-[38px] select-none items-center justify-between gap-3 border-t border-white/[0.08] bg-[var(--grove-bg,rgba(13,14,18,0.88))] px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.35)] [backdrop-filter:blur(var(--grove-glass-blur,14px))] [-webkit-backdrop-filter:blur(var(--grove-glass-blur,14px))]'>
      <div className='flex flex-shrink-0 items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
        <button
          type='button'
          onClick={() => {
            const nextMode = settings.viewMode === '3d' ? '2d' : settings.viewMode === '2d' ? 'isometric' : '3d';
            updateSetting('viewMode', nextMode);
          }}
          title={settings.viewMode === '2d' ? t('status.viewMode3dTitle') : t('status.viewMode2dTitle')}
          aria-label={settings.viewMode === '2d' ? t('status.switch3d') : t('status.switch2d')}
          data-testid='view-mode-button'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent focus-visible:outline-offset-1',
            settings.viewMode !== '3d'
              ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.25)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-grove-accent/40 hover:bg-grove-accent/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <path d='M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z' />
            {settings.viewMode !== '2d' && <polyline points='3.27 6.96 12 12.01 20.73 6.96' />}
            {settings.viewMode !== '2d' && <line x1='12' y1='22.08' x2='12' y2='12' />}
          </svg>
          <span>{settings.viewMode === 'isometric' ? 'ISO' : settings.viewMode.toUpperCase()}</span>
          <ShortcutKbd>{settings.viewMode === '2d' ? '3' : '2'}</ShortcutKbd>
        </button>

        {settings.viewMode === '2d' && (
          <button
            type='button'
            onClick={() => {
              const nextStyle = settings.d3NodeStyle === 'deluxe' ? 'classic' : 'deluxe';
              updateSetting('d3NodeStyle', nextStyle);
            }}
            title={settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleClassicTitle') : t('status.d3StyleDeluxeTitle')}
            aria-label={settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleClassic') : t('status.d3StyleDeluxe')}
            data-testid='d3-style-button'
            className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 text-[11px] font-semibold text-cyan-200 shadow-[0_0_8px_rgba(6,182,212,0.25)] transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent'>
            <span>{settings.d3NodeStyle === 'deluxe' ? t('status.d3StyleDeluxe') : t('status.d3StyleClassic')}</span>
          </button>
        )}

        <MetricsBadges nodesCount={metrics.nodesCount} linksCount={metrics.linksCount} />

        <DiagnosticsIndicator
          errorsCount={errorsCount}
          warningsCount={warningsCount}
          errorTab={errorTab}
          warningTab={warningTab}
          onNavigate={handleDiagnosticsNavigate}
        />
      </div>

      <div className='flex flex-1 items-center justify-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
        {isProject && (
          <ProjectTools
            isPresentationActive={isPresentationActive}
            isPhysicsFrozen={metrics.isPhysicsFrozen}
            onTogglePhysics={unfreezePhysics}
          />
        )}

        {isTimeline && (
          <div className='flex items-center gap-2'>
            <div
              aria-label={t('timeline.commitHistory')}
              className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
              <button
                type='button'
                onClick={() => emit('grove:timelinehistorytoggle')}
                title={isTimelineHistoryOpen ? t('timeline.historyCloseTitle') : t('timeline.historyOpenTitle')}
                aria-label={t('timeline.historyOpenTitle')}
                data-testid='timeline-history-toggle'
                className={cn(
                  'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-1',
                  isTimelineHistoryOpen
                    ? 'border-purple-400/50 bg-purple-500/20 text-purple-200 shadow-[0_0_10px_rgba(192,132,252,0.45)]'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-purple-400/40 hover:bg-purple-500/15 hover:text-white',
                )}>
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'>
                  <circle cx='12' cy='12' r='10' />
                  <polyline points='12 6 12 12 16 14' />
                </svg>
                <span>{t('status.history')}</span>
                <ShortcutKbd>H</ShortcutKbd>
              </button>

              <button
                type='button'
                onClick={() => updateSetting('showTimelineAvatar', !settings.showTimelineAvatar)}
                title={settings.showTimelineAvatar ? t('status.authorAvatarHide') : t('status.authorAvatarShow')}
                aria-label={t('timeline.authorAvatarToggle')}
                data-testid='timeline-avatar-toggle'
                className={cn(
                  'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-1',
                  settings.showTimelineAvatar
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                    : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-slate-200',
                )}>
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'>
                  <path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' />
                  <circle cx='12' cy='7' r='4' />
                </svg>
                <span>{t('status.authorAvatar')}</span>
              </button>
            </div>

            <button
              type='button'
              onClick={() => updateSetting('proportionalSizing', !settings.proportionalSizing)}
              title={
                settings.proportionalSizing
                  ? t('status.proportionalSizingDisable')
                  : t('status.proportionalSizingEnable')
              }
              aria-label={
                settings.proportionalSizing
                  ? t('status.proportionalSizingDisable')
                  : t('status.proportionalSizingEnable')
              }
              data-testid='proportional-sizing-button'
              className={cn(
                'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-1',
                settings.proportionalSizing
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.45)]'
                  : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white',
              )}>
              <svg
                width='13'
                height='13'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'>
                <circle cx='7' cy='12' r='3' />
                <circle cx='16' cy='12' r='5' />
              </svg>
              <span>{t('status.proportionalSizing')}</span>
            </button>

            <CaptureControls
              isRecording={isRecording}
              onScreenshot={triggerScreenshot}
              onToggleRecording={() => {
                if (isRecording) {
                  stopRecording();
                } else {
                  setIsVideoModalOpen(true);
                }
              }}
            />
          </div>
        )}

        {isSettings && (
          <div
            aria-label={t('status.settingsInfoAria')}
            className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
            <span className='px-2 py-0.5 text-xs text-white/60'>{t('status.settingsInfo')}</span>
          </div>
        )}
      </div>

      <div className='flex flex-shrink-0 items-center gap-[0.45rem]'>
        <CameraZoomControls fitDistance={metrics.fitDistance} distance={currentDistance} />
      </div>

      {isFlashing && (
        <div
          data-testid='shutter-flash'
          className='pointer-events-none fixed inset-0 z-[9999] bg-white transition-opacity duration-300 ease-out'
        />
      )}
      {toastMessage && (
        <div
          role='status'
          className='pointer-events-none fixed bottom-14 left-1/2 z-[100] -translate-x-1/2 rounded-lg border border-sky-400/30 bg-slate-900/90 px-3.5 py-1.5 text-center font-mono text-xs text-sky-200 shadow-xl backdrop-blur-md'>
          {toastMessage}
        </div>
      )}

      {isRecording && <RecordingHud durationSec={durationSec} fps={60} onStop={stopRecording} />}

      {isPresentationActive && (
        <PresentationHud
          waypoint={presentationState?.currentWaypoint ?? null}
          index={presentationState?.currentWaypointIndex ?? 0}
          total={presentationState?.totalWaypoints ?? 1}
          isPaused={Boolean(presentationState?.paused)}
          onTogglePause={() => emit<PresentationNavDetail>('grove:presentationnav', { action: 'togglePause' })}
          onNext={() => emit<PresentationNavDetail>('grove:presentationnav', { action: 'next' })}
          onPrev={() => emit<PresentationNavDetail>('grove:presentationnav', { action: 'prev' })}
          onJump={(idx) => emit<PresentationNavDetail>('grove:presentationnav', { action: 'jump', index: idx })}
          onClose={() => emit<PresentationNavDetail>('grove:presentationnav', { action: 'stop' })}
        />
      )}

      <VideoExportModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        onStart={(options) => startRecording(options)}
      />
    </footer>
  );
}

export default StatusBar;
