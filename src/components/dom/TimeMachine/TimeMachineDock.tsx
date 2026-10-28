import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback, TIMELINE_SPEEDS, TimelineSpeed } from '@/hooks/useTimeline';
import { getAuthorColor, getAuthorInitials } from '@/lib/authorColorMap';
import {
  DockContainer,
  DockHeader,
  TitleGroup,
  AmberIndicator,
  TitleLabel,
  CounterBadge,
  HeaderActions,
  SpeedSelect,
  ReturnButton,
  CommitCard,
  CommitMain,
  AuthorAvatar,
  CommitInfo,
  CommitMessageText,
  CommitMeta,
  ShaBadge,
  ScanStatusChip,
  TransportRow,
  TransportButtonGroup,
  TransportBtn,
  SliderTrackWrapper,
  SliderRange,
  DateLabelsRow,
} from './TimeMachineDock.style';
import type { TimeMachineCommitDetail, TimeMachineScanDetail, TimeMachineToggleDetail } from './types';
import { useTranslation } from '@/i18n/I18nContext';
import type { Locale } from '@/i18n';

function formatDate(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function TimeMachineDock() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [ref, setRef] = useState<string>('HEAD');
  const [scanStatus, setScanStatus] = useState<'loading' | 'ready' | 'error' | 'idle'>('idle');
  const [readySha, setReadySha] = useState<string | null>(null);

  const rangeRef = useRef<HTMLInputElement | null>(null);

  // Sync ref with router query or git branch events
  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setRef(detail.ref === 'WORKTREE' ? 'HEAD' : detail.ref);
    };
    window.addEventListener('grove:branchchange', handler);
    return () => window.removeEventListener('grove:branchchange', handler);
  }, []);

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
  useEffect(() => {
    const handleToggle = (e: Event) => {
      const detail = (e as CustomEvent<TimeMachineToggleDetail>).detail;
      if (detail?.active !== undefined) {
        setIsOpen(detail.active);
      } else {
        setIsOpen((prev) => !prev);
      }
    };

    const handleScanStatus = (e: Event) => {
      const detail = (e as CustomEvent<TimeMachineScanDetail>).detail;
      if (detail) {
        setScanStatus(detail.status);
        if (detail.status === 'ready') {
          setReadySha(detail.sha);
        }
      }
    };

    window.addEventListener('grove:timemachinetoggle', handleToggle);
    window.addEventListener('grove:timemachinescan', handleScanStatus);

    return () => {
      window.removeEventListener('grove:timemachinetoggle', handleToggle);
      window.removeEventListener('grove:timemachinescan', handleScanStatus);
    };
  }, []);

  // Broadcast the selected commit to 3D canvas when active
  useEffect(() => {
    if (isOpen && activeCommit) {
      window.dispatchEvent(
        new CustomEvent<TimeMachineCommitDetail>('grove:timemachinecommit', {
          detail: {
            sha: activeCommit.sha,
            authorName: activeCommit.authorName,
            authorEmail: activeCommit.authorEmail,
            message: activeCommit.message,
            date: activeCommit.date,
          },
        }),
      );
    }
  }, [isOpen, activeCommit]);

  // Handle closing/returning to current working tree
  const handleClose = () => {
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent('grove:timemachineexit'));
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

  if (!isOpen) return null;

  const oldestDate = commits[0]?.date;
  const newestDate = commits[commits.length - 1]?.date;
  const authorColor = getAuthorColor(activeCommit?.authorName);
  const authorInitials = getAuthorInitials(activeCommit?.authorName);

  return (
    <DockContainer data-testid='timemachine-dock'>
      <DockHeader>
        <TitleGroup>
          <AmberIndicator />
          <TitleLabel>{t('timeMachine.title')}</TitleLabel>
          <CounterBadge>
            {commits.length > 0
              ? `${index + 1} / ${commits.length}`
              : loading
                ? t('timeMachine.loading')
                : t('timeMachine.zeroCommits')}
          </CounterBadge>
        </TitleGroup>

        <HeaderActions>
          <SpeedSelect
            aria-label={t('timeMachine.playbackSpeed')}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value) as TimelineSpeed)}
          >
            {TIMELINE_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </SpeedSelect>

          <ReturnButton
            type='button'
            onClick={handleClose}
            title={t('timeMachine.returnTitle')}
            aria-label={t('timeMachine.returnAria')}
            data-testid='timemachine-exit-button'
          >
            {t('timeMachine.present')}
          </ReturnButton>
        </HeaderActions>
      </DockHeader>

      <CommitCard>
        <CommitMain>
          <AuthorAvatar $color={authorColor} title={activeCommit?.authorName}>
            {authorInitials}
          </AuthorAvatar>
          <CommitInfo>
            <CommitMessageText title={activeCommit?.message}>
              {activeCommit?.message || (loading ? t('timeMachine.loadingCommits') : t('timeMachine.noCommit'))}
            </CommitMessageText>
            <CommitMeta>
              {activeCommit && <ShaBadge>{activeCommit.shortSha}</ShaBadge>}
              <span>{activeCommit?.authorName}</span>
              {activeCommit?.date && <span>• {formatDate(activeCommit.date, locale)}</span>}
            </CommitMeta>
          </CommitInfo>
        </CommitMain>

        <ScanStatusChip $status={scanStatus} data-testid='timemachine-scan-status'>
          {scanStatus === 'loading'
            ? t('timeMachine.scanning')
            : scanStatus === 'ready'
              ? t('timeMachine.rendered')
              : scanStatus === 'error'
                ? t('timeMachine.scanError')
                : scanStatus}
        </ScanStatusChip>
      </CommitCard>

      <TransportRow>
        <TransportButtonGroup>
          <TransportBtn
            type='button'
            onClick={() => setIndex(0)}
            disabled={index <= 0}
            title={t('timeMachine.oldestTitle')}
            aria-label={t('timeMachine.oldest')}
          >
            |◀
          </TransportBtn>
          <TransportBtn
            type='button'
            onClick={() => step(-1)}
            disabled={index <= 0}
            title={t('timeMachine.stepBackTitle')}
            aria-label={t('timeMachine.stepBack')}
            data-testid='timemachine-step-back'
          >
            ◀
          </TransportBtn>
          <TransportBtn
            type='button'
            $primary
            onClick={togglePlay}
            title={isPlaying ? t('timeMachine.pauseTitle') : t('timeMachine.playTitle')}
            aria-label={isPlaying ? t('timeline.pause') : t('timeline.play')}
            data-testid='timemachine-play-button'
          >
            {isPlaying ? '⏸' : '▶'}
          </TransportBtn>
          <TransportBtn
            type='button'
            onClick={() => step(1)}
            disabled={index >= max}
            title={t('timeMachine.stepForwardTitle')}
            aria-label={t('timeMachine.stepForward')}
            data-testid='timemachine-step-forward'
          >
            ▶
          </TransportBtn>
          <TransportBtn
            type='button'
            onClick={() => setIndex(max)}
            disabled={index >= max}
            title={t('timeMachine.latestTitle')}
            aria-label={t('timeMachine.latest')}
          >
            ▶|
          </TransportBtn>
        </TransportButtonGroup>

        <SliderTrackWrapper>
          <SliderRange
            ref={rangeRef}
            type='range'
            min={0}
            max={max}
            value={index}
            aria-label={t('timeMachine.scrubber')}
            onChange={(e) => setIndex(Number(e.target.value))}
            data-testid='timemachine-range'
          />
          <DateLabelsRow>
            <span>{formatDate(oldestDate, locale)}</span>
            <span>{formatDate(newestDate, locale)}</span>
          </DateLabelsRow>
        </SliderTrackWrapper>
      </TransportRow>
    </DockContainer>
  );
}
