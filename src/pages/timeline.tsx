import React, { useEffect, useMemo, useState } from 'react';
import { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback } from '@/hooks/useTimeline';
import { filterCommits, listAuthors, type TimelineFilter, type TimelineScanDetail } from '@/lib/timelineTypes';
import CommitList from '@/components/dom/Timeline/CommitList';
import TimelineSlider from '@/components/dom/Timeline/TimelineSlider';
import TimelineTree from '@/components/canvas/TimelineTree';
import InspectorSidebar, { InspectorItem } from '@/components/dom/InspectorSidebar';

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

  const { commits, loading, error } = useTimeline(ref);

  const authors = useMemo(() => listAuthors(commits), [commits]);
  const filteredCommits = useMemo(() => filterCommits(commits, filter), [commits, filter]);

  // Determine which index in filteredCommits corresponds to readySha
  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = filteredCommits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, filteredCommits]);

  const { index, setIndex, step, isPlaying, togglePlay, speed, setSpeed } = useTimelinePlayback(
    filteredCommits.length,
    readyIndex,
  );

  const activeCommit = filteredCommits[index] ?? null;

  // Broadcast the selected commit to the 3D canvas
  useEffect(() => {
    if (activeCommit) {
      window.dispatchEvent(
        new CustomEvent('grove:timelinecommit', {
          detail: {
            sha: activeCommit.sha,
            authorName: activeCommit.authorName,
            authorEmail: activeCommit.authorEmail,
          },
        }),
      );
    }
  }, [activeCommit]);

  // Respond when canvas asks for the current commit (e.g. on fresh mount)
  useEffect(() => {
    const handler = () => {
      if (activeCommit) {
        window.dispatchEvent(
          new CustomEvent('grove:timelinecommit', {
            detail: {
              sha: activeCommit.sha,
              authorName: activeCommit.authorName,
              authorEmail: activeCommit.authorEmail,
            },
          }),
        );
      }
    };
    window.addEventListener('grove:timelinerequest', handler);
    return () => window.removeEventListener('grove:timelinerequest', handler);
  }, [activeCommit]);

  // Track scan status emitted by the 3D canvas
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<TimelineScanDetail>).detail;
      if (!detail) return;
      if (detail.sha === activeCommit?.sha) {
        setScanStatus(detail.status);
      }
      if (detail.status === 'ready') {
        setReadySha(detail.sha);
      }
    };
    window.addEventListener('grove:timelinescan', handler);
    return () => window.removeEventListener('grove:timelinescan', handler);
  }, [activeCommit]);

  // Inspector sidebar support
  useEffect(() => {
    const inspectHandler = (event: Event) => {
      const detail = (event as CustomEvent<InspectorItem>).detail;
      if (detail) setInspectorItem(detail);
    };
    const nodeSelectHandler = (event: Event) => {
      const detail = (event as CustomEvent<{ nodeId: string | null }>).detail;
      if (detail && detail.nodeId === null) {
        setInspectorItem(null);
      }
    };
    window.addEventListener('grove:inspect', inspectHandler);
    window.addEventListener('grove:nodeselect', nodeSelectHandler);
    return () => {
      window.removeEventListener('grove:inspect', inspectHandler);
      window.removeEventListener('grove:nodeselect', nodeSelectHandler);
    };
  }, []);

  const handleSelectCommit = (sha: string) => {
    const idx = filteredCommits.findIndex((c) => c.sha === sha);
    if (idx >= 0) setIndex(idx);
  };

  const oldestDate = filteredCommits[0]?.date;
  const newestDate = filteredCommits[filteredCommits.length - 1]?.date;

  return (
    <>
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

      <TimelineSlider
        currentCommit={activeCommit}
        currentIndex={index}
        totalCount={filteredCommits.length}
        scanStatus={scanStatus}
        isPlaying={isPlaying}
        speed={speed}
        onTogglePlay={togglePlay}
        onStep={step}
        onSeek={setIndex}
        onSpeedChange={setSpeed}
        oldestDate={oldestDate}
        newestDate={newestDate}
      />

      {inspectorItem && (
        <InspectorSidebar
          item={inspectorItem}
          onClose={() => {
            setInspectorItem(null);
            window.dispatchEvent(new CustomEvent('grove:selectnode', { detail: { nodeId: null } }));
            window.dispatchEvent(new CustomEvent('grove:nodeselect', { detail: { nodeId: null } }));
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
