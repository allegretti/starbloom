import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import Tree, { TreeDiff } from '@/components/canvas/Tree';
import { UserParticles, AuthorInfo } from '@/components/canvas/UserParticles';
import { diffScans } from '@/lib/gitDiff';
import type { TimelineCommitDetail, TimelineScanDetail } from '@/lib/timelineTypes';

type Scan = Record<string, TechConfig>;

interface Frame {
  sha: string;
  scan: Scan;
}

const emitScan = (detail: TimelineScanDetail) =>
  window.dispatchEvent(new CustomEvent<TimelineScanDetail>('grove:timelinescan', { detail }));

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
  const cache = useRef(new Map<string, Scan>());
  const [sha, setSha] = useState<string | null>(null);
  const [currentAuthor, setCurrentAuthor] = useState<AuthorInfo | null>(null);
  const [current, setCurrent] = useState<Frame | null>(null);
  const [previous, setPrevious] = useState<Frame | null>(null);
  const shown = useRef<Frame | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<TimelineCommitDetail>).detail;
      if (detail?.sha) {
        setSha(detail.sha);
        if (detail.authorName) {
          setCurrentAuthor({ name: detail.authorName, email: detail.authorEmail });
        }
      }
    };
    window.addEventListener('grove:timelinecommit', handler);
    // The canvas mounts after the DOM page (Scene is loaded dynamically), so
    // ask for the commit that may already have been announced.
    window.dispatchEvent(new CustomEvent('grove:timelinerequest'));
    return () => window.removeEventListener('grove:timelinecommit', handler);
  }, []);

  useEffect(() => {
    if (!sha) return;

    const show = (scan: Scan) => {
      if (shown.current?.sha !== sha) {
        const next = { sha, scan };
        setPrevious(shown.current);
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

  const diffResult = useMemo(
    () => (previous && current ? diffScans(previous.scan, current.scan, previous.sha) : null),
    [previous, current],
  );

  const targetNodeIds = useMemo(() => {
    if (!diffResult) return [];
    return [...Array.from(diffResult.added), ...Array.from(diffResult.modified)];
  }, [diffResult]);

  if (!current) return null;

  const handleNodeClick = (id: string) => {
    const config = current.scan[id];
    if (!config) return;
    if (config.kind === 'file' || config.kind === 'config' || id === 'package.json') {
      window.dispatchEvent(new CustomEvent('grove:inspect', { detail: { type: 'file', path: id, ref: current.sha } }));
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'package',
            name: id,
            kind: config.kind,
            version: config.version,
            label: config.label,
          },
        }),
      );
    } else if (config.kind === 'folder' || config.kind === 'group') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'aggregator',
            id,
            label: config.label || id,
            kind: config.kind,
            ref: current.sha,
          },
        }),
      );
    }
  };

  return (
    <>
      <Tree scale={0.5} positionY={-4} data={current.scan} diff={diff} onNodeClick={handleNodeClick} />
      <UserParticles author={currentAuthor} targetNodeIds={targetNodeIds} />
    </>
  );
}

export default TimelineTree;
