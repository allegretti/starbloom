import React, { useEffect, useRef, useState } from 'react';
import type { TimelineCommit } from '@/lib/timelineTypes';
import { TIMELINE_SPEEDS, type TimelineSpeed } from '@/hooks/useTimeline';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import { useTranslation } from '@/i18n/I18nContext';
import { formatDate } from '@/lib/formatDate';
import { cn } from '@/lib/cn';

interface TimelineSliderProps {
  currentCommit: TimelineCommit | null;
  currentIndex: number;
  totalCount: number;
  scanStatus: 'loading' | 'ready' | 'error' | 'idle';
  isPlaying: boolean;
  speed: TimelineSpeed;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
  onSeek: (index: number) => void;
  onSpeedChange: (speed: TimelineSpeed) => void;
  oldestDate?: string;
  newestDate?: string;
}

function getStatusChipClasses(status: 'loading' | 'ready' | 'error' | 'idle'): string {
  switch (status) {
    case 'loading':
      return 'border-purple-400/35 bg-purple-500/[0.15] text-purple-300';
    case 'error':
      return 'border-red-500/30 bg-red-500/[0.15] text-red-300';
    case 'ready':
    case 'idle':
    default:
      return 'border-emerald-500/30 bg-emerald-500/[0.15] text-emerald-300';
  }
}

