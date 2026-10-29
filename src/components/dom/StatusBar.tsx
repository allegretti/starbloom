import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  StatusBarWrapper,
  StatusLeft,
  StatusCenter,
  StatusRight,
  StatusPillGroup,
  ShortcutKbd,
  ViewModeButton,
  ShutterFlash,
  ToastNotification,
} from './StatusBar.style';
import { RecordingHud, VideoExportModal } from './VideoExport';
import { PresentationHud } from './PresentationHud';
import { AuditModal } from './AuditModal';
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
import type { AuditReport } from '@/lib/auditTypes';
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
  let currentPath = propPathname;
  if (!currentPath) {
    try {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const router = useRouter();
      currentPath = router?.pathname || '/';
    } catch {
      currentPath = '/';
    }
  }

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

  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);

  const { schedule } = useTimeouts();

  const fetchAuditReport = useCallback(async (fresh = false, signal?: AbortSignal) => {
    try {
      setIsAuditing(true);
      const res = await fetch(`/api/audit/report${fresh ? '?fresh=true' : ''}`, { signal });
      if (!res.ok || signal?.aborted) return;
      const data: AuditReport = await res.json();
      if (signal?.aborted) return;
      setAuditReport(data);
      emit('grove:auditreport', data);
    } catch {
      // Network failures and cancellations are silent: the badge stays empty.
    } finally {
      if (!signal?.aborted) setIsAuditing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchAuditReport(false, controller.signal);
    return () => controller.abort();
  }, [fetchAuditReport]);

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

  useGroveEvent('grove:openauditmodal', () => setIsAuditModalOpen(true));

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
        setIsAuditModalOpen((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        emit('grove:minimaptoggle');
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
  }, [stopRecording, updateSetting, triggerScreenshot]);

  return (
    <StatusBarWrapper
      data-testid='status-bar'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <StatusLeft>
        <ViewModeButton
          type='button'
          $mode={settings.viewMode}
          onClick={() => {
            const nextMode = settings.viewMode === '2d' ? '3d' : '2d';
            updateSetting('viewMode', nextMode);
          }}
          title={settings.viewMode === '2d' ? t('status.viewMode3dTitle') : t('status.viewMode2dTitle')}
          aria-label={settings.viewMode === '2d' ? t('status.switch3d') : t('status.switch2d')}
          data-testid='view-mode-button'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <path d='M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z' />
            {settings.viewMode !== '2d' && <polyline points='3.27 6.96 12 12.01 20.73 6.96' />}
            {settings.viewMode !== '2d' && <line x1='12' y1='22.08' x2='12' y2='12' />}
          </svg>
          <span>{settings.viewMode.toUpperCase()}</span>
          <ShortcutKbd>{settings.viewMode === '2d' ? '3' : '2'}</ShortcutKbd>
        </ViewModeButton>

        <MetricsBadges nodesCount={metrics.nodesCount} linksCount={metrics.linksCount} />
      </StatusLeft>

      <StatusCenter>
        {isProject && (
          <ProjectTools
            isTimeMachineActive={isTimeMachineActive}
            isPresentationActive={isPresentationActive}
            isPhysicsFrozen={metrics.isPhysicsFrozen}
            auditReport={auditReport}
            isAuditing={isAuditing}
            onOpenAudit={() => setIsAuditModalOpen(true)}
            onTogglePhysics={unfreezePhysics}
          />
        )}

        {isTimeline && (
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
        )}

        {isSettings && (
          <StatusPillGroup aria-label={t('status.settingsInfoAria')}>
            <span style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.6)', padding: '2px 8px' }}>
              {t('status.settingsInfo')}
            </span>
          </StatusPillGroup>
        )}
      </StatusCenter>

      <StatusRight>
        <CameraZoomControls fitDistance={metrics.fitDistance} distance={currentDistance} />
      </StatusRight>

      {isFlashing && <ShutterFlash data-testid='shutter-flash' />}
      {toastMessage && <ToastNotification role='status'>{toastMessage}</ToastNotification>}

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

      <AuditModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        auditReport={auditReport}
        onRescan={() => fetchAuditReport(true)}
        loading={isAuditing}
      />
    </StatusBarWrapper>
  );
}

export default StatusBar;
