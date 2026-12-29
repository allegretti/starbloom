import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GetStaticProps } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  TIMELINE_STEP_MS,
  useTimeline,
  useTimelinePlayback,
  useTimelineTimePlayback,
  type TimelineSpeed,
} from '@/hooks/useTimeline';
import {
  AVATAR_UPCOMING_LOOKAHEAD,
  filterCommits,
  listAuthors,
  type TimelineFilter,
  type TimelineScanDetail,
} from '@/lib/timelineTypes';
import { EMPTY_TIMELINE_RANGE, sliceCommitsByRange, type TimelineRangeState } from '@/lib/timelineRange';
import { buildTimelineSchedule, computeDefaultTimelineDuration } from '@/lib/timelineSchedule';
import { useSettings } from '@/context/SettingsContext';
import CommitList from '@/components/dom/Timeline/CommitList';
import TimelineSlider from '@/components/dom/Timeline/TimelineSlider';
import CommitDateBadge from '@/components/dom/Timeline/CommitDateBadge';
import TimelineTree from '@/components/canvas/TimelineTree';
import InspectorSidebar, { InspectorItem } from '@/components/dom/InspectorSidebar';
import { TimelineIcon } from '@/components/dom/NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { useInspectorPanel } from '@/hooks/useInspectorPanel';
import { TechConfig } from '@/config/techIcons';

interface PageProps {
  title: string;
}

