import React, { useEffect, useState } from 'react';
import type { RenderProgressState } from '@/hooks/useVideoRecorder';
import { useTranslation } from '@/i18n/I18nContext';
import { prefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/cn';

export interface VideoScrubberBarProps {
  progressValue: number;
  maxValue: number;
  currentTimeLabel: string;
  totalTimeLabel: string;
  isRendering: boolean;
  isProcessing: boolean;
  renderProgress: RenderProgressState | null;
  encodeProgress?: number | null;
  onRenderClick: () => void;
  onCancelRender: () => void;
  disabled?: boolean;
  surfaceMode?: 'dark' | 'light';
}

/**
 * Read-only video render progress bar & Video Pink/Rose `Render Video` button,
 * docked right above the persistent StatusBar.
 */
export function VideoScrubberBar({
  progressValue,
  maxValue,
  currentTimeLabel,
  totalTimeLabel,
  isRendering,
  isProcessing,
  renderProgress,
  encodeProgress = null,
  onRenderClick,
  onCancelRender,
  disabled = false,
  surfaceMode = 'dark',
}: VideoScrubberBarProps) {
  const { t } = useTranslation();
  const [dotCount, setDotCount] = useState(3);

  useEffect(() => {
    if (!isProcessing) return;
    if (prefersReducedMotion()) {
      setDotCount(3);
      return;
    }
    setDotCount(1);
    const timer = window.setInterval(() => {
      setDotCount((prev) => (prev >= 3 ? 1 : prev + 1));
    }, 400);
    return () => window.clearInterval(timer);
  }, [isProcessing]);

  const isLight = surfaceMode === 'light';
  const barCls = isLight
    ? 'border-slate-900/10 bg-white/90 text-slate-900'
    : 'border-white/[0.08] bg-[var(--starbloom-bg,rgba(13,14,18,0.92))] text-slate-100';

  const safeMax = Math.max(1, maxValue);
  const pct = Math.max(0, Math.min(100, (progressValue / safeMax) * 100));

  const encodingBase = t('video.encoding').replace(/\.+$/, '');
  const buttonProgressPct =
    isRendering && renderProgress && renderProgress.totalFrames > 0
      ? Math.max(0, Math.min(50, (renderProgress.frame / renderProgress.totalFrames) * 50))
      : isProcessing
        ? typeof encodeProgress === 'number'
          ? Math.max(50, Math.min(100, encodeProgress))
          : 50
        : null;
  const progressText = renderProgress
    ? t('video.renderingProgress', { frame: renderProgress.frame, totalFrames: renderProgress.totalFrames })
    : isRendering
      ? t('video.recording')
      : t('video.renderVideo');

  return (
    <section
      aria-label={t('video.progressAria')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ bottom: 'var(--starbloom-footer-height, 38px)' }}
      className={cn(
        'fixed left-0 right-0 z-[86] flex h-[54px] items-center gap-3 border-t px-3 sm:px-4 backdrop-blur-[16px] shadow-[0_-4px_20px_rgba(0,0,0,0.3)] select-none',
        barCls,
      )}>
      <span data-testid='video-current-time' className='w-14 shrink-0 font-mono text-xs tabular-nums opacity-80'>
        {currentTimeLabel}
      </span>

      {/* Read-only video frame progress bar */}
      <div
        role='progressbar'
        aria-label={t('video.progressBarAria')}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.min(safeMax, Math.max(0, progressValue))}
        className={cn('relative h-2 flex-1 overflow-hidden rounded-full', isLight ? 'bg-slate-900/10' : 'bg-white/10')}>
        <div
          className='h-full rounded-full bg-gradient-to-r from-pink-500 to-rose-500 transition-[width] duration-100'
          style={{ width: `${pct}%` }}
        />
      </div>

      <span
        data-testid='video-total-time'
        className='min-w-[52px] shrink-0 text-right font-mono text-xs tabular-nums whitespace-nowrap opacity-65'>
        {totalTimeLabel}
      </span>

      <div className={cn('h-5 w-px shrink-0', isLight ? 'bg-slate-900/10' : 'bg-white/10')} />

      {isRendering && (
        <button
          type='button'
          data-testid='video-cancel-btn'
          onClick={onCancelRender}
          className={cn(
            'shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer',
            isLight
              ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10',
          )}>
          {t('video.cancel')}
        </button>
      )}

      {/* Primary Render Video button: standard Video pink/rose with white text */}
      <button
        type='button'
        data-testid='video-render-btn'
        aria-busy={isProcessing || undefined}
        disabled={disabled || isProcessing}
        onClick={isRendering && !renderProgress ? onCancelRender : onRenderClick}
        className={cn(
          'relative flex w-[176px] shrink-0 cursor-pointer items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-lg bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white tabular-nums shadow-[0_4px_16px_rgba(236,72,153,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed',
          isProcessing ? 'disabled:opacity-80' : 'disabled:opacity-50',
        )}>
        {isProcessing ? (
          <svg
            data-testid='video-encoding-spinner'
            className='h-3.5 w-3.5 shrink-0 animate-spin'
            viewBox='0 0 24 24'
            fill='none'
            aria-hidden='true'>
            <circle cx='12' cy='12' r='9' stroke='currentColor' strokeWidth='2.5' opacity='0.25' />
            <path d='M12 3a9 9 0 0 1 9 9' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' opacity='0.9' />
          </svg>
        ) : (
          <svg className='h-3.5 w-3.5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.4'>
            <circle cx='12' cy='12' r='9' />
            <circle cx='12' cy='12' r='3' fill='currentColor' />
          </svg>
        )}
        {isProcessing ? (
          <span className='inline-flex items-baseline'>
            <span>{encodingBase}</span>
            <span data-testid='video-encoding-dots' className='inline-block w-[1.2em] text-left' aria-hidden='true'>
              {'.'.repeat(dotCount)}
            </span>
          </span>
        ) : (
          <span>{isRendering && !renderProgress ? t('video.stop') : progressText}</span>
        )}
        {buttonProgressPct !== null && (
          <span aria-hidden='true' className='pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-black/25'>
            <span
              data-testid='video-render-progress-bar'
              className='block h-full bg-white/90 transition-[width] duration-200'
              style={{ width: `${buttonProgressPct}%` }}
            />
          </span>
        )}
      </button>
    </section>
  );
}

export default VideoScrubberBar;
