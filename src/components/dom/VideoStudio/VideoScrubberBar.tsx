import React from 'react';
import type { RenderProgressState } from '@/hooks/useVideoRecorder';
import { cn } from '@/lib/cn';

export interface VideoScrubberBarProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  progressValue: number;
  maxValue: number;
  onScrub: (value: number) => void;
  currentTimeLabel: string;
  totalTimeLabel: string;
  isRendering: boolean;
  isProcessing: boolean;
  renderProgress: RenderProgressState | null;
  onRenderClick: () => void;
  onCancelRender: () => void;
  disabled?: boolean;
  surfaceMode?: 'dark' | 'light';
}

/**
 * Bottom playback scrubber & Video Pink/Rose `Render Video` primary action bar,
 * docked right above the persistent StatusBar.
 */
export function VideoScrubberBar({
  isPlaying,
  onTogglePlay,
  progressValue,
  maxValue,
  onScrub,
  currentTimeLabel,
  totalTimeLabel,
  isRendering,
  isProcessing,
  renderProgress,
  onRenderClick,
  onCancelRender,
  disabled = false,
  surfaceMode = 'dark',
}: VideoScrubberBarProps) {
  const isLight = surfaceMode === 'light';
  const barCls = isLight
    ? 'border-slate-900/10 bg-white/90 text-slate-900'
    : 'border-white/[0.08] bg-[var(--starbloom-bg,rgba(13,14,18,0.92))] text-slate-100';

  const progressText = isProcessing
    ? 'Encoding…'
    : renderProgress
      ? `Rendering ${renderProgress.frame}/${renderProgress.totalFrames}…`
      : isRendering
        ? 'Recording…'
        : 'Render Video';

  return (
    <section
      aria-label='Video Preview Scrubber'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'fixed bottom-[38px] left-0 right-0 z-[86] flex h-[54px] items-center gap-3 border-t px-3 sm:px-4 backdrop-blur-[16px] shadow-[0_-4px_20px_rgba(0,0,0,0.3)] select-none',
        barCls,
      )}>
      <button
        type='button'
        data-testid='video-play-btn'
        aria-label={isPlaying ? 'Pause Preview' : 'Play Preview'}
        onClick={onTogglePlay}
        disabled={disabled || isRendering || isProcessing}
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer disabled:opacity-45',
          isLight
            ? 'border-slate-900/15 bg-slate-100 hover:bg-slate-200'
            : 'border-white/10 bg-white/10 hover:bg-white/15',
        )}>
        <svg className='h-4 w-4' viewBox='0 0 24 24' fill='currentColor'>
          {isPlaying ? <path d='M6 5h4v14H6zM14 5h4v14h-4z' /> : <path d='M8 5v14l11-7z' />}
        </svg>
      </button>

      <span className='w-12 shrink-0 font-mono text-xs opacity-80'>{currentTimeLabel}</span>

      <input
        type='range'
        aria-label='Preview Scrubber'
        min={0}
        max={Math.max(1, maxValue)}
        value={Math.min(Math.max(0, progressValue), Math.max(1, maxValue))}
        disabled={disabled || isRendering || isProcessing}
        onChange={(e) => onScrub(Number(e.target.value))}
        className='flex-1 cursor-pointer accent-pink-500 disabled:opacity-50'
      />

      <span className='w-12 shrink-0 text-right font-mono text-xs opacity-65'>{totalTimeLabel}</span>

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
          Cancel
        </button>
      )}

      {/* Primary Render Video button: standard Video pink/rose with white text */}
      <button
        type='button'
        data-testid='video-render-btn'
        disabled={disabled || isProcessing}
        onClick={isRendering && !renderProgress ? onCancelRender : onRenderClick}
        className='flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(236,72,153,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'>
        <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.4'>
          <circle cx='12' cy='12' r='9' />
          <circle cx='12' cy='12' r='3' fill='currentColor' />
        </svg>
        <span>{isRendering && !renderProgress ? 'Stop' : progressText}</span>
      </button>
    </section>
  );
}

export default VideoScrubberBar;
