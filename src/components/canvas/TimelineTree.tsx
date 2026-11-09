import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import Tree, { TreeDiff } from '@/components/canvas/Tree';
import type { AuthorInfo } from '@/components/canvas/UserParticles';
import { useSettings } from '@/context/SettingsContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { getDiffLayoutData } from '@/lib/gitDiff';
import type { TimelineCommitDetail, TimelineScanDetail } from '@/lib/timelineTypes';

type Scan = Record<string, TechConfig>;

interface Frame {
  sha: string;
  scan: Scan;
}

const emitScan = (detail: TimelineScanDetail) => emit<TimelineScanDetail>('grove:timelinescan', detail);

/**
 * Canvas side of the Timeline page. Renders the tree at the commit picked in
 * the DOM (`grove:timelinecommit`) and plays the change from the previously
 * shown commit through the regular diff choreography, so stepping through
 * history makes files sprout and wither instead of the whole tree popping.
 *
 * Scans are cached per SHA: a commit is immutable, so scrubbing back and forth
 * never refetches.
 */
export function TimelineTree() {
  const { settings } = useSettings();
  const cache = useRef(new Map<string, Scan>());
  const [sha, setSha] = useState<string | null>(null);
  const [currentAuthor, setCurrentAuthor] = useState<AuthorInfo | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [current, setCurrent] = useState<Frame | null>(null);
  const [previous, setPrevious] = useState<Frame | null>(null);
  const shown = useRef<Frame | null>(null);

  useGroveEvent<{ speed?: number }>('grove:timelinespeed', (detail) => {
    if (detail?.speed) setSpeed(detail.speed);
  });

  useGroveEvent<TimelineCommitDetail & { speed?: number }>('grove:timelinecommit', (detail) => {
    if (detail?.sha) {
      setSha(detail.sha);
      if (detail.authorName) {
        setCurrentAuthor({ name: detail.authorName, email: detail.authorEmail });
      }
      if (detail.speed) {
        setSpeed(detail.speed);
      }
    }
  });

  useGroveEvent<{ ref?: string }>('grove:branchchange', () => {
    shown.current = null;
    setPrevious(null);
    setCurrent(null);
    setSha(null);
  });

  useEffect(() => {
    // The canvas mounts after the DOM page (Scene is loaded dynamically), so
    // ask for the commit that may already have been announced.
    emit('grove:timelinerequest');
  }, []);

  useEffect(() => {
    if (!sha) return;

    const show = (scan: Scan) => {
      if (shown.current?.sha !== sha) {
        const next = { sha, scan };
        // For the first commit in timeline replay, compare against an empty scan
        // so every single node in the repository is treated as newly created ('added')
        // with green diff halos, scale-in sprout animation, and green lasers from the author!
        const prevFrame = shown.current ?? { sha: 'EMPTY_ROOT', scan: {} };
        setPrevious(prevFrame);
        setCurrent(next);
        shown.current = next;
      }
      emitScan({ sha, status: 'ready' });
    };

    const cached = cache.current.get(sha);
    if (cached) {
      show(cached);
      return;
    }

    const controller = new AbortController();
    emitScan({ sha, status: 'loading' });
    fetch(`/api/git/scan?ref=${encodeURIComponent(sha)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`scan ${res.status}`);
        return res.json();
      })
      .then((result: { scan: Scan }) => {
        cache.current.set(sha, result.scan);
        show(result.scan);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        emitScan({ sha, status: 'error' });
      });

    return () => controller.abort();
  }, [sha]);

  const diff = useMemo<TreeDiff | null>(
    () => (previous ? { baseRef: previous.sha, base: previous.scan } : null),
    [previous],
  );

  if (!current) return null;

  const handleNodeClick = (id: string) => {
    const config = current.scan[id];
    if (!config) return;
    if (config.kind === 'file' || config.kind === 'config' || id === 'package.json') {
      emit('grove:inspect', { type: 'file', path: id, ref: current.sha });
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      emit('grove:inspect', {
        type: 'package',
        name: id,
        kind: config.kind,
        version: config.version,
        label: config.label,
      });
    } else if (config.kind === 'folder' || config.kind === 'group') {
      const hierarchyData = diff ? getDiffLayoutData(diff.base, current.scan, diff.baseRef) : current.scan;
      emit('grove:inspect', {
        type: 'aggregator',
        id,
        label: config.label || id,
        kind: config.kind,
        ref: current.sha,
        scanData: hierarchyData,
      });
    }
  };

  return (
    <Tree
      scale={0.5}
      positionY={-4}
      data={current.scan}
      diff={diff}
      onNodeClick={handleNodeClick}
      author={settings.showTimelineAvatar ? currentAuthor : null}
      speed={speed}
    />
  );
}

export default TimelineTree;
