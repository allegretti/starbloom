import React, { useEffect, useRef, useState } from 'react';
import type { TimelineCommit } from '@/lib/timelineTypes';
import { TIMELINE_SPEEDS, type TimelineSpeed } from '@/hooks/useTimeline';
import {
  clampTimelineDuration,
  formatTimecode,
  maskTimecodeInput,
  MAX_TIMELINE_DURATION_SEC,
  MIN_TIMELINE_DURATION_SEC,
  parseTimecode,
  type TimelinePlaybackMode,
} from '@/lib/timelineSchedule';
import { useTranslation } from '@/i18n/I18nContext';
import { formatDate } from '@/lib/formatDate';
import { TIMELINE_BAR_HEIGHT, TIMELINE_HEIGHT_CSS_VAR } from '@/lib/panelLayout';
import { emit } from '@/lib/starbloomEvents';
import type { TimelineRangeState } from '@/lib/timelineRange';
import TimelineRangePopover from './TimelineRangePopover';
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
  mode?: TimelinePlaybackMode;
  elapsedSec?: number;
  durationSec?: number;
  onSeekTime?: (seconds: number) => void;
  onDurationChange?: (seconds: number) => void;
  onPause?: () => void;
  range?: TimelineRangeState;
  onRangeChange?: (next: TimelineRangeState) => void;
}

const CUTOUT_STROKE = 'var(--starbloom-bg, #0d0e12)';

function DoubleChevronSvg({ direction, withBar }: { direction: 'left' | 'right'; withBar?: boolean }) {
  const barX = direction === 'left' ? 1.5 : 15;
  const backPoints = direction === 'left' ? '15.2,2.5 9.2,7 15.2,11.5' : '2.8,2.5 8.8,7 2.8,11.5';
  const frontPoints = direction === 'left' ? '10.6,2.5 4.6,7 10.6,11.5' : '7.4,2.5 13.4,7 7.4,11.5';

  return (
    <svg width='16' height='12' viewBox='0 0 18 14' fill='none' aria-hidden='true'>
      {withBar && <rect x={barX} y='2.5' width='1.8' height='9' rx='0.6' fill='currentColor' />}
      <polygon points={backPoints} fill='currentColor' opacity='0.88' />
      <polygon
        points={frontPoints}
        fill='currentColor'
        stroke={CUTOUT_STROKE}
        strokeWidth='2.2'
        strokeLinejoin='round'
        style={{ paintOrder: 'stroke' }}
      />
    </svg>
  );
}

function PlayPauseSvg({ isPlaying }: { isPlaying: boolean }) {
  if (isPlaying) {
    return (
      <svg width='12' height='12' viewBox='0 0 14 14' fill='currentColor' aria-hidden='true'>
        <rect x='2.5' y='2' width='3' height='10' rx='0.8' />
        <rect x='8.5' y='2' width='3' height='10' rx='0.8' />
      </svg>
    );
  }
  return (
    <svg width='12' height='12' viewBox='0 0 14 14' fill='currentColor' aria-hidden='true'>
      <polygon points='3.5,2 12,7 3.5,12' />
    </svg>
  );
}

