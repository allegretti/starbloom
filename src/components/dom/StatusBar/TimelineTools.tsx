import React from 'react';
import { ShortcutKbd } from './ShortcutKbd';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import type { TimelinePlaybackMode } from '@/lib/timelineSchedule';
import { cn } from '@/lib/cn';

export interface TimelineToolsProps {
  isTimelineHistoryOpen: boolean;
  showTimelineAvatar: boolean;
  proportionalSizing: boolean;
  timelineMode?: TimelinePlaybackMode;
  onToggleAvatar: () => void;
  onToggleProportionalSizing: () => void;
  onToggleTimelineMode?: () => void;
}

/**
 * Center StatusBar controls displayed on `/timeline` (Time/Commits mode switch, History drawer, author avatar toggle, proportional sizing).
 */
export function TimelineTools({
  isTimelineHistoryOpen,
  showTimelineAvatar,
  proportionalSizing,
  timelineMode = 'time',
  onToggleAvatar,
  onToggleProportionalSizing,
  onToggleTimelineMode,
}: TimelineToolsProps) {
  const { t } = useTranslation();

  return (
    <div className='flex items-center gap-2'>
      {onToggleTimelineMode && (
        <div className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
          <button
            type='button'
            data-testid='timeline-mode-toggle'
            onClick={onToggleTimelineMode}
            aria-pressed={timelineMode === 'time'}
            title={
              timelineMode === 'time' ? t('status.timelineModeSwitchToCommits') : t('status.timelineModeSwitchToTime')
            }
            className={cn(
              'inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-1',
              timelineMode === 'time'
                ? 'border-purple-400/50 bg-purple-500/20 text-purple-200 shadow-[0_0_10px_rgba(192,132,252,0.35)] hover:bg-purple-500/30'
                : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-purple-400/40 hover:bg-purple-500/15 hover:text-white',
            )}>
            {timelineMode === 'time' ? (
              <svg
                width='13'
                height='13'
                viewBox='0 0 16 16'
                fill='none'
                stroke='currentColor'
                strokeWidth='1.6'
                aria-hidden='true'>
                <circle cx='8' cy='8' r='5.8' />
                <path d='M8 4.6v3.4l2.3 1.4' strokeLinecap='round' strokeLinejoin='round' />
              </svg>
            ) : (
              <svg
                width='13'
                height='13'
                viewBox='0 0 16 16'
                fill='none'
                stroke='currentColor'
                strokeWidth='1.6'
                aria-hidden='true'>
                <circle cx='8' cy='8' r='2.5' />
                <path d='M2 8h3.5M10.5 8H14' strokeLinecap='round' />
              </svg>
            )}
            <span>{timelineMode === 'time' ? t('status.timelineModeTime') : t('status.timelineModeCommits')}</span>
          </button>
        </div>
      )}
      <div
        aria-label={t('timeline.commitHistory')}
        className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
        <button
          type='button'
          onClick={() => emit('starbloom:timelinehistorytoggle')}
          title={isTimelineHistoryOpen ? t('timeline.historyCloseTitle') : t('timeline.historyOpenTitle')}
          aria-label={t('timeline.historyOpenTitle')}
          data-testid='timeline-history-toggle'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-1',
            isTimelineHistoryOpen
              ? 'border-purple-400/50 bg-purple-500/20 text-purple-200 shadow-[0_0_10px_rgba(192,132,252,0.45)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-purple-400/40 hover:bg-purple-500/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='12' cy='12' r='10' />
            <polyline points='12 6 12 12 16 14' />
          </svg>
          <span>{t('status.history')}</span>
          <ShortcutKbd>H</ShortcutKbd>
        </button>

        <button
          type='button'
          onClick={onToggleAvatar}
          title={showTimelineAvatar ? t('status.authorAvatarHide') : t('status.authorAvatarShow')}
          aria-label={t('timeline.authorAvatarToggle')}
          data-testid='timeline-avatar-toggle'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-1',
            showTimelineAvatar
              ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-slate-200',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' />
            <circle cx='12' cy='7' r='4' />
          </svg>
          <span>{t('status.authorAvatar')}</span>
        </button>
      </div>

      <button
        type='button'
        onClick={onToggleProportionalSizing}
        title={proportionalSizing ? t('status.proportionalSizingDisable') : t('status.proportionalSizingEnable')}
        aria-label={proportionalSizing ? t('status.proportionalSizingDisable') : t('status.proportionalSizingEnable')}
        data-testid='proportional-sizing-button'
        className={cn(
          'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-1',
          proportionalSizing
            ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.45)]'
            : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white',
        )}>
        <svg
          width='13'
          height='13'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'>
          <circle cx='7' cy='12' r='3' />
          <circle cx='16' cy='12' r='5' />
        </svg>
        <span>{t('status.proportionalSizing')}</span>
      </button>
    </div>
  );
}
