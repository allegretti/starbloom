import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { HeaderBar, Brand, BrandName, HeaderActions } from './AppHeader.style';
import { NodeGroveLogo } from './NodeGroveLogo';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import type { BranchLists, GitStatus } from '../../../server/git.mjs';

// Type-only import on purpose: `server/` touches node:child_process and must
// never end up in the client bundle.

async function readJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) return null;
  return (await response.json().catch(() => null)) as T | null;
}

/**
 * Persistent top bar: brand on the left, global controls on the right.
 *
 * Lives in `_app.tsx` (not in a page) so it survives route changes and never
 * unmounts with the onboarding card. It fetches the branch lists once and hands
 * them to both selectors instead of each one calling the endpoint.
 */
export function AppHeader() {
  const [branches, setBranches] = useState<BranchLists | null>(null);
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [offline, setOffline] = useState(false);
  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([readJson<BranchLists>('/api/git/branches'), readJson<GitStatus>('/api/git/status')])
      .then(([branchData, statusData]) => {
        if (cancelled) return;
        if (branchData && Array.isArray(branchData.local) && Array.isArray(branchData.remote)) {
          setBranches({ local: branchData.local, remote: branchData.remote });
          setOffline(false);
        } else {
          setOffline(true);
        }
        // `remote` is part of the contract; a 404 page parsed as JSON does not have it.
        setStatus(statusData && 'remote' in statusData ? statusData : null);
      })
      .catch(() => {
        if (!cancelled) {
          setOffline(true);
          setStatus(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [revision]);

  // A finished fetch moves the remote-tracking refs: re-read both.
  useEffect(() => {
    window.addEventListener('grove:gitrefresh', reload);
    return () => window.removeEventListener('grove:gitrefresh', reload);
  }, [reload]);

  return (
    <HeaderBar>
      <Link href='/' passHref legacyBehavior>
        <Brand aria-label='Node Grove home'>
          <NodeGroveLogo size={22} />
          <BrandName>node grove</BrandName>
        </Brand>
      </Link>

      <HeaderActions>
        <RemoteChip status={status} />
        <BranchSelector branches={branches} offline={offline} />
        <DiffSelector branches={branches} />
      </HeaderActions>
    </HeaderBar>
  );
}

export default AppHeader;
