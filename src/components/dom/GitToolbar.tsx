import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ToolbarBar,
  ToolbarLeft,
  ToolbarRight,
  UserMenuWrapper,
  UserChipButton,
  UserChevron,
  UserAvatar,
  UserFallbackAvatar,
  UserDropdown,
  UserDropdownItem,
  UserDropdownItemLeft,
  UserDropdownLabel,
  UserDropdownTitle,
  UserDropdownSubtitle,
  UserDropdownDivider,
  GitPopoverCard,
  GitPopoverSection,
  GitSectionLabel,
  GitSectionContent,
} from './GitToolbar.style';
import { GlobalNav } from './AppHeader';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import { GithubIcon, ExternalLinkIcon, RepoBookIcon, UserIcon, ChevronDownIcon } from './NavIcons';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  // Close dropdown on click outside or Escape key
  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent | PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  // Extract GitHub user handle from status.user or from remote webUrl
  const username =
    status?.user?.username ||
    (status?.remote?.webUrl ? status.remote.webUrl.match(/^https:\/\/github\.com\/([^/]+)/)?.[1] : null) ||
    null;

  const repoUrl = status?.remote?.webUrl ?? null;
  const repoLabel = status?.remote?.label ?? null;
  const avatarUrl = username ? `https://github.com/${username}.png` : null;
  const displayLabel = username ?? repoLabel?.split('/')[1] ?? 'Git';

  return (
    <ToolbarBar
      role='toolbar'
      aria-label='Navigation and git repository toolbar'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <ToolbarLeft>
        <GlobalNav />
      </ToolbarLeft>

      <ToolbarRight>
        <UserMenuWrapper ref={menuRef}>
          <UserChipButton
            type='button'
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup='menu'
            aria-expanded={menuOpen}
            aria-label={username ? `User menu for @${username}` : 'Git repository menu'}
            title={username ? `@${username} (Git repository & controls)` : 'Git repository & controls'}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', color: '#cbd5e1' }}>
              <GithubIcon size={14} />
            </span>
            {avatarUrl && !avatarError ? (
              <UserAvatar src={avatarUrl} alt={username ?? 'User'} onError={() => setAvatarError(true)} />
            ) : (
              <UserFallbackAvatar>{(username ?? displayLabel)[0]?.toUpperCase() ?? 'G'}</UserFallbackAvatar>
            )}
            <span>{displayLabel}</span>
            <UserChevron $open={menuOpen}>
              <ChevronDownIcon size={11} />
            </UserChevron>
          </UserChipButton>

          {menuOpen && (
            <GitPopoverCard role='region' aria-label='Git repository controls'>
              {(repoUrl || username) && (
                <UserDropdown role='menu' aria-label='User and repository links'>
                  {repoUrl && (
                    <UserDropdownItem
                      href={repoUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      role='menuitem'
                      onClick={() => setMenuOpen(false)}
                      title={`Open repository ${repoLabel ?? ''} on GitHub`}
                    >
                      <UserDropdownItemLeft>
                        <RepoBookIcon size={14} />
                        <UserDropdownLabel>
                          <UserDropdownTitle>Repository</UserDropdownTitle>
                          {repoLabel && <UserDropdownSubtitle>{repoLabel}</UserDropdownSubtitle>}
                        </UserDropdownLabel>
                      </UserDropdownItemLeft>
                      <ExternalLinkIcon size={12} />
                    </UserDropdownItem>
                  )}

                  {repoUrl && username && <UserDropdownDivider />}

                  {username && (
                    <UserDropdownItem
                      href={`https://github.com/${username}`}
                      target='_blank'
                      rel='noopener noreferrer'
                      role='menuitem'
                      onClick={() => setMenuOpen(false)}
                      title={`Open @${username} profile on GitHub`}
                    >
                      <UserDropdownItemLeft>
                        <UserIcon size={14} />
                        <UserDropdownLabel>
                          <UserDropdownTitle>GitHub Profile</UserDropdownTitle>
                          <UserDropdownSubtitle>@{username}</UserDropdownSubtitle>
                        </UserDropdownLabel>
                      </UserDropdownItemLeft>
                      <ExternalLinkIcon size={12} />
                    </UserDropdownItem>
                  )}
                </UserDropdown>
              )}

              <GitPopoverSection>
                <GitSectionLabel>Working Branch</GitSectionLabel>
                <GitSectionContent>
                  <BranchSelector branches={branches} offline={offline} />
                </GitSectionContent>
              </GitPopoverSection>

              <GitPopoverSection>
                <GitSectionLabel>Visual Git Diff</GitSectionLabel>
                <GitSectionContent>
                  <DiffSelector branches={branches} />
                </GitSectionContent>
              </GitPopoverSection>

              <GitPopoverSection>
                <GitSectionLabel>Remote Upstream</GitSectionLabel>
                <GitSectionContent>
                  <RemoteChip status={status} />
                </GitSectionContent>
              </GitPopoverSection>
            </GitPopoverCard>
          )}
        </UserMenuWrapper>
      </ToolbarRight>
    </ToolbarBar>
  );
}

export default GitToolbar;