export function TimelineSlider({
  currentCommit,
  currentIndex,
  totalCount,
  scanStatus,
  isPlaying,
  speed,
  onTogglePlay,
  onStep,
  onSeek,
  onSpeedChange,
  oldestDate,
  newestDate,
}: TimelineSliderProps) {
  const { t, locale } = useTranslation();
  const rangeRef = useRef<HTMLInputElement | null>(null);
  const [imgError, setImgError] = useState(false);

  const max = Math.max(totalCount - 1, 0);
  const progressPercent = max > 0 ? `${(currentIndex / max) * 100}%` : '0%';

  const avatarUrl = getAuthorAvatarUrl(currentCommit?.authorEmail, currentCommit?.authorName);
  const authorColor = getAuthorColor(currentCommit?.authorName);
  const authorInitials = getAuthorInitials(currentCommit?.authorName);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  // Update live CSS property for native range background fill
  useEffect(() => {
    if (rangeRef.current) {
      rangeRef.current.style.setProperty('--progress', progressPercent);
    }
  }, [progressPercent]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onStep(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onStep(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onSeek(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        onSeek(max);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePlay, onStep, onSeek, max]);

  const statusLabel =
    scanStatus === 'loading'
      ? t('timeline.scanning')
      : scanStatus === 'ready'
        ? t('timeline.ready')
        : scanStatus === 'error'
          ? t('timeline.scanFailed')
          : t('timeline.idle');

  return (
    <section
      aria-label={t('timeline.playbackControls')}
      data-testid='timeline-slider'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-[46px] left-[328px] right-3 z-[86] mx-auto flex max-w-[760px] flex-col gap-2.5 rounded-[14px] border border-purple-400/35 bg-[rgba(12,16,26,0.92)] p-3 px-4 font-sans select-none shadow-[0_16px_40px_rgba(0,0,0,0.75),0_0_20px_rgba(167,139,250,0.15)] backdrop-blur-[18px] max-[860px]:left-3'
    >
      {/* Top header row: Title, Commit Counter, Laser Legend & Speed Selector */}
      <div className='flex items-center justify-between gap-3 border-b border-white/[0.08] pb-2'>
        <div className='flex items-center gap-2'>
          <span
            title={statusLabel}
            aria-label={statusLabel}
            className={cn(
              'h-[7px] w-[7px] flex-shrink-0 rounded-full',
              scanStatus === 'error' && 'bg-red-400 shadow-[0_0_8px_#f87171]',
              scanStatus === 'loading' && 'bg-purple-400 shadow-[0_0_8px_#c084fc] animate-pulse',
              (scanStatus === 'ready' || scanStatus === 'idle') && 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
            )}
          />
          <span className='text-[0.72rem] font-bold uppercase tracking-[0.08em] text-purple-300'>
            {t('timeline.playbackControls')}
          </span>
          <span className='rounded border border-purple-400/25 bg-purple-400/[0.12] px-1.5 py-0.5 font-mono text-[0.64rem] font-semibold text-purple-200'>
            {totalCount > 0 ? `${currentIndex + 1} / ${totalCount}` : `0 / 0`}
          </span>
        </div>

        <div className='flex items-center gap-2.5'>
          {/* Gource Laser Action Legend */}
          <div className='hidden items-center gap-2 text-[0.64rem] font-medium text-slate-400 sm:flex' aria-hidden='true'>
            <span className='inline-flex items-center gap-1'>
              <span className='h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]' />
              <span>+Add</span>
            </span>
            <span className='inline-flex items-center gap-1'>
              <span className='h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]' />
              <span>~Mod</span>
            </span>
            <span className='inline-flex items-center gap-1'>
              <span className='h-2 w-2 rounded-full bg-red-400 shadow-[0_0_6px_#ef4444]' />
              <span>−Del</span>
            </span>
          </div>

          <select
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value) as TimelineSpeed)}
            aria-label={t('timeline.playbackSpeed')}
            title={t('timeline.playbackSpeed')}
            className='cursor-pointer rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[0.68rem] font-semibold text-slate-300 outline-none transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
          >
            {TIMELINE_SPEEDS.map((s) => (
              <option key={s} value={s} className='bg-slate-900 text-white'>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Middle row: Author Avatar, Commit Message, SHA & Status Chip */}
      <div className='flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[rgba(18,24,38,0.65)] px-3 py-2'>
        <div className='flex min-w-0 flex-1 items-center gap-2.5'>
          {currentCommit && avatarUrl && !imgError ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatarUrl}
              alt={currentCommit.authorName}
              title={currentCommit.authorName}
              onError={() => setImgError(true)}
              style={{ borderColor: authorColor }}
              className='h-8 w-8 flex-shrink-0 rounded-full border-2 bg-slate-900 object-cover shadow-[0_0_10px_rgba(0,0,0,0.5)]'
            />
          ) : (
            <div
              title={currentCommit?.authorName}
              style={{ backgroundColor: authorColor }}
              className='flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-[0.7rem] font-bold text-slate-950 shadow-[0_0_8px_rgba(0,0,0,0.4)]'
            >
              {authorInitials}
            </div>
          )}

          <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
            {currentCommit ? (
              <>
                <h2
                  title={currentCommit.message}
                  className='m-0 truncate whitespace-nowrap text-[0.78rem] font-semibold text-slate-100'
                >
                  {currentCommit.message || t('timeline.untitled')}
                </h2>
                <div className='flex items-center gap-2 text-[0.66rem] text-slate-400'>
                  <code className='flex-shrink-0 rounded border border-purple-400/35 bg-purple-400/[0.15] px-1.5 py-px font-mono text-[0.66rem] font-bold text-purple-200'>
                    {currentCommit.shortSha}
                  </code>
                  <span className='font-medium text-slate-200'>{currentCommit.authorName}</span>
                  <span>• {formatDate(currentCommit.date, locale)}</span>
                </div>
              </>
            ) : (
              <h2 className='m-0 truncate whitespace-nowrap text-[0.78rem] font-semibold text-slate-300'>
                {t('timeline.noCommitSelected')}
              </h2>
            )}
          </div>
        </div>

        <span
          className={cn(
            'flex-shrink-0 rounded border px-1.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
            getStatusChipClasses(scanStatus),
          )}
        >
          {scanStatus === 'loading'
            ? t('timeMachine.scanning')
            : scanStatus === 'ready'
              ? t('timeMachine.rendered')
              : scanStatus === 'error'
                ? t('timeMachine.scanError')
                : statusLabel}
        </span>
      </div>

      {/* Bottom row: Transport Buttons & Scrubber */}
      <div className='flex items-center gap-3'>
        <div className='flex flex-shrink-0 items-center gap-1'>
          <button
            type='button'
            onClick={() => onSeek(0)}
            disabled={currentIndex <= 0}
            title={t('timeMachine.oldestTitle')}
            aria-label={t('timeMachine.oldest')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            |◀
          </button>

          <button
            type='button'
            onClick={() => onStep(-1)}
            disabled={currentIndex <= 0}
            title={t('timeline.prevCommitTitle')}
            aria-label={t('timeline.prevCommit')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            ◀
          </button>

          <button
            type='button'
            onClick={onTogglePlay}
            title={isPlaying ? t('timeline.pauseTitle') : t('timeline.playTitle')}
            aria-label={isPlaying ? t('timeline.pause') : t('timeline.play')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-purple-400/55 bg-purple-500/[0.25] text-xs text-purple-200 transition-all duration-150 hover:border-purple-400/80 hover:bg-purple-500/[0.4] hover:text-white active:scale-[0.92]'
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <button
            type='button'
            onClick={() => onStep(1)}
            disabled={currentIndex >= max}
            title={t('timeline.nextCommitTitle')}
            aria-label={t('timeline.nextCommit')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            ▶
          </button>

          <button
            type='button'
            onClick={() => onSeek(max)}
            disabled={currentIndex >= max}
            title={t('timeMachine.latestTitle')}
            aria-label={t('timeMachine.latest')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            ▶|
          </button>
        </div>

        <div className='relative flex flex-1 flex-col gap-1'>
          <input
            ref={rangeRef}
            type='range'
            min={0}
            max={max}
            value={currentIndex}
            onChange={(e) => onSeek(Number(e.target.value))}
            disabled={totalCount <= 1}
            aria-label={t('timeline.scrubAria')}
            aria-valuetext={
              currentCommit
                ? t('timeline.commitOfMessage', {
                    index: currentIndex + 1,
                    total: totalCount,
                    message: currentCommit.message,
                  })
                : t('timeline.commitOf', { index: currentIndex + 1, total: totalCount })
            }
            className='h-1.5 w-full cursor-pointer appearance-none rounded-[3px] outline-none bg-[linear-gradient(to_right,#a78bfa_0%,#c084fc_var(--progress,0%),rgba(255,255,255,0.15)_var(--progress,0%),rgba(255,255,255,0.15)_100%)] transition-[background] duration-100 disabled:cursor-default disabled:opacity-40 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-purple-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(167,139,250,0.8)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-purple-400 [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(167,139,250,0.8)]'
          />
          <div className='flex justify-between font-mono text-[0.6rem] tabular-nums text-slate-500' aria-hidden='true'>
            <span>{formatDate(oldestDate, locale)}</span>
            <span>{t('timeline.commitOf', { index: totalCount > 0 ? currentIndex + 1 : 0, total: totalCount })}</span>
            <span>{formatDate(newestDate, locale)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TimelineSlider;
