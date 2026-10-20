import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect, ControlStatus } from './AppHeader.style';

interface BranchSelectorProps {
  defaultRef?: string;
}

/**
 * Persistent git ref selector.
 *
 * It owns ONLY the ref selection: the tree is the single owner of the scan
 * fetch (`grove:branchchange` carries just `{ ref }`). Previously both this
 * component and the tree fetched the scan, doubling every branch switch.
 */
export function BranchSelector({ defaultRef }: BranchSelectorProps = {}) {
  const router = useRouter();
  const queryRef = router.query['ref'] as string | undefined;

  const [ref, setRef] = useState<string>(() => defaultRef ?? (queryRef && queryRef !== 'HEAD' ? queryRef : 'HEAD'));
  const [error, setError] = useState<string | null>(null);
  const [branches, setBranches] = useState<{ value: string; label: string }[]>([
    { value: 'HEAD', label: 'HEAD (current project)' },
  ]);

  // Keep the select in sync with deep links (`?ref=<branch>`).
  useEffect(() => {
    if (queryRef) setRef(queryRef);
  }, [queryRef]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/git/branches')
      .then((res) => {
        if (!res.ok) throw new Error('Branches failed: ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (cancelled) return;
        setBranches([
          { value: 'HEAD', label: 'HEAD (current project)' },
          ...result.local.map((b: string) => ({ value: b, label: b })),
          ...result.remote.map((b: string) => ({ value: b, label: b })),
        ]);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
        console.error('Failed to fetch branches:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRef = e.target.value;
    setRef(newRef);
    // Announce the change; the tree fetches the scan for this ref exactly once.
    window.dispatchEvent(new CustomEvent('grove:branchchange', { detail: { ref: newRef } }));
    router.push(window.location.pathname + '?ref=' + encodeURIComponent(newRef));
  };

  return (
    <ControlGroup>
      <ControlLabel htmlFor='branch-select'>Branch</ControlLabel>
      <ControlSelect id='branch-select' value={ref} onChange={handleChange}>
        {branches.map((b) => (
          <option key={b.value} value={b.value}>
            {b.label}
          </option>
        ))}
      </ControlSelect>
      {error && <ControlStatus title={error}>offline</ControlStatus>}
    </ControlGroup>
  );
}
