import React, { useEffect, useMemo, useState } from 'react';
import { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback } from '@/hooks/useTimeline';
import { filterCommits, listAuthors, type TimelineFilter, type TimelineScanDetail } from '@/lib/timelineTypes';
import CommitList from '@/components/dom/Timeline/CommitList';
import TimelineSlider from '@/components/dom/Timeline/TimelineSlider';
import CommitDateBadge from '@/components/dom/Timeline/CommitDateBadge';
import TimelineTree from '@/components/canvas/TimelineTree';
import InspectorSidebar, { InspectorItem } from '@/components/dom/InspectorSidebar';
import { emit, useGroveEvent } from '@/lib/groveEvents';

interface PageProps {
  title: string;
}

export default function TimelinePage() {
  const router = useRouter();
  const [ref, setRef] = useState<string>('HEAD');
  const [filter, setFilter] = useState<TimelineFilter>({ author: null, query: '' });
  const [scanStatus, setScanStatus] = useState<'loading' | 'ready' | 'error' | 'idle'>('idle');
  const [readySha, setReadySha] = useState<string | null>(null);
  const [inspectorItem, setInspectorItem] = useState<InspectorItem | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Sync ref with router query or git branch events
  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  useGroveEvent<{ ref?: string }>('grove:branchchange', (detail) => {
    if (detail?.ref) setRef(detail.ref === 'WORKTREE' ? 'HEAD' : detail.ref);
  });

  // Toggle history sidebar from StatusBar or keyboard
  useGroveEvent<{ open?: boolean }>('grove:timelinehistorytoggle', (detail) => {
    setIsHistoryOpen((prev) => (detail?.open !== undefined ? detail.open : !prev));
  });

  useEffect(() => {
    emit('grove:timelinehistorystate', { open: isHistoryOpen });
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

  const { commits, loading, error } = useTimeline(ref);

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
    emit('grove:timelinespeed', { speed });
  }, [speed]);

  // Broadcast the selected commit to the 3D canvas
  useEffect(() => {
    if (activeCommit) {
      emit('grove:timelinecommit', {
        sha: activeCommit.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  }, [activeCommit, speed]);

  // Respond when canvas asks for the current commit (e.g. on fresh mount)
  useGroveEvent('grove:timelinerequest', () => {
    if (activeCommit) {
      emit('grove:timelinecommit', {
        sha: activeCommit.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  });

  // Track scan status emitted by the 3D canvas
  useGroveEvent<TimelineScanDetail>('grove:timelinescan', (detail) => {
    if (!detail) return;
    if (detail.sha === activeCommit?.sha) {
      setScanStatus(detail.status);
    }
    if (detail.status === 'ready') {
      setReadySha(detail.sha);
    }
  });

  // Inspector sidebar support
  useGroveEvent<InspectorItem>('grove:inspect', (detail) => {
    if (detail) setInspectorItem(detail);
  });

  useGroveEvent<{ nodeId: string | null }>('grove:nodeselect', (detail) => {
    if (detail && detail.nodeId === null) {
      setInspectorItem(null);
    }
  });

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
          onClose={() => {
            setInspectorItem(null);
            emit('grove:selectnode', { nodeId: null });
            emit('grove:nodeselect', { nodeId: null });
          }}
          onSelectScript={(name, command) => setInspectorItem({ type: 'script', name, command })}
        />
      )}
    </>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Timeline — Node Grove' } };
};

TimelinePage.canvas = () => <TimelineTree />;
