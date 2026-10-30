import React, { useEffect, useRef } from 'react';
import type { TimelineCommit } from '@/lib/timelineTypes';
import { TIMELINE_SPEEDS, type TimelineSpeed } from '@/hooks/useTimeline';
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

  const max = Math.max(totalCount - 1, 0);
  const progressPercent = max > 0 ? `${(currentIndex / max) * 100}%` : '0%';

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
      className='fixed bottom-[50px] left-[328px] right-3 z-80 grid h-[128px] grid-rows-[auto_auto_1fr] gap-2 rounded-xl border border-white/10 bg-[rgba(13,17,28,0.85)] p-3 px-4 shadow-xl backdrop-blur-[16px] max-[860px]:left-3'
    >
      <div className='flex items-center gap-2.5 min-w-0'>
        <span
          title={statusLabel}
          aria-label={statusLabel}
          className={cn(
            'h-2 w-2 flex-shrink-0 rounded-full',
            scanStatus === 'error' && 'bg-red-400',
            scanStatus === 'loading' && 'bg-purple-400 animate-pulse',
            scanStatus === 'ready' && 'bg-emerald-400',
            scanStatus === 'idle' && 'bg-emerald-400',
          )}
        />
        {currentCommit ? (
          <>
            <code className='flex-shrink-0 rounded-md border border-purple-400/35 bg-purple-400/[0.14] px-2 py-0.5 font-mono text-[0.72rem] text-purple-200'>
              {currentCommit.shortSha}
            </code>
            <h2
              title={currentCommit.message}
              className='m-0 min-w-0 flex-1 truncate whitespace-nowrap text-[0.86rem] font-semibold text-white'
            >
              {currentCommit.message || t('timeline.untitled')}
            </h2>
            <span className='flex-shrink-0 font-sans text-[0.72rem] tabular-nums text-gray-400'>
              {currentCommit.authorName} · {formatDate(currentCommit.date, locale)}
            </span>
          </>
        ) : (
          <h2 className='m-0 min-w-0 flex-1 truncate whitespace-nowrap text-[0.86rem] font-semibold text-white'>
            {t('timeline.noCommitSelected')}
          </h2>
        )}
      </div>

      <div className='flex items-center gap-2.5'>
        <button
          type='button'
          onClick={() => onStep(-1)}
          disabled={currentIndex <= 0}
          title={t('timeline.prevCommitTitle')}
          aria-label={t('timeline.prevCommit')}
          className='inline-grid h-7 w-7 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/[0.04] text-purple-50 transition-transform duration-100 hover:scale-105 hover:border-purple-400/80 active:scale-95 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
        >
          <svg width='13' height='13' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <polygon points='19,20 9,12 19,4' />
            <line x1='5' y1='4' x2='5' y2='20' stroke='currentColor' strokeWidth='3' />
          </svg>
        </button>

        <button
          type='button'
          onClick={onTogglePlay}
          title={isPlaying ? t('timeline.pauseTitle') : t('timeline.playTitle')}
          aria-label={isPlaying ? t('timeline.pause') : t('timeline.play')}
          className='inline-grid h-[34px] w-[34px] flex-shrink-0 cursor-pointer place-items-center rounded-full border border-purple-400/60 bg-gradient-to-br from-purple-400/45 to-indigo-500/35 text-purple-50 transition-transform duration-100 hover:scale-105 hover:border-purple-400/80 active:scale-95 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
        >
          {isPlaying ? (
            <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <rect x='6' y='4' width='4' height='16' />
              <rect x='14' y='4' width='4' height='16' />
            </svg>
          ) : (
            <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <polygon points='6,4 20,12 6,20' />
            </svg>
          )}
        </button>

        <button
          type='button'
          onClick={() => onStep(1)}
          disabled={currentIndex >= max}
          title={t('timeline.nextCommitTitle')}
          aria-label={t('timeline.nextCommit')}
          className='inline-grid h-7 w-7 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/[0.04] text-purple-50 transition-transform duration-100 hover:scale-105 hover:border-purple-400/80 active:scale-95 disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
        >
          <svg width='13' height='13' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <polygon points='5,4 15,12 5,20' />
            <line x1='19' y1='4' x2='19' y2='20' stroke='currentColor' strokeWidth='3' />
          </svg>
        </button>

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
          className='h-7 flex-1 min-w-0 cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-default disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2 [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,#a78bfa_var(--progress,0%),rgba(255,255,255,0.12)_var(--progress,0%))] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-purple-50 [&::-webkit-slider-thumb]:bg-purple-400 [&::-webkit-slider-thumb]:shadow-[0_0_0_4px_rgba(167,139,250,0.25),0_0_14px_rgba(167,139,250,0.7)] [&::-webkit-slider-thumb]:-mt-[5px] [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-white/[0.12] [&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-purple-400 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-purple-50 [&::-moz-range-thumb]:bg-purple-400 [&::-moz-range-thumb]:shadow-[0_0_0_4px_rgba(167,139,250,0.25),0_0_14px_rgba(167,139,250,0.7)]'
        />

        <select
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value) as TimelineSpeed)}
          aria-label={t('timeline.playbackSpeed')}
          title={t('timeline.playbackSpeed')}
          className='h-[26px] flex-shrink-0 cursor-pointer rounded-md border border-white/10 bg-white/[0.04] px-1.5 text-[0.72rem] text-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
        >
          {TIMELINE_SPEEDS.map((s) => (
            <option key={s} value={s} className='bg-slate-900 text-white'>
              {s}×
            </option>
          ))}
        </select>
      </div>

      <div className='flex justify-between text-[0.68rem] tabular-nums text-gray-500' aria-hidden='true'>
        <span>{formatDate(oldestDate, locale)}</span>
        <span>{t('timeline.commitOf', { index: totalCount > 0 ? currentIndex + 1 : 0, total: totalCount })}</span>
        <span>{formatDate(newestDate, locale)}</span>
      </div>
    </section>
  );
}

export default TimelineSlider;
