import { useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useInteractions } from '@/context/InteractionContext';

interface BranchSelectorProps {
  defaultRef?: string;
}

export function BranchSelector({ defaultRef }: BranchSelectorProps = {}) {
  const router = useRouter();
  const { rotated, zoomed, moved } = useInteractions();
  const queryRef = router.query['ref'] as string | undefined;
  const [ref, setRef] = useState<string>(() => {
    // Use URL ref if provided and not HEAD, otherwise default to HEAD
    return queryRef && queryRef !== 'HEAD' ? queryRef : 'HEAD';
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [branches, setBranches] = useState<{ value: string; label: string }[]>([]);

  // Initialize ref from URL query on mount
  useEffect(() => {
    if (queryRef && queryRef !== 'HEAD') {
      setRef(queryRef);
    }
  }, [queryRef]);

  // Fetch branches from API on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/git/branches')
      .then((res) => {
        if (!res.ok) throw new Error('Branches failed: ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) {
          setBranches([
            { value: 'HEAD', label: 'HEAD (current project)' },
            ...result.local.map((b: any) => ({ value: b, label: b })),
            ...result.remote.map((b: any) => ({ value: b, label: b })),
          ]);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
        console.error('Failed to fetch branches:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch scan data when ref changes
  useEffect(() => {
    // Skip if ref is HEAD and no URL ref (default state)
    if (ref === 'HEAD' && !queryRef) return;

    setLoading(true);
    setError(null);
    fetch('/api/git/scan?ref=' + encodeURIComponent(ref))
      .then((res) => {
        if (!res.ok) throw new Error('Scan failed: ' + res.status);
        return res.json();
      })
      .then((result) => {
        // Dispatch custom event to update the tree data
        window.dispatchEvent(
          new CustomEvent('grove:branchchange', {
            detail: { scan: result.scan, ref: result.ref },
          }),
        );
      })
      .catch((err) => {
        setError(err.message);
        console.error('Branch scan error:', err);
      })
      .finally(() => setLoading(false));
  }, [ref, queryRef]);

  const urlRef = queryRef;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRef = e.target.value;
    setRef(newRef);
    // Update URL without reload - keep current path, update query ref
    const currentPathname = window.location.pathname;
    router.push(currentPathname + '?ref=' + encodeURIComponent(newRef));
  };

  if (rotated || zoomed || moved) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 20,
        right: 20,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: 'rgba(0, 0, 0, 0.7)',
        padding: '8px 12px',
        borderRadius: '8px',
        backdropFilter: 'blur(10px)',
      }}
    >
      <span style={{ color: '#fff', fontSize: '12px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>Branch:</span>
      <select
        value={ref}
        onChange={handleChange}
        style={{
          padding: '4px 8px',
          fontSize: '12px',
          background: 'rgba(255, 255, 255, 0.2)',
          color: '#fff',
          border: '1px solid rgba(255, 255, 255, 0.3)',
          borderRadius: '4px',
        }}
      >
        {branches.map((b) => (
          <option key={b.value} value={b.value}>
            {b.label}
          </option>
        ))}
      </select>
      {loading && <span style={{ color: '#888', fontSize: '11px' }}>loading...</span>}
      {error && <span style={{ color: '#f88', fontSize: '11px' }}>{error}</span>}
    </div>
  );
}
