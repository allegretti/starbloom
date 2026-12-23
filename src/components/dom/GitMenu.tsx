import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { BranchSelector } from './BranchSelector';
import { DiffSelector, useDiffPersistence, type DiffResultDetail } from './DiffSelector';
import { RemoteChip } from './RemoteChip';
import { ExternalLinkIcon, RepoBookIcon, ChevronDownIcon, FolderIcon, ForgeIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import { detectGitForge, extractForgeUsername } from '@/lib/gitForge';
import { getAuthorColor, getAuthorInitials } from '@/lib/authorColorMap';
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
  const router = useRouter();
  const [branches, setBranches] = useState<BranchLists | null>(initialBranches);
  const [status, setStatus] = useState<GitStatus | null>(initialStatus);
  const [offline, setOffline] = useState(initialOffline);
  const [revision, setRevision] = useState(0);
  const [avatarError, setAvatarError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const queryRef = router?.query?.['ref'] as string | undefined;
  const [currentBranch, setCurrentBranch] = useState<string>(queryRef || 'WORKTREE');
  const explicitBranchRef = useRef(Boolean(queryRef));
  const [activeDiff, setActiveDiff] = useState<{ baseRef: string; total: number } | null>(null);

  useDiffPersistence();

  useEffect(() => {
    if (queryRef) {
      explicitBranchRef.current = true;
      setCurrentBranch(queryRef);
    }
  }, [queryRef]);

  useEffect(() => {
    if (!explicitBranchRef.current && !currentBranch && branches?.local && branches.local.length > 0) {
      const preferred = branches.local.includes('main') ? 'main' : branches.local[0]!;
      setCurrentBranch(preferred);
    }
  }, [branches, currentBranch]);

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (detail?.ref) {
      explicitBranchRef.current = true;
      setCurrentBranch(detail.ref);
      setActiveDiff(null);
    }
  });

  useStarBloomEvent<DiffResultDetail | null>('starbloom:diffresult', (detail) => {
    if (detail) {
      setActiveDiff({
        baseRef: detail.baseRef,
        total: (Number(detail.added) || 0) + (Number(detail.removed) || 0) + (Number(detail.modified) || 0),
      });
    } else {
      setActiveDiff(null);
    }
  });

  useStarBloomEvent<{ base?: string | null }>('starbloom:diffbasechange', (detail) => {
    if (!detail?.base) {
      setActiveDiff(null);
    }
  });

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([readJson<BranchLists>('/api/git/branches'), readJson<GitStatus>('/api/git/status')])
      .then(([branchData, statusData]) => {
        if (cancelled) return;
        const isGitRepo = statusData?.isGit !== false && branchData?.isGit !== false;
        emit('starbloom:gitstatus', { isGit: isGitRepo, status: statusData });
        if (branchData && Array.isArray(branchData.local) && Array.isArray(branchData.remote)) {
          setBranches(branchData);
          setOffline(false);
        } else {
          setOffline(true);
        }
        setStatus(statusData && 'remote' in statusData ? statusData : null);
      })
      .catch(() => {
        if (!cancelled) {
          emit('starbloom:gitstatus', { isGit: false, status: null });
          setOffline(true);
          setStatus(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [revision]);

  // A finished fetch moves the remote-tracking refs: re-read both.
  useStarBloomEvent('starbloom:gitrefresh', reload);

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

  // Detect remote Git Forge (GitHub, GitLab, Bitbucket, Azure Repos, Codeberg, Gitea, or classic Git)
  const repoUrl = status?.remote?.webUrl ?? null;
  const repoLabel = status?.remote?.label ?? null;
  const forge = detectGitForge(repoUrl, repoLabel);
  const forgeUsername = extractForgeUsername(repoUrl, forge.type);
  const username = status?.user?.username || forgeUsername || null;
  const displayName = status?.user?.name || username || `${forge.name} User`;
  const displayLabel = username ?? repoLabel?.split('/')[1] ?? forge.name;
  const isGit = status?.isGit !== false && branches?.isGit !== false;

  const avatarUrl = forge.supportsAvatar && username ? `https://github.com/${username}.png` : null;
  const authorColor = getAuthorColor(displayName);
  const initials = getAuthorInitials(displayName);
  const profileUrl = username ? forge.getUserProfileUrl(username, repoUrl) : null;

  if (!isGit) {
    return (
      <div ref={menuRef} className='relative inline-flex items-center'>
        <button
          type='button'
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup='menu'
          aria-expanded={menuOpen}
          aria-label={t('git.noGitTitle')}
          title={t('git.noGitDesc')}
          className='group inline-flex flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-mono text-[12px] font-medium text-amber-300 transition-all duration-150 hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-2'>
          <FolderIcon size={14} className='text-amber-400' />
          <span>{t('git.noGitChip')}</span>
          <span
            className={cn(
              'ml-0.5 inline-flex items-center text-amber-300/60 transition-transform duration-200 group-hover:text-amber-200',
              menuOpen ? 'rotate-180' : 'rotate-0',
            )}>
            <ChevronDownIcon size={11} />
          </span>
        </button>

        {menuOpen && (
          <div
            role='region'
            aria-label={t('git.noGitTitle')}
            className='absolute right-0 top-[calc(100%+8px)] z-[120] flex w-[360px] max-w-[calc(100vw-2rem)] animate-fade-in flex-col gap-3 rounded-xl border border-white/15 bg-[rgba(13,17,28,0.96)] p-3.5 shadow-[0_16px_40px_-4px_rgba(0,0,0,0.75),0_0_0_1px_rgba(255,255,255,0.06),0_0_24px_rgba(245,158,11,0.08)] backdrop-blur-[20px]'>
            {/* Header */}
            <div className='flex items-center gap-2.5 border-b border-white/[0.08] pb-2.5'>
              <div className='flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400'>
                <FolderIcon size={18} />
              </div>
              <div className='flex flex-col'>
                <span className='text-[13px] font-semibold text-white'>{t('git.noGitTitle')}</span>
                <span className='text-[11px] text-white/50'>{t('git.noGitSubtitle')}</span>
              </div>
            </div>

            {/* Explanation & instructions */}
            <div className='flex flex-col gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[12px] leading-relaxed text-white/70'>
              <p>{t('git.noGitDesc')}</p>
              <div className='select-all rounded border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-emerald-400'>
                git init &amp;&amp; git add . &amp;&amp; git commit -m &quot;initial commit&quot;
              </div>
              <p className='text-[11px] text-white/50'>{t('git.noGitHint')}</p>
            </div>

            {/* Confirmation of active features */}
            <div className='flex items-center gap-2 text-[11.5px] text-emerald-400/90'>
              <span className='inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse' />
              <span>{t('git.noGitFeaturesActive')}</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={menuRef} className='relative inline-flex items-center'>
      <button
        type='button'
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup='menu'
        aria-expanded={menuOpen}
        aria-label={username ? t('git.userMenu', { username }) : t('git.repoMenu')}
        title={username ? `@${username}` : (status?.user?.name ?? displayLabel)}
        className='group inline-flex flex-shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] p-[3px_8px_3px_5px] font-mono text-[12.5px] font-medium text-neutral-100 transition-all duration-150 hover:-translate-y-[0.5px] hover:border-white/20 hover:bg-white/[0.09] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-2'>
        <span className='inline-flex items-center text-slate-300'>
          <ForgeIcon forge={forge.type} size={16} />
        </span>
        <span className='inline-flex items-center gap-1 text-slate-200' data-testid='git-menu-branch'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
            className='flex-shrink-0 text-sky-400'>
            <line x1='6' y1='3' x2='6' y2='15' />
            <circle cx='18' cy='6' r='3' />
            <circle cx='6' cy='18' r='3' />
            <path d='M18 9a9 9 0 0 1-9 9' />
          </svg>
          <span className='max-w-[130px] truncate'>
            {currentBranch === 'WORKTREE' ? t('branch.worktree') : currentBranch}
          </span>
        </span>
        {activeDiff && (
          <span
            data-testid='git-menu-diff-badge'
            title={`${t('git.visualDiff')}: ${activeDiff.baseRef}`}
            className='inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-px font-mono text-[10px] font-semibold leading-none text-amber-300'>
            Δ {activeDiff.total}
          </span>
        )}
        {avatarUrl && !avatarError ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={avatarUrl}
            alt={username ?? t('git.userAlt')}
            onError={() => setAvatarError(true)}
            className='h-6 w-6 flex-shrink-0 rounded-full border border-white/20 bg-zinc-800 object-cover'
          />
        ) : (
          <span
            className='inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-white/20 text-[11px] font-semibold'
            style={{
              backgroundColor: `${authorColor}28`,
              borderColor: `${authorColor}50`,
              color: authorColor,
            }}>
            {initials}
          </span>
        )}
        <span
          className={cn(
            'ml-0.5 inline-flex items-center text-white/40 transition-all duration-200 group-hover:text-white/85',
            menuOpen ? 'rotate-180' : 'rotate-0',
          )}>
          <ChevronDownIcon size={11} />
        </span>
      </button>

      {menuOpen && (
        <div
          role='region'
          aria-label={t('git.controlsAria')}
          className='absolute right-0 top-[calc(100%+8px)] z-[120] flex w-[380px] max-w-[calc(100vw-2rem)] animate-fade-in flex-col gap-3 rounded-xl border border-white/15 bg-[rgba(13,17,28,0.96)] p-3.5 shadow-[0_16px_40px_-4px_rgba(0,0,0,0.75),0_0_0_1px_rgba(255,255,255,0.06),0_0_24px_rgba(56,189,248,0.08)] backdrop-blur-[20px]'>
          {/* 1. FORGE USER / AUTHOR */}
          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.userSection', { forge: forge.name }).toUpperCase()}
            </span>
            {profileUrl ? (
              <a
                href={profileUrl}
                target='_blank'
                rel='noopener noreferrer'
                role='link'
                onClick={() => setMenuOpen(false)}
                title={t('git.openProfile', { username: username ?? '' })}
                className='group flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-white/90 no-underline transition-all hover:border-white/20 hover:bg-white/[0.08] hover:text-white'>
                <span className='text-[13px] font-medium text-slate-100 group-hover:text-white'>{displayName}</span>
                {username && (
                  <span className='font-mono text-[12px] text-white/50 group-hover:text-white/70'>@{username}</span>
                )}
                <span className='ml-auto text-slate-400 opacity-75 group-hover:opacity-100 group-hover:text-white'>
                  <ExternalLinkIcon size={13} />
                </span>
              </a>
            ) : (
              <div className='flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-white/90'>
                <span className='text-[13px] font-medium text-slate-100'>{displayName}</span>
                {status?.user?.email && (
                  <span className='font-mono text-[11px] text-white/45'>&lt;{status.user.email}&gt;</span>
                )}
              </div>
            )}
          </div>

          {/* 2. BRANCH DE TRABALHO */}
          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.workingBranch')}
            </span>
            <div className='box-border flex w-full items-center [&>*]:w-full'>
              <BranchSelector branches={branches} offline={offline} />
            </div>
          </div>

          {/* 3. UPSTREAM REMOTO */}
          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.remoteUpstream')}
            </span>
            <div className='box-border flex w-full items-center [&>*]:w-full'>
              {status?.remote ? (
                <RemoteChip status={status} />
              ) : (
                <div className='flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[12px] text-white/50'>
                  <span className='inline-block h-1.5 w-1.5 rounded-full bg-slate-500' />
                  <span>{t('remote.noRemote')}</span>
                </div>
              )}
            </div>
          </div>

          {/* 4. DIFF VISUAL DO GIT */}
          <div className='flex w-full flex-col gap-1.5'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-white/45'>
              {t('git.visualDiff')}
            </span>
            <div className='box-border flex w-full flex-col items-stretch [&>*]:w-full'>
              <DiffSelector branches={branches} />
            </div>
          </div>

          {/* 5. REPOSITÓRIO */}
          {repoUrl && (
            <>
              <div className='my-0.5 h-px bg-white/[0.08]' />
              <div
                role='menu'
                aria-label={t('git.linksAria')}
                className='box-border flex w-full flex-col rounded-lg border border-white/[0.06] bg-white/[0.02] p-1'>
                <a
                  href={repoUrl}
                  target='_blank'
                  rel='noopener noreferrer'
                  role='menuitem'
                  onClick={() => setMenuOpen(false)}
                  title={t('git.openRepo', { label: repoLabel ?? '' })}
                  className='group flex items-center justify-between gap-2.5 rounded-md p-2 font-mono text-[12.5px] text-white/90 no-underline transition-all hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:-outline-offset-1'>
                  <div className='flex items-center gap-2 overflow-hidden [&>svg]:flex-shrink-0 [&>svg]:text-sky-400 [&>svg]:opacity-75 group-hover:[&>svg]:opacity-100'>
                    <RepoBookIcon size={14} />
                    <div className='flex flex-col gap-px overflow-hidden truncate whitespace-nowrap'>
                      <span className='text-[12.5px] font-medium text-slate-100'>
                        {t('git.repository')} ({forge.name})
                      </span>
                      {repoLabel && (
                        <span className='truncate whitespace-nowrap text-[11px] text-white/45'>{repoLabel}</span>
                      )}
                    </div>
                  </div>
                  <ExternalLinkIcon size={12} />
                </a>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default GitMenu;
