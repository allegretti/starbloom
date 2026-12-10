import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GetStaticProps } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback } from '@/hooks/useTimeline';
import { filterCommits, listAuthors, type TimelineFilter, type TimelineScanDetail } from '@/lib/timelineTypes';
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
  const [filter, setFilter] = useState<TimelineFilter>({ author: null, query: '' });
  const [scanStatus, setScanStatus] = useState<'loading' | 'ready' | 'error' | 'idle'>('idle');
  const [readySha, setReadySha] = useState<string | null>(null);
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
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setIsHistoryOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isHistoryOpen) {
        e.preventDefault();
        setIsHistoryOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHistoryOpen]);

  const { commits, loading, error, isGit } = useTimeline(ref);

  const authors = useMemo(() => listAuthors(commits), [commits]);
  const filteredCommits = useMemo(() => filterCommits(commits, filter), [commits, filter]);

  // Determine which index in filteredCommits corresponds to readySha
  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = filteredCommits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, filteredCommits]);

  const { index, setIndex, step, isPlaying, setIsPlaying, togglePlay, speed, setSpeed } = useTimelinePlayback(
    filteredCommits.length,
    readyIndex,
    true,
  );

  const activeCommit = filteredCommits[index] ?? null;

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
    const justFinished =
      wasPlayingRef.current && !isPlaying && filteredCommits.length > 0 && index >= filteredCommits.length - 1;
    wasPlayingRef.current = isPlaying;
    if (!justFinished) return;

    cancelPendingAutoFit();
    const delayMs = Math.max(1200, Math.round(1800 / speed));
    pendingAutoFitRef.current = setTimeout(() => {
      pendingAutoFitRef.current = null;
      emit('starbloom:fitcamera', { slow: true });
    }, delayMs);
    return cancelPendingAutoFit;
  }, [isPlaying, index, filteredCommits.length, speed]);

  // Broadcast the selected commit to the 3D canvas
  useEffect(() => {
    if (activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        nextSha: filteredCommits[index + 1]?.sha,
        speed,
      });
    }
  }, [activeCommit, filteredCommits, index, speed]);

  // Respond when canvas asks for the current commit (e.g. on fresh mount)
  useStarBloomEvent('starbloom:timelinerequest', () => {
    if (activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        nextSha: filteredCommits[index + 1]?.sha,
        speed,
      });
    }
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
    setIsPlaying(false);
    const idx = filteredCommits.findIndex((c) => c.sha === sha);
    if (idx >= 0) setIndex(idx);
  };

  const handleSeek = (seekIndex: number) => {
    setIsPlaying(false);
    setIndex(seekIndex);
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
        onTogglePlay={togglePlay}
        onStep={step}
        onSeek={handleSeek}
        onSpeedChange={setSpeed}
        oldestDate={oldestDate}
        newestDate={newestDate}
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
