import React from 'react';
import { ShortcutKbd } from './ShortcutKbd';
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
      <button
        type='button'
        onClick={requestFit}
        title={t('status.fitTitle')}
        className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'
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
          <path d='M8 3H5a2 2 0 0 0-2 2v3' />
          <path d='M21 8V5a2 2 0 0 0-2-2h-3' />
          <path d='M3 16v3a2 2 0 0 0 2 2h3' />
          <path d='M16 21h3a2 2 0 0 0 2-2v-3' />
        </svg>
        <span>{t('status.fit')}</span>
        <ShortcutKbd>F</ShortcutKbd>
      </button>

      <div
        aria-label={t('status.cameraNav')}
        className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'
      >
        <div className='inline-flex items-center gap-0.5'>
          <button
            type='button'
            onClick={() => requestZoomStep(-1)}
            title={t('status.zoomOut')}
            aria-label={t('status.zoomOutAria')}
            className='inline-flex h-[24px] w-[22px] cursor-pointer items-center justify-center rounded border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'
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
          </button>

          <div
            onMouseDown={handleScrubberMouseDown}
            title={t('status.scrubTitle')}
            role='slider'
            aria-valuenow={zoomPercent}
            aria-label={t('status.scrubAria')}
            className='inline-flex h-[24px] cursor-ew-resize select-none items-center justify-center rounded border border-white/[0.08] bg-white/[0.04] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-slate-200 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:bg-sky-500/25'
          >
            {zoomPercent}%
          </div>

          <select
            aria-label={t('status.presetsAria')}
            value=''
            onChange={handlePresetSelect}
            title={t('status.presetsTitle')}
            className='h-[24px] cursor-pointer appearance-none rounded border border-white/[0.08] bg-white/[0.04] px-1 text-center font-mono text-[10px] text-slate-400 outline-none transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 [&>option]:bg-slate-900 [&>option]:text-slate-100'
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
          </select>

          <button
            type='button'
            onClick={() => requestZoomStep(1)}
            title={t('status.zoomIn')}
            aria-label={t('status.zoomInAria')}
            className='inline-flex h-[24px] w-[22px] cursor-pointer items-center justify-center rounded border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'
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
          </button>
        </div>
      </div>
    </>
  );
}