export function formatCommitAuthors(rawAuthor?: string): string {
  if (!rawAuthor) return '';
  const parts = rawAuthor
    .split(/[,;/]|\s+&\s+|\s+and\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) return rawAuthor;
  if (parts.length <= 3) return parts.join(', ');
  const firstThree = parts.slice(0, 3).join(', ');
  const remaining = parts.length - 3;
  return `${firstThree} +${remaining} authors`;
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
  mode = 'commits',
  elapsedSec = 0,
  durationSec = 300,
  onSeekTime,
  onDurationChange,
  onPause,
  range,
  onRangeChange,
}: TimelineSliderProps) {
  const { t, locale } = useTranslation();
  const containerRef = useRef<HTMLElement | null>(null);
  const rangeRef = useRef<HTMLInputElement | null>(null);
  const [elapsedDraft, setElapsedDraft] = useState<string | null>(null);
  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const skipElapsedBlurRef = useRef(false);
  const skipDurationBlurRef = useRef(false);

  useEffect(() => {
    document.documentElement.style.setProperty(TIMELINE_HEIGHT_CSS_VAR, `${TIMELINE_BAR_HEIGHT}px`);
    emit('starbloom:timelinelayout', { height: TIMELINE_BAR_HEIGHT });
    return () => {
      document.documentElement.style.setProperty(TIMELINE_HEIGHT_CSS_VAR, '0px');
      emit('starbloom:timelinelayout', { height: 0 });
    };
  }, []);

  // Strict native event isolation so dragging or scrubbing the timeline never triggers OrbitControls in 3D canvas
  useEffect(() => {
    const container = containerRef.current;
    const range = rangeRef.current;
    const stopBubble = (e: Event) => e.stopPropagation();

    if (container) {
      container.addEventListener('pointerdown', stopBubble);
      container.addEventListener('mousedown', stopBubble);
      container.addEventListener('touchstart', stopBubble);
    }
    if (range) {
      range.addEventListener('pointerdown', stopBubble);
      range.addEventListener('mousedown', stopBubble);
      range.addEventListener('touchstart', stopBubble);
    }

    return () => {
      if (container) {
        container.removeEventListener('pointerdown', stopBubble);
        container.removeEventListener('mousedown', stopBubble);
        container.removeEventListener('touchstart', stopBubble);
      }
      if (range) {
        range.removeEventListener('pointerdown', stopBubble);
        range.removeEventListener('mousedown', stopBubble);
        range.removeEventListener('touchstart', stopBubble);
      }
    };
  }, []);

  const max = Math.max(totalCount - 1, 0);
  const isTimeMode = mode === 'time';
  const safeDuration = Math.max(1, durationSec);
  const safeElapsed = Math.max(0, Math.min(safeDuration, elapsedSec));
  const remainingSec = Math.max(0, safeDuration - safeElapsed);
  const progressPercent = isTimeMode
    ? `${(safeElapsed / safeDuration) * 100}%`
    : max > 0
      ? `${(currentIndex / max) * 100}%`
      : '0%';

  const commitElapsedDraft = () => {
    if (elapsedDraft === null) return;
    const parsed = parseTimecode(elapsedDraft, { min: 0, max: safeDuration });
    if (parsed !== null) {
      onSeekTime?.(parsed);
    }
    setElapsedDraft(null);
  };

  const commitDurationDraft = () => {
    if (durationDraft === null) return;
    const parsed = parseTimecode(durationDraft, {
      min: MIN_TIMELINE_DURATION_SEC,
      max: MAX_TIMELINE_DURATION_SEC,
    });
    if (parsed !== null) {
      const clamped = clampTimelineDuration(parsed);
      if (clamped !== safeDuration) {
        onDurationChange?.(clamped);
      }
    }
    setDurationDraft(null);
  };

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
        if (isTimeMode && onSeekTime) {
          onSeekTime(0);
        } else {
          onSeek(0);
        }
      } else if (e.key === 'End') {
        e.preventDefault();
        if (isTimeMode && onSeekTime) {
          onSeekTime(safeDuration);
        } else {
          onSeek(max);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePlay, onStep, onSeek, onSeekTime, isTimeMode, safeDuration, max]);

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
      ref={containerRef}
      aria-label={t('timeline.playbackControls')}
      data-testid='timeline-slider'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-[38px] left-0 right-0 z-[86] flex h-[80px] w-full select-none flex-col justify-center gap-1.5 border-t border-white/[0.08] bg-[var(--starbloom-bg,rgba(13,14,18,0.92))] px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.35)] backdrop-blur-[16px]'>
      {/* Row 1: Commit info & metadata (left) | Legend, Counter & Speed (right) */}
      <div className='flex items-center justify-between gap-3 min-w-0'>
        <div className='flex items-center gap-2 min-w-0 flex-1 overflow-hidden'>
          <span
            title={statusLabel}
            aria-label={statusLabel}
            className={cn(
              'h-2 w-2 flex-shrink-0 rounded-full',
              scanStatus === 'error' && 'bg-red-400 shadow-[0_0_8px_#f87171]',
              scanStatus === 'loading' && 'bg-purple-400 shadow-[0_0_8px_#c084fc] animate-pulse',
              (scanStatus === 'ready' || scanStatus === 'idle') && 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
            )}
          />

          {currentCommit ? (
            <>
              <code className='flex-shrink-0 rounded border border-purple-400/35 bg-purple-400/[0.15] px-1.5 py-0.5 font-mono text-[0.66rem] font-bold text-purple-200'>
                {currentCommit.shortSha}
              </code>
              <span
                title={currentCommit.authorName}
                className='flex-shrink-0 text-[0.74rem] font-semibold text-amber-300/90'>
                {formatCommitAuthors(currentCommit.authorName)}
              </span>
              <span className='text-slate-500 font-normal flex-shrink-0' aria-hidden='true'>
                ·
              </span>
              <h2
                title={currentCommit.message}
                className='m-0 min-w-0 truncate whitespace-nowrap text-[0.78rem] font-medium text-slate-100 max-w-[45vw]'>
                {currentCommit.message || t('timeline.untitled')}
              </h2>
            </>
          ) : (
            <h2 className='m-0 truncate whitespace-nowrap text-[0.78rem] font-semibold text-slate-300'>
              {t('timeline.noCommitSelected')}
            </h2>
          )}
        </div>

        <div className='flex items-center gap-2.5 flex-shrink-0'>
          {/* Gource Laser Action Legend */}
          <div
            className='hidden md:flex items-center gap-2 text-[0.64rem] font-medium text-slate-400'
            aria-hidden='true'>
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

          <span className='rounded border border-purple-400/25 bg-purple-400/[0.12] px-1.5 py-0.5 font-mono text-[0.64rem] font-semibold text-purple-200'>
            {totalCount > 0 ? `${currentIndex + 1} / ${totalCount}` : '0 / 0'}
          </span>

          {range && onRangeChange && <TimelineRangePopover range={range} onChange={onRangeChange} />}

          <select
            value={speed}
            onChange={(e) => onSpeedChange(Number(e.target.value) as TimelineSpeed)}
            aria-label={t('timeline.playbackSpeed')}
            title={t('timeline.playbackSpeed')}
            className='h-[24px] cursor-pointer rounded border border-white/15 bg-white/[0.06] px-1.5 text-[0.68rem] font-semibold text-slate-300 outline-none transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400'>
            {TIMELINE_SPEEDS.map((s) => (
              <option key={s} value={s} className='bg-slate-900 text-white'>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Transport Buttons + Full-Width Slider */}
      <div className='flex items-center gap-2.5'>
        <div className='flex items-center gap-1 flex-shrink-0'>
          <button
            type='button'
            onClick={() => (isTimeMode && onSeekTime ? onSeekTime(0) : onSeek(0))}
            disabled={isTimeMode ? totalCount <= 1 || (currentIndex <= 0 && safeElapsed <= 0) : currentIndex <= 0}
            title={t('timeline.oldestTitle')}
            aria-label={t('timeline.oldest')}
            className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[11px] text-slate-300 transition-all hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-35 active:scale-95'>
            <DoubleChevronSvg direction='left' withBar />
          </button>

          <button
            type='button'
            onClick={() => onStep(-1)}
            disabled={currentIndex <= 0}
            title={t('timeline.prevCommitTitle')}
            aria-label={t('timeline.prevCommit')}
            className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[11px] text-slate-300 transition-all hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-35 active:scale-95'>
            <DoubleChevronSvg direction='left' />
          </button>

          <button
            type='button'
            onClick={onTogglePlay}
            title={isPlaying ? t('timeline.pauseTitle') : t('timeline.playTitle')}
            aria-label={isPlaying ? t('timeline.pause') : t('timeline.play')}
            className='inline-flex h-[26px] w-[30px] cursor-pointer items-center justify-center rounded border border-purple-400/55 bg-purple-500/[0.25] text-[11px] text-purple-200 transition-all hover:border-purple-400/80 hover:bg-purple-500/[0.4] hover:text-white active:scale-95'>
            <PlayPauseSvg isPlaying={isPlaying} />
          </button>

          <button
            type='button'
            onClick={() => onStep(1)}
            disabled={currentIndex >= max}
            title={t('timeline.nextCommitTitle')}
            aria-label={t('timeline.nextCommit')}
            className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[11px] text-slate-300 transition-all hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-35 active:scale-95'>
            <DoubleChevronSvg direction='right' />
          </button>

          <button
            type='button'
            onClick={() => (isTimeMode && onSeekTime ? onSeekTime(safeDuration) : onSeek(max))}
            disabled={
              isTimeMode
                ? totalCount <= 1 || (currentIndex >= max && safeElapsed >= safeDuration - 0.05)
                : currentIndex >= max
            }
            title={t('timeline.latestTitle')}
            aria-label={t('timeline.latest')}
            className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[11px] text-slate-300 transition-all hover:border-purple-400/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-35 active:scale-95'>
            <DoubleChevronSvg direction='right' withBar />
          </button>
        </div>

        <div className='flex items-center gap-2 flex-1 min-w-0'>
          {isTimeMode ? (
            <input
              type='text'
              inputMode='numeric'
              maxLength={8}
              placeholder='0:00'
              data-testid='timeline-elapsed-input'
              aria-label={t('timeline.elapsedAria')}
              value={elapsedDraft !== null ? elapsedDraft : formatTimecode(safeElapsed)}
              onFocus={(e) => {
                onPause?.();
                setElapsedDraft(formatTimecode(safeElapsed));
                e.currentTarget.select();
              }}
              onChange={(e) => setElapsedDraft(maskTimecodeInput(e.target.value))}
              onBlur={() => {
                if (skipElapsedBlurRef.current) {
                  skipElapsedBlurRef.current = false;
                  return;
                }
                commitElapsedDraft();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  skipElapsedBlurRef.current = true;
                  commitElapsedDraft();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  skipElapsedBlurRef.current = true;
                  setElapsedDraft(null);
                  e.currentTarget.blur();
                }
              }}
              disabled={totalCount <= 0}
              className='w-[68px] flex-shrink-0 rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-center font-mono text-[0.66rem] font-semibold tabular-nums text-slate-200 outline-none transition-colors hover:border-purple-400/50 focus:border-purple-400/80 focus:bg-white/[0.1] focus:text-white disabled:opacity-40'
            />
          ) : (
            oldestDate && (
              <span
                className='hidden sm:inline-block text-[0.62rem] tabular-nums font-mono text-slate-500 flex-shrink-0'
                aria-hidden='true'>
                {formatDate(oldestDate, locale)}
              </span>
            )
          )}

          <input
            ref={rangeRef}
            type='range'
            min={0}
            max={isTimeMode ? safeDuration : max}
            step={isTimeMode ? 0.1 : 1}
            value={isTimeMode ? safeElapsed : currentIndex}
            onChange={(e) => {
              const nextVal = Number(e.target.value);
              if (isTimeMode && onSeekTime) {
                onSeekTime(nextVal);
              } else {
                onSeek(nextVal);
              }
            }}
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
            className='h-1.5 w-full cursor-pointer appearance-none rounded-[3px] outline-none bg-[linear-gradient(to_right,#a78bfa_0%,#c084fc_var(--progress,0%),var(--starbloom-slider-track,rgba(255,255,255,0.15))_var(--progress,0%),var(--starbloom-slider-track,rgba(255,255,255,0.15))_100%)] transition-[background] duration-100 disabled:cursor-default disabled:opacity-40 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-purple-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(167,139,250,0.8)] [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-purple-400 [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(167,139,250,0.8)]'
          />

          {isTimeMode ? (
            <input
              type='text'
              inputMode='numeric'
              maxLength={8}
              placeholder='5:00'
              data-testid='timeline-remaining-input'
              aria-label={t('timeline.remainingDurationAria')}
              title={t('timeline.remainingDurationAria')}
              value={durationDraft !== null ? durationDraft : formatTimecode(remainingSec, { negative: true })}
              onFocus={(e) => {
                onPause?.();
                setDurationDraft(formatTimecode(safeDuration));
                e.currentTarget.select();
              }}
              onChange={(e) => setDurationDraft(maskTimecodeInput(e.target.value))}
              onBlur={() => {
                if (skipDurationBlurRef.current) {
                  skipDurationBlurRef.current = false;
                  return;
                }
                commitDurationDraft();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  skipDurationBlurRef.current = true;
                  commitDurationDraft();
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  skipDurationBlurRef.current = true;
                  setDurationDraft(null);
                  e.currentTarget.blur();
                }
              }}
              disabled={totalCount <= 0}
              className='w-[74px] flex-shrink-0 rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-center font-mono text-[0.66rem] font-semibold tabular-nums text-slate-200 outline-none transition-colors hover:border-purple-400/50 focus:border-purple-400/80 focus:bg-white/[0.1] focus:text-white disabled:opacity-40'
            />
          ) : (
            newestDate && (
              <span
                className='hidden sm:inline-block text-[0.62rem] tabular-nums font-mono text-slate-500 flex-shrink-0'
                aria-hidden='true'>
                {formatDate(newestDate, locale)}
              </span>
            )
          )}
        </div>
      </div>
    </section>
  );
}

export default TimelineSlider;
