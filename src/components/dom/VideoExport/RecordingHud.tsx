import React from 'react';
import { RecordingHudWrapper, RedDot, RecordTimer, FpsBadge, StopRecordButton } from './VideoExport.style';
import { useTranslation } from '@/i18n/I18nContext';

export interface RecordingHudProps {
  durationSec: number;
  fps?: number;
  onStop: () => void;
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function RecordingHud({ durationSec, fps = 60, onStop }: RecordingHudProps) {
  const { t } = useTranslation();

  return (
    <RecordingHudWrapper data-testid='recording-hud' role='status' aria-label={t('video.recordingAria')}>
      <RedDot aria-hidden='true' />
      <RecordTimer data-testid='recording-timer'>REC {formatDuration(durationSec)}</RecordTimer>
      <FpsBadge>{fps} FPS</FpsBadge>
      <StopRecordButton
        type='button'
        onClick={onStop}
        aria-label={t('video.stopAria')}
        data-testid='stop-recording-button'
      >
        <svg width='10' height='10' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
          <rect x='4' y='4' width='16' height='16' rx='2' />
        </svg>
        <span>{t('video.stop')}</span>
      </StopRecordButton>
    </RecordingHudWrapper>
  );
}

export default RecordingHud;
