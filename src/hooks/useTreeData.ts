import { useRouter } from 'next/router';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import { useLiveScan } from '@/hooks/useLiveScan';
import type { TreeDiff } from '@/components/canvas/Tree';
import { diffScans, getDiffLayoutData } from '@/lib/gitDiff';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';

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
  useLiveScan(3042);

  const [previewDiff, setPreviewDiff] = useState<TreeDiff | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const urlRef = router.query['ref'] as string | undefined;
    setRef(urlRef || 'WORKTREE');
  }, [router.query]);

  useEffect(() => {
    emit('starbloom:treedatarequest');
  }, []);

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
          emit('starbloom:scandata', result.scan);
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

  useStarBloomEvent('starbloom:gitrefresh', () => setRevision((value) => value + 1));

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) setRef(detail.ref);
    setDiffBase(null);
    setDiffBaseData(null);
  });

  useStarBloomEvent<{ base?: string | null }>('starbloom:diffbasechange', (detail) => {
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

  const diff = useMemo<TreeDiff | null>(
    () => (diffBase && diffBaseData ? { baseRef: diffBase, base: diffBaseData } : null),
    [diffBase, diffBaseData],
  );

  useEffect(() => {
    if (!diff || !data) {
      emit<DiffResultDetail | null>('starbloom:diffresult', null);
      return;
    }
    const result = diffScans(diff.base, data, diff.baseRef);
    emit<DiffResultDetail>('starbloom:diffresult', {
      baseRef: diff.baseRef,
      added: result.added.size,
      removed: result.removed.size,
      modified: result.modified.size,
    });
  }, [diff, data]);

  useStarBloomEvent<Record<string, TechConfig>>('starbloom:livescandata', (detail) => {
    if (detail && (ref === 'WORKTREE' || ref === 'HEAD')) {
      setData(detail);
    }
  });

  const activeData = data;
  const activeDiff = diff ?? previewDiff;

  useStarBloomEvent<{ active?: boolean; staggerMs?: number; transitionSec?: number }>(
    'starbloom:previewdiff',
    (detail) => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }

      if (detail?.active === false || !activeData) {
        setPreviewDiff(null);
        emit('starbloom:previewdiffstate', { active: false });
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
      emit('starbloom:previewdiffstate', { active: true });

      const stagger = detail?.staggerMs ?? 300;
      const transMs = (detail?.transitionSec ?? 0.45) * 1000;
      const totalMs = Math.max(3200, Math.min(7500, 900 + stagger * 3 + transMs + 1800));
      previewTimerRef.current = setTimeout(() => {
        setPreviewDiff(null);
        previewTimerRef.current = null;
        emit('starbloom:previewdiffstate', { active: false });
      }, totalMs);
    },
  );

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
    };
  }, []);

  const handleNodeClick = (id: string) => {
    const config = activeData?.[id];
    if (!config) return;

    const currentRef = ref;

    if (config.kind === 'file' || config.kind === 'config') {
      emit('starbloom:inspect', { type: 'file', path: id, ref: currentRef });
    } else if (id.startsWith('script:')) {
      const scriptName = id.slice('script:'.length);
      emit('starbloom:inspect', {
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
      emit('starbloom:inspect', {
        type: 'scripts-group',
        scripts,
      });
    } else if (config.kind === 'dep' || config.kind === 'devDep') {
      emit('starbloom:inspect', {
        type: 'package',
        name: id,
        kind: config.kind,
        version: config.version,
        label: config.label,
      });
    } else if (id === 'package.json') {
      emit('starbloom:inspect', { type: 'file', path: 'package.json', ref: currentRef });
    } else if (config.kind === 'folder' || config.kind === 'group') {
      const hierarchyData =
        activeData && activeDiff ? getDiffLayoutData(activeDiff.base, activeData, activeDiff.baseRef) : activeData;
      emit('starbloom:inspect', {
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
