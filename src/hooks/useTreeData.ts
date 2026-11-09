import { useRouter } from 'next/router';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import { useLiveScan } from '@/hooks/useLiveScan';
import type { TreeDiff } from '@/components/canvas/Tree';
import { diffScans, getDiffLayoutData } from '@/lib/gitDiff';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import type { SidebarFile } from '@/components/dom/FileSidebar';
import type { TimeMachineCommitDetail, TimeMachineScanDetail } from '@/components/dom/TimeMachine';

interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
  modified: number;
}

export interface UseTreeDataResult {
  ref: string;
  data: Record<string, TechConfig> | null;
  activeData: Record<string, TechConfig> | null;
  diff: TreeDiff | null;
  activeDiff: TreeDiff | null;
  diffBase: string | null;
  diffBaseData: Record<string, TechConfig> | null;
  handleNodeClick: (id: string) => void;
}

export function useTreeData(): UseTreeDataResult {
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
  const [previewDiff, setPreviewDiff] = useState<TreeDiff | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (lastScan) {
      emit('grove:livescandata', lastScan);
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
          emit('grove:scandata', result.scan);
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

  useGroveEvent('grove:gitrefresh', () => setRevision((value) => value + 1));

  useGroveEvent<{ ref?: string }>('grove:branchchange', (detail) => {
    if (detail?.ref) setRef(detail.ref);
    setDiffBase(null);
    setDiffBaseData(null);
    if (isTimeMachineActiveRef.current) {
      isTimeMachineActiveRef.current = false;
      currentFrameRef.current = null;
      setTimeMachineData(null);
      setTimeMachineDiff(null);
    }
  });

  useGroveEvent<{ base?: string | null }>('grove:diffbasechange', (detail) => {
    setDiffBase(detail?.base ?? null);
    setDiffBaseData(null);
  });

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
  }, [diffBase]);

  useEffect(() => {
    let abortController: AbortController | null = null;

    const handleCommit = (e: Event) => {
      const detail = (e as CustomEvent<TimeMachineCommitDetail>).detail;
      if (!detail?.sha) return;

      if (!isTimeMachineActiveRef.current) {
        isTimeMachineActiveRef.current = true;
        presentDataRef.current = data;
      }

      const applyCommitScan = (sha: string, scan: Record<string, TechConfig>) => {
        const prevFrame = currentFrameRef.current;
        currentFrameRef.current = { sha, scan };

        if (prevFrame && prevFrame.scan) {
          setTimeMachineDiff({
            baseRef: prevFrame.sha,
            base: prevFrame.scan,
          });
        } else {
          setTimeMachineDiff(null);
        }

        setTimeMachineData(scan);
        emit('grove:scandata', scan);
        emit<TimeMachineScanDetail>('grove:timemachinescan', { sha, status: 'ready' });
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

      emit<TimeMachineScanDetail>('grove:timemachinescan', { sha: detail.sha, status: 'loading' });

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
          emit<TimeMachineScanDetail>('grove:timemachinescan', { sha: detail.sha, status: 'error' });
        });
    };

    const handleExit = () => {
      isTimeMachineActiveRef.current = false;
      currentFrameRef.current = null;
      setTimeMachineData(null);
      setTimeMachineDiff(null);

      if (presentDataRef.current) {
        setData(presentDataRef.current);
        emit('grove:scandata', presentDataRef.current);
      }

      emit<TimeMachineScanDetail>('grove:timemachinescan', { sha: '', status: 'idle' });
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

  useEffect(() => {
    if (isTimeMachineActiveRef.current) return;
    if (!diff || !data) {
      emit<DiffResultDetail | null>('grove:diffresult', null);
      return;
    }
    const result = diffScans(diff.base, data, diff.baseRef);
    emit<DiffResultDetail>('grove:diffresult', {
      baseRef: diff.baseRef,
      added: result.added.size,
      removed: result.removed.size,
      modified: result.modified.size,
    });
  }, [diff, data]);

  useGroveEvent<Record<string, TechConfig>>('grove:livescandata', (detail) => {
    if (detail && !isTimeMachineActiveRef.current) {
      setData(detail);
    }
  });

  const isTimeMachine = Boolean(timeMachineData && isTimeMachineActiveRef.current);
  const activeData = isTimeMachine && timeMachineData ? timeMachineData : data;
  const activeDiff = isTimeMachine ? timeMachineDiff : (diff ?? previewDiff);

  useGroveEvent<{ active?: boolean; staggerMs?: number; transitionSec?: number }>('grove:previewdiff', (detail) => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }

    if (detail?.active === false || !activeData) {
      setPreviewDiff(null);
      emit('grove:previewdiffstate', { active: false });
      return;
    }

    const baseClone: Record<string, TechConfig> = {};
    for (const [k, cfg] of Object.entries(activeData)) {
      baseClone[k] = {
        ...cfg,
        version: `${cfg.version || '1.0.0'}-prev`,
        label: `${cfg.label} (prev)`,
      };
    }
    baseClone['__preview_legacy_pkg__'] = {
      icon: null,
      color: '#ef4444',
      label: 'legacy-adapter',
      kind: 'dep',
      scale: 0.9,
    };
    baseClone['__preview_deprecated_cfg__'] = {
      icon: 'configs',
      color: '#ef4444',
      label: '.legacyrc',
      kind: 'config',
      scale: 0.85,
    };

    setPreviewDiff({ baseRef: `preview-${Date.now()}`, base: baseClone });
    emit('grove:previewdiffstate', { active: true });

    const stagger = detail?.staggerMs ?? 300;
    const transMs = (detail?.transitionSec ?? 0.45) * 1000;
    const totalMs = Math.max(3200, Math.min(7500, 900 + stagger * 3 + transMs + 1800));
    previewTimerRef.current = setTimeout(() => {
      setPreviewDiff(null);
      previewTimerRef.current = null;
      emit('grove:previewdiffstate', { active: false });
    }, totalMs);
  });

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  const handleNodeClick = (id: string) => {
    const config = activeData?.[id];
    if (!config) return;

    const currentRef = isTimeMachine && currentFrameRef.current?.sha ? currentFrameRef.current.sha : ref;

    if (config.kind === 'file' || config.kind === 'config') {
      emit('grove:inspect', { type: 'file', path: id, ref: currentRef });
      emit<SidebarFile>('grove:fileopen', { path: id, ref: currentRef });
    } else if (id.startsWith('script:')) {
      const scriptName = id.slice('script:'.length);
      emit('grove:inspect', {
        type: 'script',
        name: scriptName,
        command: config.command,
      });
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
      emit('grove:inspect', {
        type: 'scripts-group',
        scripts,
      });
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      emit('grove:inspect', {
        type: 'package',
        name: id,
        kind: config.kind,
        version: config.version,
        label: config.label,
      });
    } else if (id === 'package.json') {
      emit('grove:inspect', { type: 'file', path: 'package.json', ref: currentRef });
      emit<SidebarFile>('grove:fileopen', { path: 'package.json', ref: currentRef });
    } else if (config.kind === 'folder' || config.kind === 'group') {
      const hierarchyData =
        activeData && activeDiff ? getDiffLayoutData(activeDiff.base, activeData, activeDiff.baseRef) : activeData;
      emit('grove:inspect', {
        type: 'aggregator',
        id,
        label: config.label || id,
        kind: config.kind,
        ref: currentRef,
        ...(hierarchyData ? { scanData: hierarchyData } : {}),
      });
    }
  };

  return {
    ref,
    data,
    activeData,
    diff,
    activeDiff,
    diffBase,
    diffBaseData,
    handleNodeClick,
  };
}
