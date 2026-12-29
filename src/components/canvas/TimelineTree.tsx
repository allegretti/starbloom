import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import Tree, { TreeDiff } from '@/components/canvas/Tree';
import type { AuthorInfo } from '@/components/canvas/UserParticles';
import { useSettings } from '@/context/SettingsContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { getDiffLayoutData } from '@/lib/gitDiff';
import { mergeScanDelta } from '@/lib/scanDeltaMerge';
import type { TimelineCommitDetail, TimelineScanDetail } from '@/lib/timelineTypes';

type Scan = Record<string, TechConfig>;

interface Frame {
  sha: string;
  scan: Scan;
}

interface ScanDeltaResponse {
  full: boolean;
  scan?: Scan;
  nodes?: Record<string, TechConfig>;
  removed?: string[];
}

const emitScan = (detail: TimelineScanDetail) => emit<TimelineScanDetail>('starbloom:timelinescan', detail);

/** Keeps scrubbing cheap without retaining the whole repo per visited commit. */
const SCAN_CACHE_LIMIT = 24;

function cacheScan(cache: Map<string, Scan>, sha: string, scan: Scan): void {
  cache.delete(sha);
  cache.set(sha, scan);
  while (cache.size > SCAN_CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/**
 * Canvas side of the Timeline page. Renders the tree at the commit picked in
 * the DOM (`starbloom:timelinecommit`) and plays the change from the previously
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
  const [resetEpoch, setResetEpoch] = useState(0);
  const [layoutResetKey, setLayoutResetKey] = useState(0);
  const layoutResetKeyRef = useRef(0);
  const [isBaselineFrame, setIsBaselineFrame] = useState(false);
  const [treeSettling, setTreeSettling] = useState(false);
  const [settledResetKey, setSettledResetKey] = useState(0);
  const pendingReadyRef = useRef<{ sha: string; targetResetKey: number | null; scan: Scan } | null>(null);
  const [currentAuthor, setCurrentAuthor] = useState<AuthorInfo | null>(null);
  const [currentAuthors, setCurrentAuthors] = useState<AuthorInfo[]>([]);
  const [upcomingAuthors, setUpcomingAuthors] = useState<string[] | undefined>(undefined);
  const [minBeamDurationSec, setMinBeamDurationSec] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [current, setCurrent] = useState<Frame | null>(null);
  const [previous, setPrevious] = useState<Frame | null>(null);
  const shown = useRef<Frame | null>(null);
  const baselineShaRef = useRef<string | null>(null);
  const staticSnapshotShaRef = useRef<string | null>(null);
  const nextSha = useRef<string | null>(null);
  const prefetchController = useRef<AbortController | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useStarBloomEvent<{ speed?: number }>('starbloom:timelinespeed', (detail) => {
    if (detail?.speed) setSpeed(detail.speed);
  });

  useStarBloomEvent<TimelineCommitDetail & { speed?: number }>('starbloom:timelinecommit', (detail) => {
    if (detail?.emptyScene) {
      shown.current = null;
      baselineShaRef.current = null;
      staticSnapshotShaRef.current = null;
      pendingReadyRef.current = null;
      nextSha.current = null;
      prefetchController.current?.abort();
      setIsBaselineFrame(false);
      setTreeSettling(false);
      setUpcomingAuthors(undefined);
      setMinBeamDurationSec(0);
      setCurrentAuthor(null);
      setCurrentAuthors([]);
      setPrevious(null);
      setCurrent(null);
      setSha(null);
      emit('starbloom:timelinebaseline', { preparing: false });
      emitScan({ sha: '__EMPTY__', status: 'ready', scan: {} });
      return;
    }

    if (detail?.sha) {
      staticSnapshotShaRef.current = detail.staticSnapshot ? detail.sha : null;
      if (detail.resetHistory) {
        // Keep `current` mounted while the new window loads so switching filters
        // never unmounts `<Tree />` and re-triggers initial physics expansion.
        shown.current = null;
        nextSha.current = null;
        prefetchController.current?.abort();
        baselineShaRef.current = detail.baselineSha ?? null;
        pendingReadyRef.current = null;
        if (detail.baselineSha || detail.staticSnapshot) {
          emit('starbloom:timelinebaseline', { preparing: true });
        } else {
          emit('starbloom:timelinebaseline', { preparing: false });
        }
        setResetEpoch((n) => n + 1);
      } else if (shown.current === null && detail.baselineSha !== undefined) {
        baselineShaRef.current = detail.baselineSha ?? null;
        if (detail.baselineSha) {
          emit('starbloom:timelinebaseline', { preparing: true });
        }
      }
      nextSha.current = detail.nextSha ?? null;
      setSha(detail.sha);
      if (detail.staticSnapshot) {
        setCurrentAuthor(null);
        setCurrentAuthors([]);
      } else if (Array.isArray(detail.authors) && detail.authors.length > 0) {
        setCurrentAuthors(detail.authors);
        setCurrentAuthor(detail.authors[detail.authors.length - 1] ?? null);
      } else if (detail.authorName) {
        const single = { name: detail.authorName, email: detail.authorEmail };
        setCurrentAuthor(single);
        setCurrentAuthors([single]);
      }
      if (Array.isArray(detail.upcomingAuthors)) {
        setUpcomingAuthors(detail.upcomingAuthors);
      }
      if (typeof detail.minBeamDurationSec === 'number') {
        setMinBeamDurationSec(detail.minBeamDurationSec);
      }
      if (detail.speed) {
        setSpeed(detail.speed);
      }
    }
  });

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', () => {
    shown.current = null;
    baselineShaRef.current = null;
    pendingReadyRef.current = null;
    setIsBaselineFrame(false);
    setUpcomingAuthors(undefined);
    setMinBeamDurationSec(0);
    nextSha.current = null;
    prefetchController.current?.abort();
    setCurrentAuthor(null);
    setCurrentAuthors([]);
    setPrevious(null);
    setCurrent(null);
    setSha(null);
    emit('starbloom:timelinebaseline', { preparing: false });
  });

  // Once off-screen force settling finishes on filtered ranges, reveal the ready tree
  useEffect(() => {
    const pending = pendingReadyRef.current;
    if (treeSettling || !pending) return;
    if (pending.targetResetKey !== null && settledResetKey < pending.targetResetKey) return;
    pendingReadyRef.current = null;
    emit('starbloom:timelinescan', { sha: pending.sha, status: 'ready', scan: pending.scan });
    emit('starbloom:timelinebaseline', { preparing: false });
  }, [treeSettling, settledResetKey]);

  // A speculative scan outlives the commit it was started for, so drop it when
  // the canvas unmounts.
  useEffect(() => () => prefetchController.current?.abort(), []);

  useEffect(() => {
    // The canvas mounts after the DOM page (Scene is loaded dynamically), so
    // ask for the commit that may already have been announced.
    emit('starbloom:timelinerequest');
  }, []);

  useEffect(() => {
    if (!sha) return;

    // While this commit is on screen, warm the next one. Playback waits for
    // `ready` before scheduling the next step, so without this the cadence is
    // `TIMELINE_STEP_MS` plus one scan (~350 ms on a 10k-node starbloom). The
    // speculative request is the very scan the next step would ask for, so the
    // server does no extra work; at high speeds the scan already dominates, so
    // only prefetch where the cadence can actually benefit.
    const prefetchNext = (baseSha: string, baseScan: Scan) => {
      const upcoming = nextSha.current;
      if (!upcoming || upcoming === baseSha) return;
      if (speedRef.current > 2) return;
      if (cache.current.has(upcoming)) return;

      prefetchController.current?.abort();
      const controller = new AbortController();
      prefetchController.current = controller;

      fetch(`/api/git/scan-diff?ref=${encodeURIComponent(upcoming)}&base=${encodeURIComponent(baseSha)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((result: ScanDeltaResponse | null) => {
          if (!result || cache.current.has(upcoming)) return;
          const scan = result.full ? result.scan : mergeScanDelta(baseScan, result.nodes, result.removed);
          if (scan) cacheScan(cache.current, upcoming, scan);
        })
        .catch(() => {});
    };

    const show = (scan: Scan, explicitPrev?: Frame) => {
      const isStatic = staticSnapshotShaRef.current === sha;
      let targetResetKey: number | null = pendingReadyRef.current?.targetResetKey ?? null;
      if (shown.current?.sha !== sha) {
        const next = { sha, scan };
        // For root-history start, compare against EMPTY_ROOT so nodes sprout in;
        // for static baseline snapshots or mid-history windows, seed from the static
        // scan so existing nodes start pre-built and settled without an initial bloom.
        const prevFrame = isStatic ? { sha, scan } : (shown.current ?? explicitPrev ?? { sha: 'EMPTY_ROOT', scan: {} });
        setPrevious(prevFrame);
        setCurrent(next);
        shown.current = next;
        baselineShaRef.current = null;
        const freezeLayout = Boolean(explicitPrev || isStatic);
        setIsBaselineFrame(freezeLayout);
        if (isStatic) setCurrentAuthor(null);
        if (freezeLayout) {
          const nextResetKey = layoutResetKeyRef.current + 1;
          layoutResetKeyRef.current = nextResetKey;
          setLayoutResetKey(nextResetKey);
          targetResetKey = nextResetKey;
        }
      }
      if (explicitPrev || isStatic || (pendingReadyRef.current && pendingReadyRef.current.sha === sha)) {
        pendingReadyRef.current = { sha, targetResetKey, scan };
        emitScan({ sha, status: 'loading' });
        emit('starbloom:timelinebaseline', { preparing: true });
      } else {
        pendingReadyRef.current = null;
        emitScan({ sha, status: 'ready', scan });
        emit('starbloom:timelinebaseline', { preparing: false });
      }
      prefetchNext(sha, scan);
    };

    const requestedBaselineSha = shown.current === null ? baselineShaRef.current : null;

    if (requestedBaselineSha) {
      emit('starbloom:timelinebaseline', { preparing: true });
      const cachedBase = cache.current.get(requestedBaselineSha);
      const cachedCurrent = cache.current.get(sha);
      if (cachedBase && cachedCurrent) {
        show(cachedCurrent, { sha: requestedBaselineSha, scan: cachedBase });
        return;
      }

      const controller = new AbortController();
      emitScan({ sha, status: 'loading' });

      (async () => {
        let baselineFrame: Frame | undefined = cachedBase ? { sha: requestedBaselineSha, scan: cachedBase } : undefined;
        if (!baselineFrame) {
          try {
            const baseRes = await fetch(`/api/git/scan?ref=${encodeURIComponent(requestedBaselineSha)}`, {
              signal: controller.signal,
            });
            if (baseRes.ok) {
              const baseBody = (await baseRes.json()) as { scan?: Scan };
              const baseScan = baseBody.scan ?? {};
              cacheScan(cache.current, requestedBaselineSha, baseScan);
              baselineFrame = { sha: requestedBaselineSha, scan: baseScan };
            }
          } catch (err: unknown) {
            if (err instanceof Error && err.name === 'AbortError') throw err;
          }
        }

        const nowCached = cache.current.get(sha);
        if (nowCached) {
          show(nowCached, baselineFrame);
          return;
        }

        const baseSha = baselineFrame?.sha;
        const baseScan = baselineFrame?.scan;
        const endpoint =
          baseSha && baseScan
            ? `/api/git/scan-diff?ref=${encodeURIComponent(sha)}&base=${encodeURIComponent(baseSha)}`
            : `/api/git/scan?ref=${encodeURIComponent(sha)}`;

        const res = await fetch(endpoint, { signal: controller.signal });
        if (!res.ok) throw new Error(`scan ${res.status}`);
        const result = (await res.json()) as ScanDeltaResponse | { scan: Scan };
        let scan: Scan;
        if ('full' in result) {
          scan = result.full ? (result.scan ?? {}) : mergeScanDelta(baseScan ?? {}, result.nodes, result.removed);
        } else {
          scan = result.scan;
        }
        cacheScan(cache.current, sha, scan);
        show(scan, baselineFrame);
      })().catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        pendingReadyRef.current = null;
        emit('starbloom:timelinebaseline', { preparing: false });
        emitScan({ sha, status: 'error' });
      });

      return () => controller.abort();
    }

    const cached = cache.current.get(sha);
    if (cached) {
      show(cached);
      return;
    }

    const controller = new AbortController();
    emitScan({ sha, status: 'loading' });

    // Ask for the delta against the commit currently on screen. The server
    // answers with the full scan when it never saw that base, so both paths
    // converge on a complete scan.
    const baseSha = shown.current?.sha;
    const baseScan = baseSha ? cache.current.get(baseSha) : undefined;
    const endpoint =
      baseSha && baseScan
        ? `/api/git/scan-diff?ref=${encodeURIComponent(sha)}&base=${encodeURIComponent(baseSha)}`
        : `/api/git/scan?ref=${encodeURIComponent(sha)}`;

    fetch(endpoint, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`scan ${res.status}`);
        return res.json();
      })
      .then((result: ScanDeltaResponse | { scan: Scan }) => {
        let scan: Scan;
        if ('full' in result) {
          // `full` may be false with only `nodes`/`removed` (the common case), so
          // the presence of `scan` — not its truthiness — decides the path.
          scan = result.full ? (result.scan ?? {}) : mergeScanDelta(baseScan ?? {}, result.nodes, result.removed);
        } else {
          scan = result.scan;
        }
        cacheScan(cache.current, sha, scan);
        show(scan);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        pendingReadyRef.current = null;
        emit('starbloom:timelinebaseline', { preparing: false });
        emitScan({ sha, status: 'error' });
      });

    return () => controller.abort();
  }, [sha, resetEpoch]);

  const diff = useMemo<TreeDiff | null>(
    () => (previous ? { baseRef: previous.sha, base: previous.scan } : null),
    [previous],
  );

  if (!current) return null;

  const handleNodeClick = (id: string) => {
    const config = current.scan[id];
    if (!config) return;
    if (config.kind === 'file' || config.kind === 'config' || id === 'package.json') {
      emit('starbloom:inspect', { type: 'file', path: id, ref: current.sha });
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      emit('starbloom:inspect', {
        type: 'package',
        name: id,
        kind: config.kind,
        version: config.version,
        label: config.label,
      });
    } else if (config.kind === 'folder' || config.kind === 'group') {
      const hierarchyData = diff ? getDiffLayoutData(diff.base, current.scan, diff.baseRef) : current.scan;
      emit('starbloom:inspect', {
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
      authors={settings.showTimelineAvatar ? currentAuthors : undefined}
      upcomingAuthors={upcomingAuthors}
      minBeamDurationSec={minBeamDurationSec}
      commitKey={`${current.sha}:${resetEpoch}`}
      speed={speed}
      stableDiffLayout
      freezeInitialLayout={isBaselineFrame}
      layoutResetKey={layoutResetKey}
      onBaselineSettlingChange={setTreeSettling}
      onBaselineSettled={setSettledResetKey}
      timelineMode
    />
  );
}

export default TimelineTree;
