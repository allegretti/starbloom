import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect, DiffBadge } from './AppHeader.style';

interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
}

/**
 * "Compare with…" control.
 *
 * Owns only the base-ref selection: it emits `grove:diffbasechange` and the
 * tree computes the diff. The counts come back via `grove:diffresult`, so the
 * DOM never scans the project twice.
 */
export function DiffSelector() {
  const router = useRouter();
  const currentRef = (router.query['ref'] as string | undefined) || 'HEAD';

  const [base, setBase] = useState('');
  const [branches, setBranches] = useState<string[]>([]);
  const [result, setResult] = useState<DiffResultDetail | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/git/branches')
      .then((res) => {
        if (!res.ok) throw new Error('Branches failed: ' + res.status);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setBranches(['HEAD', ...(data.local as string[]), ...(data.remote as string[])]);
      })
      .catch(() => {
        // No git available: leave the selector disabled.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onBranchChange = () => {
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

  const options = Array.from(new Set(branches.filter((branch) => branch !== currentRef)));

  return (
    <>
      <ControlGroup>
        <ControlLabel htmlFor='diff-select'>Diff</ControlLabel>
        <ControlSelect id='diff-select' value={base} onChange={handleChange} disabled={options.length === 0}>
          <option value=''>off</option>
          {options.map((branch) => (
            <option key={branch} value={branch}>
              {branch}
            </option>
          ))}
        </ControlSelect>
      </ControlGroup>

      {result && (
        <>
          <DiffBadge $tone='added' title={`${result.added} node(s) added`}>
            +{result.added}
          </DiffBadge>
          <DiffBadge $tone='removed' title={`${result.removed} node(s) removed`}>
            −{result.removed}
          </DiffBadge>
        </>
      )}
    </>
  );
}

export default DiffSelector;
