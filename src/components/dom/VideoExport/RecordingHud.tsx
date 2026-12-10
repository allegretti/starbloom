import React, { useState } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { useStarBloomEvent } from '@/lib/starbloomEvents';
import type { AdaptivePerfMetrics, PerformanceTier } from '@/lib/adaptivePerformance';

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
  const [metrics, setMetrics] = useState<AdaptivePerfMetrics | null>(null);

  useStarBloomEvent<AdaptivePerfMetrics>('starbloom:adaptiveperf', (detail) => {
    if (detail) setMetrics(detail);
  });

  const displayFps = metrics ? metrics.fps : fps;
  const tier: PerformanceTier = metrics ? metrics.tier : 0;

  return (
    <div
      data-testid='recording-hud'
      role='status'
      aria-label={t('video.recordingAria')}
      className='fixed top-[72px] right-5 z-[1000] flex items-center gap-3 rounded-full border border-red-500/40 bg-slate-900/90 px-3.5 py-2 font-compact text-slate-50 shadow-[0_8px_24px_rgba(0,0,0,0.5),0_0_16px_rgba(239,68,68,0.3)] backdrop-blur-[14px] select-none animate-fade-in'>
      <span aria-hidden='true' className='h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444] animate-pulse' />
      <span
        data-testid='recording-timer'
        className='text-[0.8rem] font-semibold tracking-wider tabular-nums text-red-300'>
        REC {formatDuration(durationSec)}
      </span>

      {/* Adaptive 60 FPS Indicator Badge */}
      <div
        data-testid='recording-fps-badge'
        className='flex items-center gap-1.5 rounded-md bg-white/[0.08] px-2 py-0.5 text-[0.68rem] font-medium'>
        <span
          className={
            tier === 0
              ? 'text-emerald-400 font-bold'
              : tier === 1
                ? 'text-amber-300 font-bold'
                : 'text-purple-400 font-bold animate-pulse'
          }>
          {displayFps} FPS
        </span>
        <span className='text-white/30'>•</span>
        <span className={tier === 0 ? 'text-emerald-300' : tier === 1 ? 'text-amber-200' : 'text-purple-300'}>
          {tier === 0 ? t('video.tierHigh') : tier === 1 ? t('video.tierBalanced') : t('video.tierPerformance')}
        </span>
      </div>

      <button
        type='button'
        onClick={onStop}
        aria-label={t('video.stopAria')}
        data-testid='stop-recording-button'
        className='inline-flex cursor-pointer items-center gap-[0.3rem] rounded-full border-none bg-red-500 px-2.5 py-1 text-[0.74rem] font-semibold text-white transition-all duration-150 hover:scale-[1.03] hover:bg-red-600 active:scale-[0.97]'>
        <svg width='10' height='10' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
          <rect x='4' y='4' width='16' height='16' rx='2' />
        </svg>
        <span>{t('video.stop')}</span>
      </button>
    </div>
  );
}

export default RecordingHud;
