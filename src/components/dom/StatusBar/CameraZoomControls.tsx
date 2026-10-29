import React from 'react';
import {
  StatusPillGroup,
  ShortcutKbd,
  ZoomGroup,
  ZoomButton,
  ZoomScrubber,
  PresetSelect,
  FitButton,
} from '../StatusBar.style';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import { requestFit, requestZoomStep } from './camera';
import type { CameraZoomDetail } from './types';

interface CameraZoomControlsProps {
  /** Distance at which the whole grove fits the viewport. */
  fitDistance: number;
  /** Current camera distance. */
  distance: number;
}

const PRESETS = ['12', '25', '50', '75', '100', '150', '200', '300', '500', '1000'] as const;

/** Fit button, zoom scrubber and zoom presets on the right side of the bar. */
export function CameraZoomControls({ fitDistance, distance }: CameraZoomControlsProps) {
  const { t } = useTranslation();

  const fitDist = fitDistance > 0 ? fitDistance : 25;
  const rawPercent = Math.round((fitDist / (distance > 0 ? distance : 25)) * 100);
  const zoomPercent = Math.max(12, Math.min(1000, rawPercent));

  const handlePresetSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'fit') {
      requestFit();
      return;
    }
    const targetPercent = Number(val);
    if (!isNaN(targetPercent) && targetPercent > 0) {
      emit<CameraZoomDetail>('grove:camerazoom', { type: 'preset', value: targetPercent });
    }
  };

  const handleScrubberMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    let lastX = e.clientX;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - lastX;
      lastX = moveEvent.clientX;
      if (dx !== 0) {
        emit<CameraZoomDetail>('grove:camerazoom', { type: 'scrub', value: dx });
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <>
      <FitButton type='button' onClick={requestFit} title={t('status.fitTitle')}>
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
            onClick={() => requestZoomStep(-1)}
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
            {PRESETS.map((preset) => (
              <option key={preset} value={preset}>
                {preset}%
              </option>
            ))}
          </PresetSelect>

          <ZoomButton
            type='button'
            onClick={() => requestZoomStep(1)}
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
    </>
  );
}
