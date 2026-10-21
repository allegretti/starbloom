import React, { useCallback, useEffect, useState } from 'react';
import {
  ToolbarBar,
  ToolbarLeft,
  ToolbarRight,
  ToolbarDivider,
  GitLogoAnchor,
  UserChip,
  UserAvatar,
  UserFallbackAvatar,
  RepoLink,
} from './GitToolbar.style';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import { GithubIcon, ExternalLinkIcon } from './NavIcons';
import type { BranchLists, GitStatus } from '../../../server/git.mjs';

async function readJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) return null;
  return (await response.json().catch(() => null)) as T | null;
}

export interface GitToolbarProps {
  branches?: BranchLists | null;
  status?: GitStatus | null;
  offline?: boolean;
}

export function GitToolbar({
  branches: initialBranches = null,
  status: initialStatus = null,
  offline: initialOffline = false,
}: GitToolbarProps = {}) {
  const [branches, setBranches] = useState<BranchLists | null>(initialBranches);
  const [status, setStatus] = useState<GitStatus | null>(initialStatus);
  const [offline, setOffline] = useState(initialOffline);
  const [revision, setRevision] = useState(0);
  const [avatarError, setAvatarError] = useState(false);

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

  // Extract GitHub user handle from status.user or from remote webUrl
  const username =
    status?.user?.username ||
    (status?.remote?.webUrl ? status.remote.webUrl.match(/^https:\/\/github\.com\/([^/]+)/)?.[1] : null) ||
    null;

  const repoUrl = status?.remote?.webUrl ?? null;
  const repoLabel = status?.remote?.label ?? null;
  const avatarUrl = username ? `https://github.com/${username}.png` : null;

  return (
    <ToolbarBar role='toolbar' aria-label='Git repository toolbar'>
      <ToolbarLeft>
        <GitLogoAnchor
          href={repoUrl ?? 'https://github.com'}
          target='_blank'
          rel='noopener noreferrer'
          title={repoUrl ? `Repository: ${repoLabel}` : 'GitHub'}
        >
          <GithubIcon size={15} />
        </GitLogoAnchor>

        <ToolbarDivider />

        <BranchSelector branches={branches} offline={offline} />
        <DiffSelector branches={branches} />
        <RemoteChip status={status} />
      </ToolbarLeft>

      <ToolbarRight>
        {repoUrl && repoLabel && (
          <RepoLink href={repoUrl} target='_blank' rel='noopener noreferrer' title='Open repository in GitHub'>
            <span>{repoLabel}</span>
            <ExternalLinkIcon size={12} />
          </RepoLink>
        )}

        {username && (
          <UserChip
            href={`https://github.com/${username}`}
            target='_blank'
            rel='noopener noreferrer'
            title={`GitHub profile: @${username}`}
          >
            {avatarUrl && !avatarError ? (
              <UserAvatar src={avatarUrl} alt={username} onError={() => setAvatarError(true)} />
            ) : (
              <UserFallbackAvatar>{username[0]?.toUpperCase() ?? 'G'}</UserFallbackAvatar>
            )}
            <span>{username}</span>
          </UserChip>
        )}
      </ToolbarRight>
    </ToolbarBar>
  );
}

export default GitToolbar;