export default function TimelinePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [ref, setRef] = useState<string>('HEAD');
  const [filter, setFilter] = useState<TimelineFilter>({ author: null, excludedAuthors: [], query: '' });
  const [scanStatus, setScanStatus] = useState<'loading' | 'ready' | 'error' | 'idle'>('idle');
  const [readySha, setReadySha] = useState<string | null>(null);
  const [preparingBaseline, setPreparingBaseline] = useState(false);

  useStarBloomEvent<{ preparing?: boolean }>('starbloom:timelinebaseline', (detail) => {
    setPreparingBaseline(Boolean(detail?.preparing));
  });
  const {
    item: inspectorItem,
    exiting: inspectorExiting,
    open: openInspector,
    close: closeInspector,
  } = useInspectorPanel();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Sync ref with router query or git branch events
  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) setRef(detail.ref === 'WORKTREE' ? 'HEAD' : detail.ref);
  });

  // Toggle history sidebar from StatusBar or keyboard
  useStarBloomEvent<{ open?: boolean }>('starbloom:timelinehistorytoggle', (detail) => {
    setIsHistoryOpen((prev) => (detail?.open !== undefined ? detail.open : !prev));
  });

  useEffect(() => {
    emit('starbloom:timelinehistorystate', { open: isHistoryOpen });
  }, [isHistoryOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target?.tagName) || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape' && isHistoryOpen) {
        e.preventDefault();
        setIsHistoryOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHistoryOpen]);

  const { commits, loading, error, isGit } = useTimeline(ref);

  const authors = useMemo(() => listAuthors(commits), [commits]);
  const [range, setRange] = useState<TimelineRangeState>(() => ({ ...EMPTY_TIMELINE_RANGE }));
  const { settings, updateMultiple } = useSettings();
  const mode = settings.timelineMode;
  const isTimeMode = mode === 'time';
  const [restartNonce, setRestartNonce] = useState(0);

  const rangedCommits = useMemo(() => sliceCommitsByRange(commits, range), [commits, range]);
  const filteredCommits = useMemo(() => filterCommits(rangedCommits, filter), [rangedCommits, filter]);

  // Persist active Timeline range/filter for Video Studio WYSIWYG inheritance
  useEffect(() => {
    try {
      sessionStorage.setItem('starbloom:timeline-state', JSON.stringify({ range, filter }));
    } catch {
      // Ignore storage errors in private/sandbox contexts
    }
  }, [range, filter]);
  const effectiveDurationSec = settings.timelineDurationAuto
    ? computeDefaultTimelineDuration(filteredCommits.length)
    : settings.timelineDurationSec;

  const schedule = useMemo(
    () =>
      buildTimelineSchedule(filteredCommits, {
        durationSec: effectiveDurationSec,
        pacing: settings.timelineTimePacing,
        idleSkip: settings.timelineIdleSkip,
        idleSkipHours: settings.timelineIdleSkipHours,
      }),
    [
      filteredCommits,
      effectiveDurationSec,
      settings.timelineTimePacing,
      settings.timelineIdleSkip,
      settings.timelineIdleSkipHours,
    ],
  );

  // Determine which index in filteredCommits corresponds to readySha
  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = filteredCommits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, filteredCommits]);

  const commitPlayback = useTimelinePlayback(filteredCommits.length, !isTimeMode ? readyIndex : null, !isTimeMode);
  const timePlayback = useTimelineTimePlayback(schedule, isTimeMode ? readySha : null, isTimeMode);

  const {
    index: commitIndex,
    setIndex: setCommitIndex,
    step: stepCommit,
    isPlaying: commitPlaying,
    setIsPlaying: setCommitPlaying,
    togglePlay: toggleCommitPlay,
    speed: commitSpeed,
    setSpeed: setCommitSpeed,
  } = commitPlayback;
  const {
    elapsedSec,
    setElapsedSec,
    bucketIndex,
    activeBucket,
    isPlaying: timePlaying,
    setIsPlaying: setTimePlaying,
    togglePlay: toggleTimePlay,
    stepBucket,
    seekToCommitIndex,
    speed: timeSpeed,
    setSpeed: setTimeSpeed,
  } = timePlayback;

  const modeSyncRef = useRef({
    commitSpeed,
    timeSpeed,
  });
  modeSyncRef.current = {
    commitSpeed,
    timeSpeed,
  };

  const prevModeRef = useRef(mode);
  useEffect(() => {
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    const snap = modeSyncRef.current;
    lastEmittedWindowRef.current = null;

    if (mode === 'time') {
      setCommitPlaying(false);
      setElapsedSec(0);
      setTimeSpeed(snap.commitSpeed);
      setTimePlaying(true);
    } else {
      setTimePlaying(false);
      setCommitIndex(0);
      setCommitSpeed(snap.timeSpeed);
      setCommitPlaying(true);
    }
  }, [mode, setElapsedSec, setCommitIndex, setCommitPlaying, setCommitSpeed, setTimePlaying, setTimeSpeed]);

  const index = isTimeMode ? (activeBucket?.commitIndex ?? 0) : commitIndex;
  const activeCommit = filteredCommits[index] ?? null;
  const isPlaying = isTimeMode ? timePlaying : commitPlaying;
  const speed = isTimeMode ? timeSpeed : commitSpeed;
  const nextSha = isTimeMode ? schedule.buckets[bucketIndex + 1]?.commit.sha : filteredCommits[commitIndex + 1]?.sha;
  const isAtEnd = isTimeMode
    ? schedule.buckets.length > 0 && elapsedSec >= schedule.durationSec - 0.05
    : filteredCommits.length > 0 && index >= filteredCommits.length - 1;

  const togglePlay = isTimeMode ? toggleTimePlay : toggleCommitPlay;
  const handleTogglePlay = () => {
    if (!isPlaying && isAtEnd) {
      lastEmittedWindowRef.current = null;
      setRestartNonce((n) => n + 1);
    }
    togglePlay();
  };
  const handleStep = isTimeMode ? stepBucket : stepCommit;
  const handleSeekIndex = (idx: number) => {
    if (isTimeMode) seekToCommitIndex(idx);
    else setCommitIndex(idx);
  };
  const handleSpeedChange = (nextSpeed: TimelineSpeed) => {
    setCommitSpeed(nextSpeed);
    setTimeSpeed(nextSpeed);
  };

  // Broadcast current playback speed to the 3D canvas for adaptive laser timings
  useEffect(() => {
    emit('starbloom:timelinespeed', { speed });
  }, [speed]);

  // Broadcast play/pause transitions so 3D timeline camera follow can resume on Play
  useEffect(() => {
    emit('starbloom:timelineplay', { playing: isPlaying });
  }, [isPlaying]);

  // When playback finishes at the final commit, frame the entire project with a slow fit-screen.
  // Cancel if the user manually interacts with the camera before the delayed fit fires.
  const wasPlayingRef = useRef(isPlaying);
  const pendingAutoFitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelPendingAutoFit = () => {
    if (pendingAutoFitRef.current !== null) {
      clearTimeout(pendingAutoFitRef.current);
      pendingAutoFitRef.current = null;
    }
  };

  useStarBloomEvent('starbloom:usercamerainteraction', cancelPendingAutoFit);
  useStarBloomEvent('starbloom:camerapan', cancelPendingAutoFit);
  useStarBloomEvent<{ slow?: boolean }>('starbloom:fitcamera', (detail) => {
    if (!detail?.slow) cancelPendingAutoFit();
  });

  useEffect(() => {
    const justFinished = wasPlayingRef.current && !isPlaying && isAtEnd;
    wasPlayingRef.current = isPlaying;
    if (!justFinished) return;

    cancelPendingAutoFit();
    const delayMs = Math.max(1200, Math.round(1800 / speed));
    pendingAutoFitRef.current = setTimeout(() => {
      pendingAutoFitRef.current = null;
      emit('starbloom:fitcamera', { slow: true });
    }, delayMs);
    return cancelPendingAutoFit;
  }, [isPlaying, isAtEnd, speed]);

  const windowBaselineSha = filteredCommits[0]?.parents[0] ?? null;
  const windowKey = `${ref}|${filteredCommits[0]?.sha ?? ''}|${windowBaselineSha ?? ''}`;
  const lastEmittedWindowRef = useRef<string | null>(null);

  const upcomingAuthors = useMemo(() => {
    const seen = new Set<string>();
    const slice = filteredCommits.slice(index + 1, index + 1 + AVATAR_UPCOMING_LOOKAHEAD);
    for (const commit of slice) {
      const name = commit.authorName?.trim();
      if (name) seen.add(name);
    }
    return Array.from(seen);
  }, [filteredCommits, index]);

  const minBeamDurationSec = useMemo(() => {
    if (isAtEnd || index >= filteredCommits.length - 1) return 0;
    const intervalSec = isTimeMode
      ? (activeBucket ? Math.max(0, activeBucket.endSec - activeBucket.startSec) : 0) / Math.max(0.25, speed)
      : TIMELINE_STEP_MS / 1000 / Math.max(0.25, speed);
    return Math.max(0, intervalSec - 1);
  }, [isAtEnd, index, filteredCommits.length, isTimeMode, activeBucket, speed]);

  // Broadcast the selected commit to the 3D canvas
  useEffect(() => {
    if (!activeCommit) return;
    const isNewWindow = lastEmittedWindowRef.current !== windowKey;
    if (isNewWindow) {
      lastEmittedWindowRef.current = windowKey;
    }
    emit('starbloom:timelinecommit', {
      sha: activeCommit.sha,
      authorName: activeCommit.authorName,
      authorEmail: activeCommit.authorEmail,
      ...(isTimeMode && activeBucket ? { authors: activeBucket.authorInfos } : {}),
      nextSha,
      upcomingAuthors,
      minBeamDurationSec,
      speed,
      ...(isNewWindow ? { baselineSha: windowBaselineSha, resetHistory: true } : {}),
    });
  }, [
    activeCommit,
    isTimeMode,
    activeBucket,
    nextSha,
    upcomingAuthors,
    minBeamDurationSec,
    speed,
    windowKey,
    windowBaselineSha,
    restartNonce,
  ]);

  // Respond when canvas asks for the current commit (e.g. on fresh mount)
  useStarBloomEvent('starbloom:timelinerequest', () => {
    if (!activeCommit) return;
    lastEmittedWindowRef.current = windowKey;
    emit('starbloom:timelinecommit', {
      sha: activeCommit.sha,
      authorName: activeCommit.authorName,
      authorEmail: activeCommit.authorEmail,
      ...(isTimeMode && activeBucket ? { authors: activeBucket.authorInfos } : {}),
      nextSha,
      upcomingAuthors,
      minBeamDurationSec,
      speed,
      baselineSha: windowBaselineSha,
      resetHistory: true,
    });
  });

  // Track scan status emitted by the 3D canvas
  useStarBloomEvent<TimelineScanDetail>('starbloom:timelinescan', (detail) => {
    if (!detail) return;
    if (detail.sha === activeCommit?.sha) {
      setScanStatus(detail.status);
    }
    if (detail.status === 'ready') {
      setReadySha(detail.sha);
    }
  });

  // Inspector sidebar support
  const [scanData, setScanData] = useState<Record<string, TechConfig>>({});

  useStarBloomEvent<unknown>('starbloom:scandata', (raw) => {
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') setScanData(data);
  });

  useStarBloomEvent<InspectorItem>('starbloom:inspect', (detail) => {
    if (detail) openInspector(detail);
  });

  useStarBloomEvent<{ nodeId: string | null }>('starbloom:nodeselect', (detail) => {
    if (detail && detail.nodeId === null) {
      closeInspector();
    }
  });

  const handleInspectorClose = () => {
    closeInspector();
    emit('starbloom:selectnode', { nodeId: null });
    emit('starbloom:nodeselect', { nodeId: null });
  };

  const handleSelectCommit = (sha: string) => {
    setCommitPlaying(false);
    setTimePlaying(false);
    const idx = filteredCommits.findIndex((c) => c.sha === sha);
    if (idx >= 0) handleSeekIndex(idx);
  };

  const handleSeek = (seekIndex: number) => {
    setCommitPlaying(false);
    setTimePlaying(false);
    handleSeekIndex(seekIndex);
  };

  const handleRangeChange = (nextRange: TimelineRangeState) => {
    lastEmittedWindowRef.current = null;
    setRestartNonce((n) => n + 1);
    setReadySha(null);
    setScanStatus('idle');
    setRange(nextRange);
    setCommitIndex(0);
    setElapsedSec(0);
  };

  const handleSetStartSha = (sha: string | null) => {
    handleRangeChange({
      ...range,
      startSha: sha,
      preset: sha || range.endSha || range.since || range.until ? 'custom' : 'all',
    });
  };

  const handleSetEndSha = (sha: string | null) => {
    handleRangeChange({
      ...range,
      endSha: sha,
      preset: range.startSha || sha || range.since || range.until ? 'custom' : 'all',
    });
  };

  const oldestDate = filteredCommits[0]?.date;
  const newestDate = filteredCommits[filteredCommits.length - 1]?.date;

  if (isGit === false) {
    return (
      <div className='absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center pointer-events-auto'>
        <div className='flex max-w-md flex-col items-center gap-4 rounded-2xl border border-white/10 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl'>
          <div className='flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400'>
            <TimelineIcon size={24} />
          </div>
          <div className='flex flex-col gap-1.5'>
            <h2 className='text-lg font-semibold text-white'>{t('timeline.noGitTitle')}</h2>
            <p className='text-sm text-white/60 leading-relaxed'>{t('timeline.noGitDesc')}</p>
          </div>
          <div className='w-full select-all rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-emerald-400'>
            git init &amp;&amp; git add . &amp;&amp; git commit -m &quot;initial commit&quot;
          </div>
          <Link href='/' passHref legacyBehavior>
            <a className='inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'>
              {t('timeline.backToProject')}
            </a>
          </Link>
        </div>
      </div>
    );
  }

  if (isGit && !loading && !error && commits.length === 0) {
    return (
      <div className='absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center pointer-events-auto'>
        <div className='flex max-w-md flex-col items-center gap-4 rounded-2xl border border-white/10 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl'>
          <div className='flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400'>
            <TimelineIcon size={24} />
          </div>
          <div className='flex flex-col gap-1.5'>
            <h2 className='text-lg font-semibold text-white'>{t('timeline.noCommitsTitle')}</h2>
            <p className='text-sm text-white/60 leading-relaxed'>{t('timeline.noCommitsDesc')}</p>
          </div>
          <Link href='/' passHref legacyBehavior>
            <a className='inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'>
              {t('timeline.backToProject')}
            </a>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {((loading && commits.length === 0) || preparingBaseline) && (
        <div
          role='status'
          data-testid={preparingBaseline ? 'timeline-baseline-loader' : 'timeline-loading-indicator'}
          className='pointer-events-none fixed inset-x-0 top-[50px] bottom-[118px] z-[84] flex items-center justify-center'>
          <div className='inline-flex items-center gap-2.5 rounded-full border border-purple-400/35 bg-[rgba(13,14,18,0.9)] px-4 py-2 text-xs font-medium text-purple-100 shadow-2xl backdrop-blur-xl'>
            <span
              aria-hidden='true'
              className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-purple-400/30 border-t-purple-300'
            />
            <span>{preparingBaseline ? t('timeline.preparingBaseline') : t('timeline.loadingHistory')}</span>
          </div>
        </div>
      )}

      {isHistoryOpen && (
        <CommitList
          commits={commits}
          filteredCommits={filteredCommits}
          activeSha={activeCommit?.sha ?? null}
          activeOrderIndex={index}
          onSelectCommit={handleSelectCommit}
          filter={filter}
          onFilterChange={setFilter}
          authors={authors}
          loading={loading}
          error={error}
          startSha={range.startSha}
          endSha={range.endSha}
          onSetStartSha={handleSetStartSha}
          onSetEndSha={handleSetEndSha}
        />
      )}

      <CommitDateBadge dateString={activeCommit?.date} isHistoryOpen={isHistoryOpen} />

      <TimelineSlider
        currentCommit={activeCommit}
        currentIndex={index}
        totalCount={filteredCommits.length}
        scanStatus={scanStatus}
        isPlaying={isPlaying}
        speed={speed}
        onTogglePlay={handleTogglePlay}
        onStep={handleStep}
        onSeek={handleSeek}
        onSpeedChange={handleSpeedChange}
        oldestDate={oldestDate}
        newestDate={newestDate}
        mode={mode}
        elapsedSec={elapsedSec}
        durationSec={schedule.durationSec}
        onSeekTime={(sec) => {
          setTimePlaying(false);
          setElapsedSec(sec);
        }}
        onPause={() => {
          setCommitPlaying(false);
          setTimePlaying(false);
        }}
        onDurationChange={(sec) => {
          lastEmittedWindowRef.current = null;
          setRestartNonce((n) => n + 1);
          updateMultiple({ timelineDurationSec: sec, timelineDurationAuto: false });
          setElapsedSec(0);
          setTimePlaying(true);
        }}
        range={range}
        onRangeChange={handleRangeChange}
      />

      {inspectorItem && (
        <InspectorSidebar
          item={inspectorItem}
          scanData={scanData}
          exiting={inspectorExiting}
          color='orange'
          onClose={handleInspectorClose}
          onSelectScript={(name, command) => openInspector({ type: 'script', name, command })}
        />
      )}
    </>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Timeline — StarBloom' } };
};

TimelinePage.canvas = () => <TimelineTree />;
