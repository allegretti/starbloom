import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect } from './AppHeader.style';
import { GitCompareIcon } from './NavIcons';
import {
  DiffBadgesContainer,
  DiffBadgeButton,
  DiffZeroBadge,
  DiffIsolateButton,
  DiffResetLayerButton,
} from './DiffSelector.style';
import { useTranslation } from '@/i18n/I18nContext';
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
  const [currentRef, setCurrentRef] = useState<string>(() => queryRef || 'WORKTREE');

  useEffect(() => {
    if (queryRef) setCurrentRef(queryRef);
  }, [queryRef]);

  const [base, setBase] = useState('');
  const [result, setResult] = useState<DiffResultDetail | null>(null);
  const [isIsolated, setIsIsolated] = useState(false);
  const [activeLayer, setActiveLayer] = useState<DiffLayer>('all');

  const hasChanges = Boolean(result && (result.added > 0 || result.removed > 0 || result.modified > 0));

  const handleToggleIsolate = useCallback(() => {
    setIsIsolated((prev) => {
      const next = !prev;
      window.dispatchEvent(
        new CustomEvent<DiffIsolateDetail>('grove:diffisolate', {
          detail: { isolate: next },
        }),
      );
      if (next) {
        window.dispatchEvent(
          new CustomEvent<DiffSubgraphFocusDetail>('grove:diffsubgraphfocus', {
            detail: { layer: activeLayer },
          }),
        );
      }
      return next;
    });
  }, [activeLayer]);

  const handleSelectLayer = (layer: 'added' | 'removed' | 'modified') => {
    const nextLayer: DiffLayer = activeLayer === layer ? 'all' : layer;
    setActiveLayer(nextLayer);
    window.dispatchEvent(
      new CustomEvent<DiffFilterDetail>('grove:difffilter', {
        detail: { layer: nextLayer },
      }),
    );
    window.dispatchEvent(
      new CustomEvent<DiffSubgraphFocusDetail>('grove:diffsubgraphfocus', {
        detail: { layer: nextLayer },
      }),
    );
  };

  const handleResetLayer = () => {
    setActiveLayer('all');
    window.dispatchEvent(
      new CustomEvent<DiffFilterDetail>('grove:difffilter', {
        detail: { layer: 'all' },
      }),
    );
    window.dispatchEvent(
      new CustomEvent<DiffSubgraphFocusDetail>('grove:diffsubgraphfocus', {
        detail: { layer: 'all' },
      }),
    );
  };

  useEffect(() => {
    const onBranchChange = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setCurrentRef(detail.ref);
      setBase('');
      setResult(null);
      setIsIsolated(false);
      setActiveLayer('all');
      window.dispatchEvent(new CustomEvent<DiffIsolateDetail>('grove:diffisolate', { detail: { isolate: false } }));
      window.dispatchEvent(new CustomEvent<DiffFilterDetail>('grove:difffilter', { detail: { layer: 'all' } }));
    };

    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<DiffResultDetail | null>).detail;
      setResult(detail);
      if (!detail) {
        setIsIsolated(false);
        setActiveLayer('all');
      }
    };

    window.addEventListener('grove:branchchange', onBranchChange);
    window.addEventListener('grove:diffresult', onResult);
    return () => {
      window.removeEventListener('grove:branchchange', onBranchChange);
      window.removeEventListener('grove:diffresult', onResult);
    };
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setBase(value);
    setResult(null);
    setIsIsolated(false);
    setActiveLayer('all');
    window.dispatchEvent(new CustomEvent<DiffIsolateDetail>('grove:diffisolate', { detail: { isolate: false } }));
    window.dispatchEvent(new CustomEvent<DiffFilterDetail>('grove:difffilter', { detail: { layer: 'all' } }));
    window.dispatchEvent(new CustomEvent('grove:diffbasechange', { detail: { base: value || null } }));
  };

  // Keyboard shortcut I to toggle diff isolation when diff has changes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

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
        <DiffBadgesContainer data-testid='diff-badges-container'>
          {hasChanges && (
            <DiffIsolateButton
              type='button'
              $active={isIsolated}
              onClick={handleToggleIsolate}
              title={isIsolated ? t('diff.showFull') : t('diff.isolate')}
              aria-pressed={isIsolated}
              data-testid='diff-isolate-button'
            >
              <svg
                width='11'
                height='11'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <circle cx='12' cy='12' r='10' />
                <line x1='22' y1='12' x2='18' y2='12' />
                <line x1='6' y1='12' x2='2' y2='12' />
                <line x1='12' y1='6' x2='12' y2='2' />
                <line x1='12' y1='22' x2='12' y2='18' />
              </svg>
              <span>{isIsolated ? t('diff.isolated') : t('diff.isolateShort')}</span>
            </DiffIsolateButton>
          )}

          {activeLayer !== 'all' && (
            <DiffResetLayerButton
              type='button'
              onClick={handleResetLayer}
              title={t('diff.resetFilter')}
              data-testid='diff-reset-layer'
            >
              {t('common.all')}
            </DiffResetLayerButton>
          )}

          {result.added > 0 && (
            <DiffBadgeButton
              type='button'
              $tone='added'
              $active={activeLayer === 'added'}
              onClick={() => handleSelectLayer('added')}
              title={t('diff.addedTitle', { count: result.added })}
              data-testid='diff-badge-added'
            >
              +{result.added}
            </DiffBadgeButton>
          )}
          {result.removed > 0 && (
            <DiffBadgeButton
              type='button'
              $tone='removed'
              $active={activeLayer === 'removed'}
              onClick={() => handleSelectLayer('removed')}
              title={t('diff.removedTitle', { count: result.removed })}
              data-testid='diff-badge-removed'
            >
              −{result.removed}
            </DiffBadgeButton>
          )}
          {result.modified > 0 && (
            <DiffBadgeButton
              type='button'
              $tone='modified'
              $active={activeLayer === 'modified'}
              onClick={() => handleSelectLayer('modified')}
              title={t('diff.modifiedTitle', { count: result.modified })}
              data-testid='diff-badge-modified'
            >
              ~{result.modified}
            </DiffBadgeButton>
          )}
          {!hasChanges && <DiffZeroBadge title={t('diff.noChanges')}>+0 −0</DiffZeroBadge>}
        </DiffBadgesContainer>
      )}
    </>
  );
}

export default DiffSelector;
