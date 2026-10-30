import React, { useEffect } from 'react';
import type { TourWaypoint } from '@/components/canvas/PresentationMode';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface PresentationHudProps {
  waypoint: TourWaypoint | null;
  index: number;
  total: number;
  isPaused: boolean;
  onTogglePause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onJump?: (index: number) => void;
  onClose: () => void;
}

export function PresentationHud({
  waypoint,
  index,
  total,
  isPaused,
  onTogglePause,
  onNext,
  onPrev,
  onJump,
  onClose,
}: PresentationHudProps) {
  const { t } = useTranslation();

  // Keyboard navigation for HUD: Space = pause/resume, ArrowRight = next, ArrowLeft = prev, Escape = stop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePause, onNext, onPrev, onClose]);

  const label = waypoint?.label || t('presentation.overview');
  const desc = waypoint?.description || t('presentation.navigating');

  return (
    <div
      data-testid='presentation-hud'
      role='region'
      aria-label={t('presentation.regionAria')}
      className='fixed left-1/2 top-[72px] z-[95] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-5 whitespace-nowrap rounded-full border border-indigo-400/35 bg-slate-900/90 px-4 py-2 font-compact text-slate-50 shadow-[0_10px_30px_rgba(0,0,0,0.6),0_0_20px_rgba(99,102,241,0.25)] backdrop-blur-[16px] select-none animate-slide-down'
    >
      <div className='flex items-center gap-2'>
        <span
          aria-hidden='true'
          className='h-2 w-2 flex-shrink-0 rounded-full bg-indigo-400 shadow-[0_0_12px_rgba(129,140,248,0.7)] animate-pulse'
        />
        <svg
          width='14'
          height='14'
          viewBox='0 0 24 24'
          fill='none'
          stroke='#818cf8'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <path d='M23 7l-7 5 7 5V7z' />
          <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
        </svg>
      </div>

      <div className='flex flex-col gap-px'>
        <div className='flex items-center gap-[0.45rem] text-[0.82rem] font-semibold text-slate-100'>
          <span>{label}</span>
          <span className='counter rounded border border-indigo-400/25 bg-indigo-400/[0.14] px-[5px] py-px font-mono text-[0.7rem] font-medium text-indigo-400'>
            {index + 1} / {total}
          </span>
        </div>
        <div className='max-w-[260px] truncate text-[0.7rem] text-slate-400 max-md:hidden'>{desc}</div>
      </div>

      {total > 1 && (
        <div
          aria-label={t('presentation.stepIndicator')}
          className='flex items-center gap-[0.35rem] max-[600px]:hidden'
        >
          {Array.from({ length: total }).map((_, i) => (
            <button
              key={`dot-${i}`}
              type='button'
              onClick={() => onJump?.(i)}
              title={t('presentation.jump', { index: i + 1 })}
              aria-label={t('presentation.jump', { index: i + 1 })}
              className={cn(
                'h-1.5 cursor-pointer rounded-full border-none p-0 transition-all duration-200',
                i === index ? 'w-4 bg-indigo-400 shadow-[0_0_8px_#818cf8]' : 'w-1.5 bg-white/[0.22] hover:bg-white/50',
              )}
            />
          ))}
        </div>
      )}

      <div className='flex items-center gap-[0.3rem] border-l border-white/12 pl-[0.65rem]'>
        <button
          type='button'
          onClick={onPrev}
          title={t('presentation.prevTitle')}
          aria-label={t('presentation.prev')}
          className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.08] p-0 text-slate-100 transition-all duration-150 hover:scale-105 hover:bg-indigo-400/[0.35] hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-1 focus-visible:outline-indigo-400 focus-visible:outline-offset-1'
        >
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <polyline points='15 18 9 12 15 6' />
          </svg>
        </button>

        <button
          type='button'
          onClick={onTogglePause}
          title={isPaused ? t('presentation.resumeTitle') : t('presentation.pauseTitle')}
          aria-label={isPaused ? t('presentation.resume') : t('presentation.pause')}
          data-testid='presentation-pause-button'
          className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full border border-indigo-400/40 bg-indigo-400/20 p-0 text-slate-100 transition-all duration-150 hover:scale-105 hover:bg-indigo-400/[0.35] hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-1 focus-visible:outline-indigo-400 focus-visible:outline-offset-1'
        >
          {isPaused ? (
            <svg width='11' height='11' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <polygon points='5 3 19 12 5 21 5 3' />
            </svg>
          ) : (
            <svg width='11' height='11' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <rect x='6' y='4' width='4' height='16' />
              <rect x='14' y='4' width='4' height='16' />
            </svg>
          )}
        </button>

        <button
          type='button'
          onClick={onNext}
          title={t('presentation.nextTitle')}
          aria-label={t('presentation.next')}
          className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.08] p-0 text-slate-100 transition-all duration-150 hover:scale-105 hover:bg-indigo-400/[0.35] hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-1 focus-visible:outline-indigo-400 focus-visible:outline-offset-1'
        >
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <polyline points='9 18 15 12 9 6' />
          </svg>
        </button>

        <button
          type='button'
          onClick={onClose}
          title={t('presentation.exitTitle')}
          aria-label={t('presentation.exit')}
          data-testid='presentation-close-button'
          className='inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full border border-red-500/35 bg-red-500/[0.16] p-0 text-red-300 transition-all duration-150 hover:scale-105 hover:bg-red-500/30 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-1 focus-visible:outline-indigo-400 focus-visible:outline-offset-1'
        >
          <svg
            width='11'
            height='11'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <line x1='18' y1='6' x2='6' y2='18' />
            <line x1='6' y1='6' x2='18' y2='18' />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default PresentationHud;
