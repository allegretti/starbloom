import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  UserMenuWrapper,
  UserChipButton,
  UserChevron,
  UserAvatar,
  UserFallbackAvatar,
  GitPopoverCard,
  GitPopoverSection,
  GitSectionLabel,
  GitSectionContent,
  GitPopoverDivider,
  GitLinksGroup,
  GitLinkItem,
  GitLinkItemLeft,
  GitLinkLabel,
  GitLinkTitle,
  GitLinkSubtitle,
} from './GitToolbar.style';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import { GithubIcon, ExternalLinkIcon, RepoBookIcon, UserIcon, ChevronDownIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import type { BranchLists, GitStatus } from '../../../server/git.mjs';

async function readJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) return null;
  return (await response.json().catch(() => null)) as T | null;
}

export interface GitMenuProps {
  branches?: BranchLists | null;
  status?: GitStatus | null;
  offline?: boolean;
}

export function GitMenu({
  branches: initialBranches = null,
  status: initialStatus = null,
  offline: initialOffline = false,
}: GitMenuProps = {}) {
  const { t } = useTranslation();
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
    <UserMenuWrapper ref={menuRef}>
      <UserChipButton
        type='button'
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup='menu'
        aria-expanded={menuOpen}
        aria-label={username ? t('git.userMenu', { username }) : t('git.repoMenu')}
        title={username ? t('git.userTitle', { username }) : t('git.repoTitle')}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', color: '#cbd5e1' }}>
          <GithubIcon size={14} />
        </span>
        {avatarUrl && !avatarError ? (
          <UserAvatar src={avatarUrl} alt={username ?? t('git.userAlt')} onError={() => setAvatarError(true)} />
        ) : (
          <UserFallbackAvatar>{(username ?? displayLabel)[0]?.toUpperCase() ?? 'G'}</UserFallbackAvatar>
        )}
        <span>{displayLabel}</span>
        <UserChevron $open={menuOpen}>
          <ChevronDownIcon size={11} />
        </UserChevron>
      </UserChipButton>

      {menuOpen && (
        <GitPopoverCard role='region' aria-label={t('git.controlsAria')}>
          <GitPopoverSection>
            <GitSectionLabel>{t('git.workingBranch')}</GitSectionLabel>
            <GitSectionContent>
              <BranchSelector branches={branches} offline={offline} />
            </GitSectionContent>
          </GitPopoverSection>

          <GitPopoverSection>
            <GitSectionLabel>{t('git.visualDiff')}</GitSectionLabel>
            <GitSectionContent>
              <DiffSelector branches={branches} />
            </GitSectionContent>
          </GitPopoverSection>

          <GitPopoverSection>
            <GitSectionLabel>{t('git.remoteUpstream')}</GitSectionLabel>
            <GitSectionContent>
              <RemoteChip status={status} />
            </GitSectionContent>
          </GitPopoverSection>

          {(repoUrl || username) && (
            <>
              <GitPopoverDivider />
              <GitLinksGroup role='menu' aria-label={t('git.linksAria')}>
                {repoUrl && (
                  <GitLinkItem
                    href={repoUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    role='menuitem'
                    onClick={() => setMenuOpen(false)}
                    title={t('git.openRepo', { label: repoLabel ?? '' })}
                  >
                    <GitLinkItemLeft>
                      <RepoBookIcon size={14} />
                      <GitLinkLabel>
                        <GitLinkTitle>{t('git.repository')}</GitLinkTitle>
                        {repoLabel && <GitLinkSubtitle>{repoLabel}</GitLinkSubtitle>}
                      </GitLinkLabel>
                    </GitLinkItemLeft>
                    <ExternalLinkIcon size={12} />
                  </GitLinkItem>
                )}

                {username && (
                  <GitLinkItem
                    href={`https://github.com/${username}`}
                    target='_blank'
                    rel='noopener noreferrer'
                    role='menuitem'
                    onClick={() => setMenuOpen(false)}
                    title={t('git.openProfile', { username })}
                  >
                    <GitLinkItemLeft>
                      <UserIcon size={14} />
                      <GitLinkLabel>
                        <GitLinkTitle>{t('git.profile')}</GitLinkTitle>
                        <GitLinkSubtitle>@{username}</GitLinkSubtitle>
                      </GitLinkLabel>
                    </GitLinkItemLeft>
                    <ExternalLinkIcon size={12} />
                  </GitLinkItem>
                )}
              </GitLinksGroup>
            </>
          )}
        </GitPopoverCard>
      )}
    </UserMenuWrapper>
  );
}

export default GitMenu;
