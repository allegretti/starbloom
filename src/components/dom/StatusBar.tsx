import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  StatusBarWrapper,
  StatusLeft,
  StatusCenter,
  StatusRight,
  StatusPillGroup,
  ShortcutKbd,
  MetricBadge,
  StatusDivider,
  PhysicsButton,
  PhysicsPip,
  ZoomGroup,
  ZoomButton,
  ZoomScrubber,
  PresetSelect,
  FitButton,
  ViewModeButton,
  PresentationButton,
  MeshButton,
  RadarButton,
  TimeMachineButton,
  ScreenshotGroup,
  ScreenshotButton,
  ScreenshotSelect,
  RecordButton,
  ShutterFlash,
  ToastNotification,
  AuditBadgeButton,
} from './StatusBar.style';
import { RecordingHud, VideoExportModal } from './VideoExport';
import { PresentationHud } from './PresentationHud';
import { AuditModal } from './AuditModal';
import { useSettings } from '@/context/SettingsContext';
import { useVideoRecorder, VideoExportEventDetail } from '@/hooks/useVideoRecorder';
import { unfreezePhysics } from '@/components/canvas/physicsControl';
import type { AuditReport } from '@/lib/auditTypes';
import type { PresentationStateDetail, PresentationNavDetail } from '@/components/canvas/PresentationMode';
import type { TimeMachineToggleDetail } from './TimeMachine/types';
import { useTranslation } from '@/i18n/I18nContext';

export interface GraphMetricsDetail {
  nodesCount: number;
  linksCount: number;
  isPhysicsFrozen: boolean;
  fitDistance: number;
}

export interface CameraDistanceDetail {
  distance: number;
}

