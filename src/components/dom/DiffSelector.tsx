import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect } from './Controls';
import { GitCompareIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import type { BranchLists } from '../../../server/git.mjs';

export type DiffLayer = 'all' | 'added' | 'removed' | 'modified';

export interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
  modified: number;
}

export interface DiffIsolateDetail {
  isolate: boolean;
}

export interface DiffFilterDetail {
  layer: DiffLayer;
}

export interface DiffSubgraphFocusDetail {
  layer?: DiffLayer;
}

interface DiffSelectorProps {
  branches: BranchLists | null;
}

const TONE_CLASSES: Record<'added' | 'removed' | 'modified', { active: string; inactive: string }> = {
  added: {
    active: 'bg-emerald-500/20 border-emerald-400 text-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.35)]',
    inactive:
      'bg-white/5 border-white/10 text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-400 hover:text-white',
  },
  removed: {
    active: 'bg-rose-500/20 border-rose-400 text-rose-400 shadow-[0_0_8px_rgba(248,113,113,0.35)]',
    inactive: 'bg-white/5 border-white/10 text-rose-400 hover:bg-rose-500/15 hover:border-rose-400 hover:text-white',
  },
  modified: {
    active: 'bg-amber-500/20 border-amber-400 text-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.35)]',
    inactive: 'bg-white/5 border-white/10 text-amber-400 hover:bg-amber-500/15 hover:border-amber-400 hover:text-white',
  },
};

interface PersistedDiffSelectorState {
  currentRef: string;
  base: string;
  result: DiffResultDetail | null;
  isIsolated: boolean;
  activeLayer: DiffLayer;
}

const DEFAULT_PERSISTED_STATE: PersistedDiffSelectorState = {
  currentRef: 'WORKTREE',
  base: '',
  result: null,
  isIsolated: false,
  activeLayer: 'all',
};

let lastDiffSelectorState: PersistedDiffSelectorState = { ...DEFAULT_PERSISTED_STATE };
let persistenceMountCount = 0;

/**
 * Reset persisted module-level DiffSelector state (intended for tests).
 */
export function resetDiffSelectorState(): void {
  lastDiffSelectorState = { ...DEFAULT_PERSISTED_STATE };
}

/**
 * Keeps persisted diff state and the global `I` isolation shortcut active
 * even when the `GitMenu` dropdown is closed and `DiffSelector` is unmounted.
 */
