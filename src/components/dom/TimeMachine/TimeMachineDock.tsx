import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback, TIMELINE_SPEEDS, TimelineSpeed } from '@/hooks/useTimeline';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import type { TimeMachineCommitDetail, TimeMachineScanDetail, TimeMachineToggleDetail } from './types';
import { useTranslation } from '@/i18n/I18nContext';
import { formatDate } from '@/lib/formatDate';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';

function getStatusChipClasses(status: 'loading' | 'ready' | 'error' | 'idle'): string {
  switch (status) {
    case 'loading':
      return 'border-amber-500/30 bg-amber-500/[0.15] text-amber-400';
    case 'error':
      return 'border-red-500/30 bg-red-500/[0.15] text-red-300';
    case 'ready':
    case 'idle':
    default:
      return 'border-emerald-500/30 bg-emerald-500/[0.15] text-emerald-300';
  }
}

export function TimeMachineDock() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [ref, setRef] = useState<string>('HEAD');
  const [scanStatus, setScanStatus] = useState<'loading' | 'ready' | 'error' | 'idle'>('idle');
  const [readySha, setReadySha] = useState<string | null>(null);

  const dockRef = useRef<HTMLElement | null>(null);
  const rangeRef = useRef<HTMLInputElement | null>(null);

  // Strict native event isolation so dragging scrubber never triggers OrbitControls
  useEffect(() => {
    const dock = dockRef.current;
    const range = rangeRef.current;
    const stopBubble = (e: Event) => e.stopPropagation();

    if (dock) {
      dock.addEventListener('pointerdown', stopBubble);
      dock.addEventListener('mousedown', stopBubble);
      dock.addEventListener('touchstart', stopBubble);
    }
    if (range) {
      range.addEventListener('pointerdown', stopBubble);
      range.addEventListener('mousedown', stopBubble);
      range.addEventListener('touchstart', stopBubble);
    }

    return () => {
      if (dock) {
        dock.removeEventListener('pointerdown', stopBubble);
        dock.removeEventListener('mousedown', stopBubble);
        dock.removeEventListener('touchstart', stopBubble);
      }
      if (range) {
        range.removeEventListener('pointerdown', stopBubble);
        range.removeEventListener('mousedown', stopBubble);
        range.removeEventListener('touchstart', stopBubble);
      }
    };
  }, []);

  // Sync ref with router query or git branch events
  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  useGroveEvent<{ ref?: string }>('grove:branchchange', (detail) => {
    if (detail?.ref) setRef(detail.ref === 'WORKTREE' ? 'HEAD' : detail.ref);
  });

  const { commits, loading } = useTimeline(ref);

  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = commits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, commits]);

  const { index, setIndex, step, isPlaying, togglePlay, speed, setSpeed } = useTimelinePlayback(
    commits.length,
    readyIndex,
  );

  const activeCommit = commits[index] ?? null;

  // Listen to toggle events
  useGroveEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', (detail) => {
    if (detail?.active !== undefined) {
      setIsOpen(detail.active);
    } else {
      setIsOpen((prev) => !prev);
    }
  });

  useGroveEvent<TimeMachineScanDetail>('grove:timemachinescan', (detail) => {
    if (detail) {
      setScanStatus(detail.status);
      if (detail.status === 'ready') {
        setReadySha(detail.sha);
      }
    }
  });

  // Broadcast the selected commit to 3D canvas when active
  useEffect(() => {
    if (isOpen && activeCommit) {
      emit<TimeMachineCommitDetail>('grove:timemachinecommit', {
        sha: activeCommit.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        message: activeCommit.message,
        date: activeCommit.date,
      });
    }
  }, [isOpen, activeCommit]);

  // Handle closing/returning to current working tree
  const handleClose = () => {
    setIsOpen(false);
    emit('grove:timemachineexit');
  };

  // Keyboard navigation when dock is active
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target?.tagName) || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIndex(commits.length - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, togglePlay, step, setIndex, commits.length]);

  // Update native range progress fill
  const max = Math.max(commits.length - 1, 0);
  const progressPercent = max > 0 ? `${(index / max) * 100}%` : '0%';

  useEffect(() => {
    if (rangeRef.current) {
      rangeRef.current.style.setProperty('--progress', progressPercent);
    }
  }, [progressPercent]);

  const [imgError, setImgError] = useState(false);
  const avatarUrl = getAuthorAvatarUrl(activeCommit?.authorEmail, activeCommit?.authorName);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  if (!isOpen || router?.pathname === '/timeline') return null;

  const oldestDate = commits[0]?.date;
  const newestDate = commits[commits.length - 1]?.date;
  const authorColor = getAuthorColor(activeCommit?.authorName);
  const authorInitials = getAuthorInitials(activeCommit?.authorName);

  return (
    <aside
      ref={dockRef}
      data-testid='timemachine-dock'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-[46px] left-1/2 z-[86] flex w-[720px] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col gap-2.5 rounded-[14px] border border-amber-500/35 bg-[rgba(12,16,26,0.92)] p-3 px-4 font-sans select-none shadow-[0_16px_40px_rgba(0,0,0,0.75),0_0_20px_rgba(245,158,11,0.15)] backdrop-blur-[18px] animate-slide-up'
    >
      <div className='flex items-center justify-between gap-3 border-b border-white/[0.08] pb-2'>
        <div className='flex items-center gap-2'>
          <span className='h-[7px] w-[7px] rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b] animate-pulse' />
          <span className='text-[0.72rem] font-bold uppercase tracking-[0.08em] text-amber-400'>
            {t('timeMachine.title')}
          </span>
          <span className='rounded border border-amber-500/25 bg-amber-500/[0.12] px-1.5 py-0.5 font-mono text-[0.64rem] font-semibold text-amber-200'>
            {commits.length > 0
              ? `${index + 1} / ${commits.length}`
              : loading
                ? t('timeMachine.loading')
                : t('timeMachine.zeroCommits')}
          </span>
        </div>

        <div className='flex items-center gap-2'>
          <select
            aria-label={t('timeMachine.playbackSpeed')}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as TimelineSpeed)}
            className='cursor-pointer rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[0.68rem] font-semibold text-slate-300 outline-none transition-colors hover:bg-white/[0.12] hover:text-white'
          >
            {TIMELINE_SPEEDS.map((s) => (
              <option key={s} value={s} className='bg-slate-900 text-white'>
                {s}×
              </option>
            ))}
          </select>

          <button
            type='button'
            onClick={handleClose}
            title={t('timeMachine.returnTitle')}
            aria-label={t('timeMachine.returnAria')}
            data-testid='timemachine-exit-button'
            className='inline-flex cursor-pointer items-center gap-1 rounded-[5px] border border-amber-500/35 bg-amber-500/[0.15] px-2 py-[3px] text-[0.68rem] font-semibold text-amber-100 transition-all duration-150 hover:border-amber-400 hover:bg-amber-500/[0.28] hover:text-white active:scale-[0.96]'
          >
            {t('timeMachine.present')}
          </button>
        </div>
      </div>

      <div className='flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[rgba(18,24,38,0.65)] px-3 py-2'>
        <div className='flex min-w-0 flex-1 items-center gap-2.5'>
          {activeCommit && avatarUrl && !imgError ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatarUrl}
              alt={activeCommit.authorName}
              title={activeCommit.authorName}
              onError={() => setImgError(true)}
              style={{ borderColor: authorColor }}
              className='h-7 w-7 flex-shrink-0 rounded-full border-2 bg-slate-900 object-cover shadow-[0_0_8px_rgba(0,0,0,0.4)]'
            />
          ) : (
            <div
              title={activeCommit?.authorName}
              style={{ backgroundColor: authorColor }}
              className='flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[0.68rem] font-bold text-white shadow-[0_0_6px_rgba(0,0,0,0.4)]'
            >
              {authorInitials}
            </div>
          )}
          <div className='flex min-w-0 flex-col gap-0.5'>
            <div
              title={activeCommit?.message}
              className='truncate whitespace-nowrap text-[0.76rem] font-semibold text-slate-100'
            >
              {activeCommit?.message || (loading ? t('timeMachine.loadingCommits') : t('timeMachine.noCommit'))}
            </div>
            <div className='flex items-center gap-2 text-[0.66rem] text-slate-400'>
              {activeCommit && (
                <span className='rounded border border-sky-400/25 bg-sky-400/[0.15] px-1.5 py-px font-mono text-[0.66rem] font-bold text-sky-400'>
                  {activeCommit.shortSha}
                </span>
              )}
              <span>{activeCommit?.authorName}</span>
              {activeCommit?.date && <span>• {formatDate(activeCommit.date, locale)}</span>}
            </div>
          </div>
        </div>

        <span
          data-testid='timemachine-scan-status'
          className={cn(
            'rounded px-1.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider',
            getStatusChipClasses(scanStatus),
          )}
        >
          {scanStatus === 'loading'
            ? t('timeMachine.scanning')
            : scanStatus === 'ready'
              ? t('timeMachine.rendered')
              : scanStatus === 'error'
                ? t('timeMachine.scanError')
                : scanStatus}
        </span>
      </div>

      <div className='flex items-center gap-3'>
        <div className='flex flex-shrink-0 items-center gap-1'>
          <button
            type='button'
            onClick={() => setIndex(0)}
            disabled={index <= 0}
            title={t('timeMachine.oldestTitle')}
            aria-label={t('timeMachine.oldest')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-amber-500/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            |◀
          </button>
          <button
            type='button'
            onClick={() => step(-1)}
            disabled={index <= 0}
            title={t('timeMachine.stepBackTitle')}
            aria-label={t('timeMachine.stepBack')}
            data-testid='timemachine-step-back'
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-amber-500/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            ◀
          </button>
          <button
            type='button'
            onClick={togglePlay}
            title={isPlaying ? t('timeMachine.pauseTitle') : t('timeMachine.playTitle')}
            aria-label={isPlaying ? t('timeline.pause') : t('timeline.play')}
            data-testid='timemachine-play-button'
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-amber-500/50 bg-amber-500/[0.22] text-xs text-amber-400 transition-all duration-150 hover:border-amber-500/60 hover:bg-amber-500/[0.35] hover:text-white active:scale-[0.92]'
          >
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button
            type='button'
            onClick={() => step(1)}
            disabled={index >= max}
            title={t('timeMachine.stepForwardTitle')}
            aria-label={t('timeMachine.stepForward')}
            data-testid='timemachine-step-forward'
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-amber-500/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
          >
            ▶
          </button>
          <button
            type='button'
            onClick={() => setIndex(max)}
            disabled={index >= max}
            title={t('timeMachine.latestTitle')}
            aria-label={t('timeMachine.latest')}
            className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.05] text-xs text-slate-300 transition-all duration-150 hover:border-amber-500/60 hover:bg-white/[0.12] hover:text-white disabled:pointer-events-none disabled:opacity-40 active:scale-[0.92]'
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
            value={index}
            aria-label={t('timeMachine.scrubber')}
            onChange={(e) => setIndex(Number(e.target.value))}
            data-testid='timemachine-range'
            className='h-1.5 w-full cursor-pointer appearance-none rounded-[3px] outline-none bg-[linear-gradient(to_right,#f59e0b_0%,#fbbf24_var(--progress),rgba(255,255,255,0.15)_var(--progress),rgba(255,255,255,0.15)_100%)] transition-[background] duration-100 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(245,158,11,0.8)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-amber-400 [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(245,158,11,0.8)]'
          />
          <div className='flex justify-between font-mono text-[0.6rem] text-slate-500'>
            <span>{formatDate(oldestDate, locale)}</span>
            <span>{formatDate(newestDate, locale)}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
