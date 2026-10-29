import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import { GithubIcon, ExternalLinkIcon, RepoBookIcon, UserIcon, ChevronDownIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { useGroveEvent } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';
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
  useGroveEvent('grove:gitrefresh', reload);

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
    <div ref={menuRef} className='relative inline-flex items-center'>
      <button
        type='button'
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup='menu'
        aria-expanded={menuOpen}
        aria-label={username ? t('git.userMenu', { username }) : t('git.repoMenu')}
        title={username ? t('git.userTitle', { username }) : t('git.repoTitle')}
        className='group inline-flex flex-shrink-0 cursor-pointer items-center gap-[0.45rem] rounded-full border border-white/[0.08] bg-white/[0.04] p-[3px_8px_3px_4px] font-mono text-[12.5px] font-medium text-neutral-100 transition-all duration-150 hover:-translate-y-[0.5px] hover:border-white/20 hover:bg-white/[0.09] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-2'
      >
        <span className='inline-flex items-center text-slate-300'>
          <GithubIcon size={14} />
        </span>
        {avatarUrl && !avatarError ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={avatarUrl}
            alt={username ?? t('git.userAlt')}
            onError={() => setAvatarError(true)}
            className='h-5 w-5 flex-shrink-0 rounded-full border border-white/20 bg-zinc-800 object-cover'
          />
        ) : (
          <span className='inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border border-white/20 bg-emerald-400/15 text-[11px] font-semibold text-emerald-400'>
            {(username ?? displayLabel)[0]?.toUpperCase() ?? 'G'}
          </span>
        )}
        <span>{displayLabel}</span>
        <span
          className={cn(
            'ml-px inline-flex items-center text-white/40 transition-all duration-200 group-hover:text-white/85',
            menuOpen ? 'rotate-180' : 'rotate-0',
          )}
        >
          <ChevronDownIcon size={11} />
        </span>
      </button>

      {menuOpen && (
        <div
          role='region'
          aria-label={t('git.controlsAria')}
          className='absolute right-0 top-[calc(100%+8px)] z-[120] flex w-[380px] max-w-[calc(100vw-2rem)] animate-fade-in flex-col gap-3 rounded-xl border border-white/15 bg-[rgba(13,17,28,0.96)] p-3.5 shadow-[0_16px_40px_-4px_rgba(0,0,0,0.75),0_0_0_1px_rgba(255,255,255,0.06),0_0_24px_rgba(56,189,248,0.08)] backdrop-blur-[20px]'
        >
          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.workingBranch')}
            </span>
            <div className='box-border flex w-full items-center [&>*]:w-full'>
              <BranchSelector branches={branches} offline={offline} />
            </div>
          </div>

          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.visualDiff')}
            </span>
            <div className='box-border flex w-full items-center [&>*]:w-full'>
              <DiffSelector branches={branches} />
            </div>
          </div>

          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.remoteUpstream')}
            </span>
            <div className='box-border flex w-full items-center [&>*]:w-full'>
              <RemoteChip status={status} />
            </div>
          </div>

          {(repoUrl || username) && (
            <>
              <div className='my-0.5 h-px bg-white/[0.08]' />
              <div
                role='menu'
                aria-label={t('git.linksAria')}
                className='box-border flex w-full flex-col gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] p-1'
              >
                {repoUrl && (
                  <a
                    href={repoUrl}
                    target='_blank'
                    rel='noopener noreferrer'
                    role='menuitem'
                    onClick={() => setMenuOpen(false)}
                    title={t('git.openRepo', { label: repoLabel ?? '' })}
                    className='group flex items-center justify-between gap-2.5 rounded-md p-2 font-mono text-[12.5px] text-white/90 no-underline transition-all hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:-outline-offset-1'
                  >
                    <div className='flex items-center gap-2 overflow-hidden [&>svg]:flex-shrink-0 [&>svg]:text-sky-400 [&>svg]:opacity-75 group-hover:[&>svg]:opacity-100'>
                      <RepoBookIcon size={14} />
                      <div className='flex flex-col gap-px overflow-hidden truncate whitespace-nowrap'>
                        <span className='text-[12.5px] font-medium text-slate-100'>{t('git.repository')}</span>
                        {repoLabel && (
                          <span className='truncate whitespace-nowrap text-[11px] text-white/45'>{repoLabel}</span>
                        )}
                      </div>
                    </div>
                    <ExternalLinkIcon size={12} />
                  </a>
                )}

                {username && (
                  <a
                    href={`https://github.com/${username}`}
                    target='_blank'
                    rel='noopener noreferrer'
                    role='menuitem'
                    onClick={() => setMenuOpen(false)}
                    title={t('git.openProfile', { username })}
                    className='group flex items-center justify-between gap-2.5 rounded-md p-2 font-mono text-[12.5px] text-white/90 no-underline transition-all hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:-outline-offset-1'
                  >
                    <div className='flex items-center gap-2 overflow-hidden [&>svg]:flex-shrink-0 [&>svg]:text-sky-400 [&>svg]:opacity-75 group-hover:[&>svg]:opacity-100'>
                      <UserIcon size={14} />
                      <div className='flex flex-col gap-px overflow-hidden truncate whitespace-nowrap'>
                        <span className='text-[12.5px] font-medium text-slate-100'>{t('git.profile')}</span>
                        <span className='truncate whitespace-nowrap text-[11px] text-white/45'>@{username}</span>
                      </div>
                    </div>
                    <ExternalLinkIcon size={12} />
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default GitMenu;