export function useDiffPersistence(): void {
  useEffect(() => {
    persistenceMountCount += 1;
    return () => {
      persistenceMountCount = Math.max(0, persistenceMountCount - 1);
    };
  }, []);

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) {
      const hadActiveFilter = lastDiffSelectorState.isIsolated || lastDiffSelectorState.activeLayer !== 'all';
      lastDiffSelectorState = {
        ...DEFAULT_PERSISTED_STATE,
        currentRef: detail.ref,
      };
      if (hadActiveFilter) {
        emit('starbloom:diffisolate', { isolate: false });
        emit('starbloom:difffilter', { layer: 'all' });
      }
    }
  });

  useStarBloomEvent<DiffResultDetail | null>('starbloom:diffresult', (detail) => {
    lastDiffSelectorState = {
      ...lastDiffSelectorState,
      result: detail ?? null,
      ...(detail ? {} : { isIsolated: false, activeLayer: 'all' }),
    };
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || target?.isContentEditable) return;

      const res = lastDiffSelectorState.result;
      const hasChanges = Boolean(res && (res.added > 0 || res.removed > 0 || res.modified > 0));
      if ((e.key === 'i' || e.key === 'I') && hasChanges) {
        e.preventDefault();
        const next = !lastDiffSelectorState.isIsolated;
        lastDiffSelectorState = { ...lastDiffSelectorState, isIsolated: next };
        emit('starbloom:diffisolate', { isolate: next });
        if (next) {
          emit('starbloom:diffsubgraphfocus', { layer: lastDiffSelectorState.activeLayer });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}

/**
 * "Compare with…" control.
 *
 * Owns base-ref selection, diff layer filtering (all/added/modified/removed),
 * and subgraph isolation mode with camera auto-focus.
 */
export function DiffSelector({ branches }: DiffSelectorProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const queryRef = router.query['ref'] as string | undefined;
  const resolvedRef = queryRef || 'WORKTREE';
  const matchesCached = lastDiffSelectorState.currentRef === resolvedRef;

  const [currentRef, setCurrentRef] = useState<string>(resolvedRef);

  useEffect(() => {
    if (queryRef) setCurrentRef(queryRef);
  }, [queryRef]);

  const [base, setBase] = useState(() => (matchesCached ? lastDiffSelectorState.base : ''));
  const [result, setResult] = useState<DiffResultDetail | null>(() =>
    matchesCached ? lastDiffSelectorState.result : null,
  );
  const [isIsolated, setIsIsolated] = useState(() => (matchesCached ? lastDiffSelectorState.isIsolated : false));
  const [activeLayer, setActiveLayer] = useState<DiffLayer>(() =>
    matchesCached ? lastDiffSelectorState.activeLayer : 'all',
  );

  useEffect(() => {
    lastDiffSelectorState = {
      currentRef,
      base,
      result,
      isIsolated,
      activeLayer,
    };
  }, [currentRef, base, result, isIsolated, activeLayer]);

  const hasChanges = Boolean(result && (result.added > 0 || result.removed > 0 || result.modified > 0));

  const handleToggleIsolate = useCallback(() => {
    setIsIsolated((prev) => {
      const next = !prev;
      emit('starbloom:diffisolate', { isolate: next });
      if (next) {
        emit('starbloom:diffsubgraphfocus', { layer: activeLayer });
      }
      return next;
    });
  }, [activeLayer]);

  const handleSelectLayer = (layer: 'added' | 'removed' | 'modified') => {
    const nextLayer: DiffLayer = activeLayer === layer ? 'all' : layer;
    setActiveLayer(nextLayer);
    emit('starbloom:difffilter', { layer: nextLayer });
    emit('starbloom:diffsubgraphfocus', { layer: nextLayer });
  };

  const handleResetLayer = () => {
    setActiveLayer('all');
    emit('starbloom:difffilter', { layer: 'all' });
    emit('starbloom:diffsubgraphfocus', { layer: 'all' });
  };

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) setCurrentRef(detail.ref);
    setBase('');
    setResult(null);
    setIsIsolated(false);
    setActiveLayer('all');
    emit('starbloom:diffisolate', { isolate: false });
    emit('starbloom:difffilter', { layer: 'all' });
  });

  useStarBloomEvent<DiffResultDetail | null>('starbloom:diffresult', (detail) => {
    setResult(detail ?? null);
    if (!detail) {
      setIsIsolated(false);
      setActiveLayer('all');
    }
  });

  useStarBloomEvent<DiffIsolateDetail>('starbloom:diffisolate', (detail) => {
    if (detail && typeof detail.isolate === 'boolean') {
      setIsIsolated(detail.isolate);
    }
  });

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setBase(value);
    setResult(null);
    setIsIsolated(false);
    setActiveLayer('all');
    emit('starbloom:diffisolate', { isolate: false });
    emit('starbloom:difffilter', { layer: 'all' });
    emit('starbloom:diffbasechange', { base: value || null });
  };

  // Keyboard shortcut I is handled persistently by useDiffPersistence() when mounted in GitMenu;
  // keep a local fallback only if DiffSelector is rendered standalone in tests.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (persistenceMountCount > 0) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || target?.isContentEditable) return;

      if ((e.key === 'i' || e.key === 'I') && hasChanges) {
        e.preventDefault();
        handleToggleIsolate();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasChanges, handleToggleIsolate]);

  // Comparing a ref with itself is meaningless, so it is left out.
  const local = (branches?.local ?? []).filter((branch) => branch !== currentRef);
  const remote = (branches?.remote ?? []).filter((branch) => branch !== currentRef);
  const offersHead = branches !== null && currentRef !== 'HEAD';
  const offersWorktree = branches !== null && currentRef !== 'WORKTREE';
  const empty = !branches || (!offersHead && !offersWorktree && local.length === 0 && remote.length === 0);

  return (
    <>
      <ControlGroup>
        <ControlLabel htmlFor='diff-select'>
          <GitCompareIcon size={12} />
          {t('diff.label')}
        </ControlLabel>
        <ControlSelect id='diff-select' value={base} onChange={handleChange} disabled={empty}>
          <option value=''>{t('diff.off')}</option>
          {offersWorktree && <option value='WORKTREE'>{t('diff.worktree')}</option>}
          {offersHead && <option value='HEAD'>HEAD</option>}
          {local.length > 0 && (
            <optgroup label={t('diff.localGroup')}>
              {local.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </optgroup>
          )}
          {remote.length > 0 && (
            <optgroup label={t('diff.remoteGroup')}>
              {remote.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </optgroup>
          )}
        </ControlSelect>
      </ControlGroup>

      {result && (
        <div className='inline-flex select-none items-center gap-1' data-testid='diff-badges-container'>
          {hasChanges && (
            <button
              type='button'
              onClick={handleToggleIsolate}
              title={isIsolated ? t('diff.showFull') : t('diff.isolate')}
              aria-pressed={isIsolated}
              data-testid='diff-isolate-button'
              className={cn(
                'inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded border px-2 text-[11px] font-semibold outline-none transition-all active:scale-95',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--starbloom-accent,#38bdf8)] focus-visible:outline-offset-1',
                isIsolated
                  ? 'border-sky-400 bg-sky-500/20 text-sky-100 shadow-[0_0_8px_rgba(56,189,248,0.4)]'
                  : 'border-white/15 bg-white/5 text-slate-400 hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white',
              )}>
              <svg
                width='11'
                height='11'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'>
                <circle cx='12' cy='12' r='10' />
                <line x1='22' y1='12' x2='18' y2='12' />
                <line x1='6' y1='12' x2='2' y2='12' />
                <line x1='12' y1='6' x2='12' y2='2' />
                <line x1='12' y1='22' x2='12' y2='18' />
              </svg>
              <span>{isIsolated ? t('diff.isolated') : t('diff.isolateShort')}</span>
            </button>
          )}

          {activeLayer !== 'all' && (
            <button
              type='button'
              onClick={handleResetLayer}
              title={t('diff.resetFilter')}
              data-testid='diff-reset-layer'
              className='cursor-pointer rounded border border-white/15 bg-white/10 px-1.5 py-px text-[10px] font-semibold text-slate-300 transition-all hover:bg-white/20 hover:text-white'>
              {t('common.all')}
            </button>
          )}

          {result.added > 0 && (
            <button
              type='button'
              onClick={() => handleSelectLayer('added')}
              title={t('diff.addedTitle', { count: result.added })}
              data-testid='diff-badge-added'
              className={cn(
                'inline-flex cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums outline-none transition-all active:scale-[0.94]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--starbloom-accent,#38bdf8)] focus-visible:outline-offset-1',
                activeLayer === 'added' ? TONE_CLASSES.added.active : TONE_CLASSES.added.inactive,
              )}>
              +{result.added}
            </button>
          )}
          {result.removed > 0 && (
            <button
              type='button'
              onClick={() => handleSelectLayer('removed')}
              title={t('diff.removedTitle', { count: result.removed })}
              data-testid='diff-badge-removed'
              className={cn(
                'inline-flex cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums outline-none transition-all active:scale-[0.94]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--starbloom-accent,#38bdf8)] focus-visible:outline-offset-1',
                activeLayer === 'removed' ? TONE_CLASSES.removed.active : TONE_CLASSES.removed.inactive,
              )}>
              −{result.removed}
            </button>
          )}
          {result.modified > 0 && (
            <button
              type='button'
              onClick={() => handleSelectLayer('modified')}
              title={t('diff.modifiedTitle', { count: result.modified })}
              data-testid='diff-badge-modified'
              className={cn(
                'inline-flex cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums outline-none transition-all active:scale-[0.94]',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--starbloom-accent,#38bdf8)] focus-visible:outline-offset-1',
                activeLayer === 'modified' ? TONE_CLASSES.modified.active : TONE_CLASSES.modified.inactive,
              )}>
              ~{result.modified}
            </button>
          )}
          {!hasChanges && (
            <span
              title={t('diff.noChanges')}
              className='inline-flex items-center rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-400'>
              +0 −0
            </span>
          )}
        </div>
      )}
    </>
  );
}

export default DiffSelector;