export interface CameraZoomDetail {
  type: 'fit' | 'preset' | 'scrub' | 'step';
  value?: number;
}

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

  const fetchAuditReport = async (fresh = false) => {
    try {
      setIsAuditing(true);
      const res = await fetch(`/api/audit/report${fresh ? '?fresh=true' : ''}`);
      if (res.ok) {
        const data: AuditReport = await res.json();
        setAuditReport(data);
        window.dispatchEvent(new CustomEvent('grove:auditreport', { detail: data }));
      }
    } catch {
      // Ignore network errors silently
    } finally {
      setIsAuditing(false);
    }
  };

  useEffect(() => {
    fetchAuditReport(false);
  }, []);

  const triggerScreenshot = (options?: { highRes?: boolean; copyToClipboard?: boolean }) => {
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 350);

    window.dispatchEvent(
      new CustomEvent('grove:capturescreenshot', {
        detail: {
          highRes: options?.highRes ?? true,
          copyToClipboard: options?.copyToClipboard ?? false,
        },
      }),
    );
  };

  useEffect(() => {
    const handleMetrics = (event: Event) => {
      const detail = (event as CustomEvent<GraphMetricsDetail>).detail;
      if (detail) {
        setMetrics((prev) => ({
          ...prev,
          nodesCount: detail.nodesCount ?? prev.nodesCount,
          linksCount: detail.linksCount ?? prev.linksCount,
          isPhysicsFrozen: detail.isPhysicsFrozen ?? prev.isPhysicsFrozen,
          fitDistance: detail.fitDistance && detail.fitDistance > 0 ? detail.fitDistance : prev.fitDistance,
        }));
      }
    };

    const handleDistance = (event: Event) => {
      const detail = (event as CustomEvent<CameraDistanceDetail>).detail;
      if (detail?.distance) {
        setCurrentDistance(detail.distance);
      }
    };

    const handleScreenshotCompleted = (event: Event) => {
      const detail = (event as CustomEvent<{ ok: boolean; copied?: boolean; error?: string }>).detail;
      if (detail?.ok) {
        setToastMessage(detail.copied ? t('status.toastCopied') : t('status.toastSaved'));
      } else {
        setToastMessage(t('status.toastSnapshotFailed', { error: detail?.error || t('common.unknownError') }));
      }
      setTimeout(() => setToastMessage(null), 3000);
    };

    const handleVideoExportCompleted = (event: Event) => {
      const detail = (event as CustomEvent<VideoExportEventDetail>).detail;
      if (detail?.ok) {
        setToastMessage(t('status.toastVideoExported', { format: detail.format.toUpperCase() }));
      } else {
        setToastMessage(t('status.toastVideoFailed', { error: detail?.error || t('common.unknownError') }));
      }
      setTimeout(() => setToastMessage(null), 3500);
    };

    const handleOpenAuditModal = () => setIsAuditModalOpen(true);

    const handlePresentationState = (event: Event) => {
      const detail = (event as CustomEvent<PresentationStateDetail>).detail;
      if (detail) {
        setPresentationState(detail);
        setIsPresentationActive(detail.active);
      }
    };

    const handleTimeMachineToggle = (event: Event) => {
      const detail = (event as CustomEvent<TimeMachineToggleDetail>).detail;
      if (detail?.active !== undefined) {
        setIsTimeMachineActive(detail.active);
      } else {
        setIsTimeMachineActive((prev) => !prev);
      }
    };

    const handleTimeMachineExit = () => {
      setIsTimeMachineActive(false);
    };

    window.addEventListener('grove:graphmetrics', handleMetrics);
    window.addEventListener('grove:cameradistance', handleDistance);
    window.addEventListener('grove:screenshotcompleted', handleScreenshotCompleted);
    window.addEventListener('grove:videoexportcompleted', handleVideoExportCompleted);
    window.addEventListener('grove:openauditmodal', handleOpenAuditModal);
    window.addEventListener('grove:presentationstate', handlePresentationState);
    window.addEventListener('grove:timemachinetoggle', handleTimeMachineToggle);
    window.addEventListener('grove:timemachineexit', handleTimeMachineExit);
    return () => {
      window.removeEventListener('grove:graphmetrics', handleMetrics);
      window.removeEventListener('grove:cameradistance', handleDistance);
      window.removeEventListener('grove:screenshotcompleted', handleScreenshotCompleted);
      window.removeEventListener('grove:videoexportcompleted', handleVideoExportCompleted);
      window.removeEventListener('grove:openauditmodal', handleOpenAuditModal);
      window.removeEventListener('grove:presentationstate', handlePresentationState);
      window.removeEventListener('grove:timemachinetoggle', handleTimeMachineToggle);
      window.removeEventListener('grove:timemachineexit', handleTimeMachineExit);
    };
  }, [t]);

  // Keyboard navigation: F = fit, S = 4K screenshot, V = video recording, P = presentation tour, T = time machine, + / = = zoom in, - / _ = zoom out
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleFit();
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
        window.dispatchEvent(
          new CustomEvent('grove:presentationtoggle', {
            detail: { active: !isPresentationActiveRef.current },
          }),
        );
      } else if (e.key === 'Escape' && isPresentationActiveRef.current) {
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent('grove:presentationtoggle', {
            detail: { active: false },
          }),
        );
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent('grove:timemachinetoggle', {
            detail: { active: !isTimeMachineActiveRef.current },
          }),
        );
      } else if (e.key === 'Escape' && isTimeMachineActiveRef.current) {
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent('grove:timemachinetoggle', {
            detail: { active: false },
          }),
        );
      } else if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        setIsAuditModalOpen((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('grove:minimaptoggle'));
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomStep(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomStep(-1);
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
  }, [stopRecording, updateSetting]);

  const fitDist = metrics.fitDistance > 0 ? metrics.fitDistance : 25;
  const rawPercent = Math.round((fitDist / (currentDistance > 0 ? currentDistance : 25)) * 100);
  const zoomPercent = Math.max(12, Math.min(1000, rawPercent));

  const handleZoomStep = (direction: number) => {
    window.dispatchEvent(
      new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
        detail: { type: 'step', value: direction },
      }),
    );
  };

  const handleFit = () => {
    window.dispatchEvent(new CustomEvent('grove:fitcamera'));
    window.dispatchEvent(
      new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
        detail: { type: 'fit' },
      }),
    );
  };

  const handlePresetSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'fit') {
      handleFit();
    } else {
      const targetPercent = Number(val);
      if (!isNaN(targetPercent) && targetPercent > 0) {
        window.dispatchEvent(
          new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
            detail: { type: 'preset', value: targetPercent },
          }),
        );
      }
    }
  };

  const handleScrubberMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    let lastX = e.clientX;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - lastX;
      lastX = moveEvent.clientX;
      if (dx !== 0) {
        window.dispatchEvent(
          new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
            detail: { type: 'scrub', value: dx },
          }),
        );
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleTogglePhysics = () => {
    unfreezePhysics();
  };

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

        <MetricBadge title={t('status.nodesTitle')}>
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
            <circle cx='12' cy='12' r='3' />
            <circle cx='19' cy='5' r='2' />
            <circle cx='5' cy='19' r='2' />
            <path d='M10.4 10.4 6.4 17.6' />
            <path d='M13.6 13.6 17.6 6.4' />
          </svg>
          <strong>{metrics.nodesCount}</strong> {t('status.nodes')}
        </MetricBadge>

        <MetricBadge title={t('status.linksTitle')}>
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
            <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
            <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
          </svg>
          <strong>{metrics.linksCount}</strong> {t('status.links')}
        </MetricBadge>
      </StatusLeft>

      <StatusCenter>
        {isProject && (
          <>
            <StatusPillGroup aria-label={t('status.projectTools')}>
              <MeshButton
                type='button'
                $active={settings.showArchitectureMesh}
                onClick={() => {
                  const next = !settings.showArchitectureMesh;
                  updateSetting('showArchitectureMesh', next);
                  window.dispatchEvent(new CustomEvent('grove:togglemesh', { detail: { enabled: next } }));
                }}
                title={settings.showArchitectureMesh ? t('status.meshHide') : t('status.meshShow')}
                aria-label={t('status.meshToggle')}
                data-testid='architecture-mesh-button'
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
                  <circle cx='18' cy='5' r='3' />
                  <circle cx='6' cy='12' r='3' />
                  <circle cx='18' cy='19' r='3' />
                  <line x1='8.59' y1='13.51' x2='15.42' y2='17.49' />
                  <line x1='15.41' y1='6.51' x2='8.59' y2='10.49' />
                </svg>
                <span>{t('status.mesh')}</span>
                <ShortcutKbd>A</ShortcutKbd>
              </MeshButton>

              <RadarButton
                type='button'
                onClick={() => window.dispatchEvent(new CustomEvent('grove:minimaptoggle'))}
                title={t('status.radarTitle')}
                aria-label={t('status.radarToggle')}
                data-testid='radar-minimap-button'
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
                  <circle cx='12' cy='12' r='10' />
                  <circle cx='12' cy='12' r='4' />
                  <line x1='12' y1='2' x2='12' y2='12' />
                  <line x1='12' y1='12' x2='19.07' y2='4.93' />
                </svg>
                <span>{t('status.radar')}</span>
                <ShortcutKbd>M</ShortcutKbd>
              </RadarButton>

              <TimeMachineButton
                type='button'
                $active={isTimeMachineActive}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('grove:timemachinetoggle', {
                      detail: { active: !isTimeMachineActive },
                    }),
                  )
                }
                title={isTimeMachineActive ? t('status.timeMachineExitTitle') : t('status.timeMachineOpenTitle')}
                aria-label={isTimeMachineActive ? t('status.timeMachineExit') : t('status.timeMachine')}
                data-testid='time-machine-button'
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
                  <circle cx='12' cy='12' r='10' />
                  <polyline points='12 6 12 12 16 14' />
                </svg>
                <span>{isTimeMachineActive ? t('status.historical') : t('status.history')}</span>
                <ShortcutKbd>T</ShortcutKbd>
              </TimeMachineButton>

              <PresentationButton
                type='button'
                $active={isPresentationActive}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('grove:presentationtoggle', {
                      detail: { active: !isPresentationActive },
                    }),
                  )
                }
                title={isPresentationActive ? t('status.presentationStopTitle') : t('status.presentationStartTitle')}
                aria-label={isPresentationActive ? t('status.presentationStop') : t('status.presentation')}
                data-testid='presentation-mode-button'
              >
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill={isPresentationActive ? '#818cf8' : 'none'}
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'
                >
                  <polygon points='5 3 19 12 5 21 5 3' />
                </svg>
                <span>{isPresentationActive ? t('status.touring') : t('status.presentation')}</span>
                <ShortcutKbd>P</ShortcutKbd>
              </PresentationButton>
            </StatusPillGroup>

            <StatusDivider />

            <AuditBadgeButton
              type='button'
              $severity={
                auditReport?.summary.critical
                  ? 'critical'
                  : auditReport?.summary.high
                    ? 'high'
                    : auditReport?.summary.total
                      ? 'moderate'
                      : auditReport
                        ? 'clean'
                        : undefined
              }
              onClick={() => setIsAuditModalOpen(true)}
              title={
                auditReport
                  ? t('status.auditTitle', {
                      total: auditReport.summary.total,
                      critical: auditReport.summary.critical,
                      high: auditReport.summary.high,
                    })
                  : t('status.auditChecking')
              }
              aria-label={t('status.auditAria')}
              data-testid='audit-badge-button'
            >
              <svg
                width='12'
                height='12'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
              </svg>
              <span>
                {isAuditing && !auditReport
                  ? t('status.auditing')
                  : auditReport?.summary.critical
                    ? t('status.criticalCount', { count: auditReport.summary.critical })
                    : auditReport?.summary.high
                      ? t('status.highCount', { count: auditReport.summary.high })
                      : auditReport?.summary.total
                        ? t('status.vulnsCount', { count: auditReport.summary.total })
                        : auditReport
                          ? t('status.secure')
                          : t('status.audit')}
              </span>
              <ShortcutKbd>U</ShortcutKbd>
            </AuditBadgeButton>

            <PhysicsButton
              type='button'
              onClick={handleTogglePhysics}
              title={metrics.isPhysicsFrozen ? t('status.physicsFrozenTitle') : t('status.physicsActiveTitle')}
            >
              <PhysicsPip $active={!metrics.isPhysicsFrozen} />
              <span>{metrics.isPhysicsFrozen ? t('status.physicsSettled') : t('status.physicsActive')}</span>
            </PhysicsButton>
          </>
        )}

        {isTimeline && (
          <StatusPillGroup aria-label={t('status.mediaCapture')}>
            <ScreenshotGroup>
              <ScreenshotButton
                type='button'
                onClick={() => triggerScreenshot({ highRes: true })}
                title={t('status.screenshotTitle')}
                aria-label={t('status.screenshotAria')}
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
                  <path d='M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z' />
                  <circle cx='12' cy='13' r='4' />
                </svg>
                <span>{t('status.screenshot')}</span>
                <ShortcutKbd>S</ShortcutKbd>
              </ScreenshotButton>
              <ScreenshotSelect
                aria-label={t('status.screenshotOptions')}
                value=''
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '4k') triggerScreenshot({ highRes: true });
                  else if (val === '1k') triggerScreenshot({ highRes: false });
                  else if (val === 'copy') triggerScreenshot({ highRes: true, copyToClipboard: true });
                  e.target.value = '';
                }}
                title={t('status.screenshotResTitle')}
              >
                <option value='' disabled hidden>
                  ▾
                </option>
                <option value='4k'>{t('status.screenshot4k')}</option>
                <option value='1k'>{t('status.screenshotHd')}</option>
                <option value='copy'>{t('status.screenshotCopy')}</option>
              </ScreenshotSelect>
            </ScreenshotGroup>

            <RecordButton
              type='button'
              $recording={isRecording}
              onClick={() => {
                if (isRecording) {
                  stopRecording();
                } else {
                  setIsVideoModalOpen(true);
                }
              }}
              title={isRecording ? t('status.recordStopTitle') : t('status.recordTitle')}
              aria-label={isRecording ? t('status.recordStop') : t('status.record')}
              data-testid='record-video-button'
            >
              <svg
                width='12'
                height='12'
                viewBox='0 0 24 24'
                fill={isRecording ? '#ef4444' : 'none'}
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <polygon points='23 7 16 12 23 17 23 7' />
                <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
              </svg>
              <span>{isRecording ? t('status.stopRec') : t('status.recordLabel')}</span>
              <ShortcutKbd>V</ShortcutKbd>
            </RecordButton>
          </StatusPillGroup>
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
        <FitButton type='button' onClick={handleFit} title={t('status.fitTitle')}>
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
            <path d='M8 3H5a2 2 0 0 0-2 2v3' />
            <path d='M21 8V5a2 2 0 0 0-2-2h-3' />
            <path d='M3 16v3a2 2 0 0 0 2 2h3' />
            <path d='M16 21h3a2 2 0 0 0 2-2v-3' />
          </svg>
          <span>{t('status.fit')}</span>
          <ShortcutKbd>F</ShortcutKbd>
        </FitButton>

        <StatusPillGroup aria-label={t('status.cameraNav')}>
          <ZoomGroup>
            <ZoomButton
              type='button'
              onClick={() => handleZoomStep(-1)}
              title={t('status.zoomOut')}
              aria-label={t('status.zoomOutAria')}
            >
              <svg
                width='12'
                height='12'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                strokeLinecap='round'
                aria-hidden='true'
              >
                <line x1='5' y1='12' x2='19' y2='12' />
              </svg>
            </ZoomButton>

            <ZoomScrubber
              onMouseDown={handleScrubberMouseDown}
              title={t('status.scrubTitle')}
              role='slider'
              aria-valuenow={zoomPercent}
              aria-label={t('status.scrubAria')}
            >
              {zoomPercent}%
            </ZoomScrubber>

            <PresetSelect
              aria-label={t('status.presetsAria')}
              value=''
              onChange={handlePresetSelect}
              title={t('status.presetsTitle')}
            >
              <option value='' disabled hidden>
                ▾
              </option>
              <option value='fit'>{t('status.fitOption')}</option>
              <option value='12'>12%</option>
              <option value='25'>25%</option>
              <option value='50'>50%</option>
              <option value='75'>75%</option>
              <option value='100'>100%</option>
              <option value='150'>150%</option>
              <option value='200'>200%</option>
              <option value='300'>300%</option>
              <option value='500'>500%</option>
              <option value='1000'>1000%</option>
            </PresetSelect>

            <ZoomButton
              type='button'
              onClick={() => handleZoomStep(1)}
              title={t('status.zoomIn')}
              aria-label={t('status.zoomInAria')}
            >
              <svg
                width='12'
                height='12'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                strokeLinecap='round'
                aria-hidden='true'
              >
                <line x1='12' y1='5' x2='12' y2='19' />
                <line x1='5' y1='12' x2='19' y2='12' />
              </svg>
            </ZoomButton>
          </ZoomGroup>
        </StatusPillGroup>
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
          onTogglePause={() =>
            window.dispatchEvent(
              new CustomEvent<PresentationNavDetail>('grove:presentationnav', {
                detail: { action: 'togglePause' },
              }),
            )
          }
          onNext={() =>
            window.dispatchEvent(
              new CustomEvent<PresentationNavDetail>('grove:presentationnav', {
                detail: { action: 'next' },
              }),
            )
          }
          onPrev={() =>
            window.dispatchEvent(
              new CustomEvent<PresentationNavDetail>('grove:presentationnav', {
                detail: { action: 'prev' },
              }),
            )
          }
          onJump={(idx) =>
            window.dispatchEvent(
              new CustomEvent<PresentationNavDetail>('grove:presentationnav', {
                detail: { action: 'jump', index: idx },
              }),
            )
          }
          onClose={() =>
            window.dispatchEvent(
              new CustomEvent<PresentationNavDetail>('grove:presentationnav', {
                detail: { action: 'stop' },
              }),
            )
          }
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
