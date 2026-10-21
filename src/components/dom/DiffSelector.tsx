import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect, DiffBadge } from './AppHeader.style';
import type { BranchLists } from '../../../server/git.mjs';

interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
  modified: number;
}

interface DiffSelectorProps {
  branches: BranchLists | null;
}

/**
 * "Compare with…" control.
 *
 * Owns only the base-ref selection: it emits `grove:diffbasechange` and the
 * tree computes the diff. The counts come back via `grove:diffresult`, so the
 * DOM never scans the project twice. The branch lists are owned by the header.
 */
export function DiffSelector({ branches }: DiffSelectorProps) {
  const router = useRouter();
  const queryRef = router.query['ref'] as string | undefined;
  const [currentRef, setCurrentRef] = useState<string>(() => queryRef || 'WORKTREE');

  useEffect(() => {
    if (queryRef) setCurrentRef(queryRef);
  }, [queryRef]);

  const [base, setBase] = useState('');
  const [result, setResult] = useState<DiffResultDetail | null>(null);

  useEffect(() => {
    const onBranchChange = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setCurrentRef(detail.ref);
      setBase('');
      setResult(null);
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<DiffResultDetail | null>).detail;
      setResult(detail);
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
    window.dispatchEvent(new CustomEvent('grove:diffbasechange', { detail: { base: value || null } }));
  };

  // Comparing a ref with itself is meaningless, so it is left out.
  const local = (branches?.local ?? []).filter((branch) => branch !== currentRef);
  const remote = (branches?.remote ?? []).filter((branch) => branch !== currentRef);
  const offersHead = branches !== null && currentRef !== 'HEAD';
  const offersWorktree = branches !== null && currentRef !== 'WORKTREE';
  const empty = !branches || (!offersHead && !offersWorktree && local.length === 0 && remote.length === 0);

  return (
    <>
      <ControlGroup>
        <ControlLabel htmlFor='diff-select'>Diff</ControlLabel>
        <ControlSelect id='diff-select' value={base} onChange={handleChange} disabled={empty}>
          <option value=''>off</option>
          {offersWorktree && <option value='WORKTREE'>Working Tree</option>}
          {offersHead && <option value='HEAD'>HEAD</option>}
          {local.length > 0 && (
            <optgroup label='local'>
              {local.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </optgroup>
          )}
          {remote.length > 0 && (
            <optgroup label='remote'>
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
        <>
          {result.added > 0 && (
            <DiffBadge $tone='added' title={`${result.added} node(s) added`}>
              +{result.added}
            </DiffBadge>
          )}
          {result.removed > 0 && (
            <DiffBadge $tone='removed' title={`${result.removed} node(s) removed`}>
              −{result.removed}
            </DiffBadge>
          )}
          {result.modified > 0 && (
            <DiffBadge $tone='modified' title={`${result.modified} node(s) modified`}>
              ~{result.modified}
            </DiffBadge>
          )}
          {result.added === 0 && result.removed === 0 && result.modified === 0 && (
            <DiffBadge $tone='added' title='no changes detected'>
              +0 −0
            </DiffBadge>
          )}
        </>
      )}
    </>
  );
}

export default DiffSelector;
