import { useRouter } from 'next/router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TechConfig } from '@/config/techIcons';
import { useLiveScan } from '@/hooks/useLiveScan';
import Tree, { TreeDiff } from '@/components/canvas/Tree';
import { diffScans } from '@/lib/gitDiff';
import type { SidebarFile } from '@/components/dom/FileSidebar';
import { UserParticles, AuthorInfo } from '@/components/canvas/UserParticles';
import type { TimeMachineCommitDetail, TimeMachineScanDetail } from '@/components/dom/TimeMachine';

interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
  modified: number;
}

/**
 * Canvas-side tree for the grove visualization.
 *
 * Lives inside the persistent R3F <Scene>, so it can only render 3D content.
 * It fetches the scan data, keeps the current git ref in sync with the URL and
 * the `grove:branchchange` event, owns the optional diff base scan, and forwards
 * node clicks to the DOM layer:
 * - file/config atoms → `grove:fileopen` (handled by <FileSidebar> in the DOM)
 * - package.json atom → navigation back to `/`
 */
export function HomeTree() {
  const router = useRouter();
  const [ref, setRef] = useState<string>('WORKTREE');
  const [data, setData] = useState<Record<string, TechConfig> | null>(null);
  const [diffBase, setDiffBase] = useState<string | null>(null);
  const [diffBaseData, setDiffBaseData] = useState<Record<string, TechConfig> | null>(null);
  const [revision, setRevision] = useState(0);
  const { lastScan } = useLiveScan(3042);

  // Time Machine historical playback state
  const isTimeMachineActiveRef = useRef(false);
  const presentDataRef = useRef<Record<string, TechConfig> | null>(null);
  const commitScansCache = useRef<Map<string, Record<string, TechConfig>>>(new Map());
  const currentFrameRef = useRef<{ sha: string; scan: Record<string, TechConfig> } | null>(null);
  const [timeMachineData, setTimeMachineData] = useState<Record<string, TechConfig> | null>(null);
  const [timeMachineDiff, setTimeMachineDiff] = useState<TreeDiff | null>(null);
  const [timeMachineAuthor, setTimeMachineAuthor] = useState<AuthorInfo | null>(null);
  const [timeMachineTargetIds, setTimeMachineTargetIds] = useState<string[]>([]);

  useEffect(() => {
    if (lastScan) {
      window.dispatchEvent(new CustomEvent('grove:livescandata', { detail: lastScan }));
    }
  }, [lastScan]);

  useEffect(() => {
    const urlRef = router.query['ref'] as string | undefined;
    setRef(urlRef || 'WORKTREE');
  }, [router.query]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch('/api/git/scan?ref=' + encodeURIComponent(ref), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('scan ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) {
          setData(result.scan);
          window.dispatchEvent(new CustomEvent('grove:scandata', { detail: result.scan }));
        }
      })
      .catch((err) => {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        console.error('Failed to fetch scan for history:', err);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ref, revision]);

  // A finished fetch moves the remote-tracking refs, so a scan of e.g.
  // `origin/main` (or a diff against it) is out of date.
  useEffect(() => {
    const handler = () => setRevision((value) => value + 1);
    window.addEventListener('grove:gitrefresh', handler);
    return () => window.removeEventListener('grove:gitrefresh', handler);
  }, []);

  // The branch is the source of truth for the diff: switching it invalidates
  // any comparison against the previous branch.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setRef(detail.ref);
      setDiffBase(null);
      setDiffBaseData(null);
      if (isTimeMachineActiveRef.current) {
        isTimeMachineActiveRef.current = false;
        currentFrameRef.current = null;
        setTimeMachineData(null);
        setTimeMachineDiff(null);
        setTimeMachineAuthor(null);
        setTimeMachineTargetIds([]);
      }
    };
    window.addEventListener('grove:branchchange', handler);
    return () => window.removeEventListener('grove:branchchange', handler);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ base?: string | null }>).detail;
      setDiffBase(detail?.base ?? null);
      setDiffBaseData(null);
    };
    window.addEventListener('grove:diffbasechange', handler);
    return () => window.removeEventListener('grove:diffbasechange', handler);
  }, []);

  // Fetch the base scan only once per selected ref.
  useEffect(() => {
    if (!diffBase) return;
    let cancelled = false;
    const controller = new AbortController();
    fetch('/api/git/scan?ref=' + encodeURIComponent(diffBase), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('diff scan ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) setDiffBaseData(result.scan);
      })
      .catch((err) => {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        console.error('Failed to fetch diff scan:', err);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [diffBase, revision]);

  // Handle Time Machine scrubbing and playback
  useEffect(() => {
    let abortController: AbortController | null = null;

    const handleCommit = (event: Event) => {
      const detail = (event as CustomEvent<TimeMachineCommitDetail>).detail;
      if (!detail?.sha) return;

      if (!isTimeMachineActiveRef.current) {
        isTimeMachineActiveRef.current = true;
        presentDataRef.current = data;
      }

      if (detail.authorName) {
        setTimeMachineAuthor({ name: detail.authorName, email: detail.authorEmail });
      }

      const applyCommitScan = (sha: string, scan: Record<string, TechConfig>) => {
        const previousFrame = currentFrameRef.current;
        const nextFrame = { sha, scan };
        currentFrameRef.current = nextFrame;

        if (previousFrame && previousFrame.sha !== sha) {
          const diffResult = diffScans(previousFrame.scan, scan, previousFrame.sha);
          setTimeMachineDiff({ baseRef: previousFrame.sha, base: previousFrame.scan });
          setTimeMachineTargetIds([...Array.from(diffResult.added), ...Array.from(diffResult.modified)]);
        } else {
          setTimeMachineDiff(null);
          setTimeMachineTargetIds([]);
        }

        setTimeMachineData(scan);
        window.dispatchEvent(new CustomEvent('grove:scandata', { detail: scan }));
        window.dispatchEvent(
          new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
            detail: { sha, status: 'ready' },
          }),
        );
      };

      const cached = commitScansCache.current.get(detail.sha);
      if (cached) {
        applyCommitScan(detail.sha, cached);
        return;
      }

      if (abortController) {
        abortController.abort();
      }
      abortController = new AbortController();

      window.dispatchEvent(
        new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
          detail: { sha: detail.sha, status: 'loading' },
        }),
      );

      fetch(`/api/git/scan?ref=${encodeURIComponent(detail.sha)}`, { signal: abortController.signal })
        .then((res) => {
          if (!res.ok) throw new Error('scan ' + res.status);
          return res.json();
        })
        .then((result) => {
          commitScansCache.current.set(detail.sha, result.scan);
          applyCommitScan(detail.sha, result.scan);
        })
        .catch((err) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          console.error('Failed to fetch commit scan for Time Machine:', err);
          window.dispatchEvent(
            new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
              detail: { sha: detail.sha, status: 'error' },
            }),
          );
        });
    };

    const handleExit = () => {
      isTimeMachineActiveRef.current = false;
      currentFrameRef.current = null;
      setTimeMachineData(null);
      setTimeMachineDiff(null);
      setTimeMachineAuthor(null);
      setTimeMachineTargetIds([]);

      if (presentDataRef.current) {
        setData(presentDataRef.current);
        window.dispatchEvent(new CustomEvent('grove:scandata', { detail: presentDataRef.current }));
      }

      window.dispatchEvent(
        new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
          detail: { sha: '', status: 'idle' },
        }),
      );
    };

    window.addEventListener('grove:timemachinecommit', handleCommit);
    window.addEventListener('grove:timemachineexit', handleExit);
    return () => {
      if (abortController) abortController.abort();
      window.removeEventListener('grove:timemachinecommit', handleCommit);
      window.removeEventListener('grove:timemachineexit', handleExit);
    };
  }, [data]);

  const diff = useMemo<TreeDiff | null>(
    () => (diffBase && diffBaseData ? { baseRef: diffBase, base: diffBaseData } : null),
    [diffBase, diffBaseData],
  );

  // Publish the counts so the header legend does not have to scan again.
  useEffect(() => {
    if (isTimeMachineActiveRef.current) return;
    if (!diff || !data) {
      window.dispatchEvent(new CustomEvent<DiffResultDetail | null>('grove:diffresult', { detail: null }));
      return;
    }
    const result = diffScans(diff.base, data, diff.baseRef);
    window.dispatchEvent(
      new CustomEvent<DiffResultDetail>('grove:diffresult', {
        detail: {
          baseRef: diff.baseRef,
          added: result.added.size,
          removed: result.removed.size,
          modified: result.modified.size,
        },
      }),
    );
  }, [diff, data]);

  // Live Watcher: atualizar data a partir do WebSocket do servidor
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, TechConfig>>).detail;
      if (detail && !isTimeMachineActiveRef.current) {
        setData(detail);
      }
    };
    window.addEventListener('grove:livescandata', handler);
    return () => window.removeEventListener('grove:livescandata', handler);
  }, [data]);

  const isTimeMachine = Boolean(timeMachineData && isTimeMachineActiveRef.current);
  const activeData = isTimeMachine && timeMachineData ? timeMachineData : data;
  const activeDiff = isTimeMachine ? timeMachineDiff : diff;

  const handleNodeClick = (id: string) => {
    const config = activeData?.[id];
    if (!config) return;

    const currentRef = isTimeMachine && currentFrameRef.current?.sha ? currentFrameRef.current.sha : ref;

    if (config.kind === 'file' || config.kind === 'config') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: { type: 'file', path: id, ref: currentRef },
        }),
      );
      window.dispatchEvent(new CustomEvent<SidebarFile>('grove:fileopen', { detail: { path: id, ref: currentRef } }));
    } else if (id.startsWith('script:')) {
      const scriptName = id.slice('script:'.length);
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'script',
            name: scriptName,
            command: config.command,
          },
        }),
      );
    } else if (id === 'npm-scripts') {
      const scripts: Record<string, string> = {};
      if (activeData) {
        for (const [key, val] of Object.entries(activeData)) {
          if (key.startsWith('script:')) {
            const sName = key.slice('script:'.length);
            scripts[sName] = val.command ?? val.label ?? '';
          }
        }
      }
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'scripts-group',
            scripts,
          },
        }),
      );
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
    } else if (id === 'package.json') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: { type: 'file', path: 'package.json', ref: currentRef },
        }),
      );
      window.dispatchEvent(
        new CustomEvent<SidebarFile>('grove:fileopen', { detail: { path: 'package.json', ref: currentRef } }),
      );
    } else if (config.kind === 'folder' || config.kind === 'group') {
      window.dispatchEvent(
        new CustomEvent('grove:inspect', {
          detail: {
            type: 'aggregator',
            id,
            label: config.label || id,
            kind: config.kind,
            ref: currentRef,
          },
        }),
      );
    }
  };

  if (!activeData) return null;

  return (
    <>
      <Tree scale={0.5} positionY={-4} data={activeData} onNodeClick={handleNodeClick} diff={activeDiff} />
      {isTimeMachine && timeMachineAuthor && timeMachineTargetIds.length > 0 && (
        <UserParticles author={timeMachineAuthor} targetNodeIds={timeMachineTargetIds} />
      )}
    </>
  );
}

export default HomeTree;
