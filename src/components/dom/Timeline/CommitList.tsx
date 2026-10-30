import React, { useEffect, useRef, useState } from 'react';
import type { TimelineCommit, TimelineFilter } from '@/lib/timelineTypes';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import TimelineFilters from './TimelineFilters';
import { useTranslation } from '@/i18n/I18nContext';
import { formatDate } from '@/lib/formatDate';
import { cn } from '@/lib/cn';

interface CommitListProps {
  commits: TimelineCommit[];
  filteredCommits: TimelineCommit[];
  activeSha: string | null;
  activeOrderIndex: number;
  onSelectCommit: (sha: string) => void;
  filter: TimelineFilter;
  onFilterChange: (filter: TimelineFilter) => void;
  authors: Array<{ name: string; count: number }>;
  loading?: boolean;
  error?: string | null;
}

export function CommitList({
  commits,
  filteredCommits,
  activeSha,
  activeOrderIndex,
  onSelectCommit,
  filter,
  onFilterChange,
  authors,
  loading,
  error,
}: CommitListProps) {
  const { t, locale } = useTranslation();
  const [activeTab, setActiveTab] = useState<'commits' | 'authors'>('commits');
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeRowRef.current && typeof activeRowRef.current.scrollIntoView === 'function') {
      activeRowRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeSha]);

  const totalCommits = commits.length;

  return (
    <aside
      aria-label={t('timeline.commitHistory')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-[124px] left-3 top-[102px] z-[85] flex w-[320px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-white/10 bg-[rgba(13,17,28,0.92)] shadow-[0_16px_40px_rgba(0,0,0,0.7)] backdrop-blur-[18px]'
    >
      <div className='p-2 pb-0'>
        <div
          role='tablist'
          aria-label={t('timeline.views')}
          className='flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] p-[3px]'
        >
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'commits'}
            onClick={() => setActiveTab('commits')}
            className={cn(
              'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border-none px-2 py-[5px] text-[0.75rem] font-medium transition-all duration-150',
              activeTab === 'commits'
                ? 'bg-purple-400/[0.22] text-white shadow-[0_1px_3px_rgba(0,0,0,0.35)]'
                : 'bg-transparent text-white/60 hover:bg-white/[0.06] hover:text-white',
            )}
          >
            <span>{t('timeline.commits')}</span>
            <small className='rounded-full bg-white/10 px-[5px] py-px text-[0.65rem] text-inherit'>
              {commits.length}
            </small>
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'authors'}
            onClick={() => setActiveTab('authors')}
            className={cn(
              'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border-none px-2 py-[5px] text-[0.75rem] font-medium transition-all duration-150',
              activeTab === 'authors'
                ? 'bg-purple-400/[0.22] text-white shadow-[0_1px_3px_rgba(0,0,0,0.35)]'
                : 'bg-transparent text-white/60 hover:bg-white/[0.06] hover:text-white',
            )}
          >
            <span>{t('timeline.authors')}</span>
            <small className='rounded-full bg-white/10 px-[5px] py-px text-[0.65rem] text-inherit'>
              {authors.length}
            </small>
          </button>
        </div>
      </div>

      {activeTab === 'commits' ? (
        <>
          <header className='grid gap-2 border-b border-white/[0.06] p-3 pb-2.5'>
            <h1 className='m-0 flex items-baseline justify-between text-[0.8rem] font-semibold tracking-wide text-white'>
              <span>{t('timeline.history')}</span>
              <small className='text-[0.7rem] font-normal text-gray-400'>
                {filteredCommits.length}
                {filteredCommits.length !== commits.length && ` / ${commits.length}`}
              </small>
            </h1>
            <TimelineFilters filter={filter} onChange={onFilterChange} authors={authors} />
          </header>

          {filter.author && (
            <div className='p-2 pb-1.5'>
              <div className='flex items-center justify-between rounded-[7px] border border-purple-400/35 bg-purple-400/[0.15] px-2.5 py-1.5 text-[0.72rem] text-purple-200 [&_button]:cursor-pointer [&_button]:border-none [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-[0.72rem] [&_button]:text-white [&_button]:underline'>
                <span>
                  {t('timeline.by')} <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  {t('timeline.clear')}
                </button>
              </div>
            </div>
          )}

          {error ? (
            <p role='alert' className='mx-3 my-4 text-[0.76rem] text-red-300'>
              {error}
            </p>
          ) : loading && commits.length === 0 ? (
            <p className='mx-3 my-4 text-[0.76rem] text-gray-400'>{t('timeline.loading')}</p>
          ) : filteredCommits.length === 0 ? (
            <p className='mx-3 my-4 text-[0.76rem] text-gray-400'>{t('timeline.noCommits')}</p>
          ) : (
            <ol
              role='listbox'
              aria-label={t('timeline.commitsAria')}
              className='m-0 flex-1 list-none overflow-y-auto p-1.5 overscroll-contain [scrollbar-width:thin]'
            >
              {filteredCommits.map((commit, i) => {
                const isActive = commit.sha === activeSha;
                const isPast = i <= activeOrderIndex;
                const authorColor = getAuthorColor(commit.authorName);
                const authorInitials = getAuthorInitials(commit.authorName);
                const authorAvatarUrl = getAuthorAvatarUrl(commit.authorEmail, commit.authorName);

                return (
                  <li key={commit.sha} role='presentation'>
                    <button
                      ref={isActive ? activeRowRef : undefined}
                      type='button'
                      role='option'
                      aria-selected={isActive}
                      onClick={() => onSelectCommit(commit.sha)}
                      className={cn(
                        'relative grid w-full grid-cols-[14px_1fr] gap-x-2 gap-y-0.5 rounded-lg border-0 px-2 py-[7px] text-left transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2',
                        isActive
                          ? 'bg-purple-400/[0.16] hover:bg-purple-400/[0.2]'
                          : 'bg-transparent hover:bg-white/[0.05]',
                        isActive || isPast ? 'opacity-100' : 'opacity-55 hover:opacity-100',
                        'before:absolute before:left-[14px] before:top-0 before:bottom-0 before:w-[2px]',
                        isPast ? 'before:bg-purple-400/45' : 'before:bg-white/[0.08]',
                      )}
                    >
                      <span
                        aria-hidden='true'
                        className={cn(
                          'relative z-10 row-span-2 self-start rounded-full',
                          isActive
                            ? 'mt-0.5 h-3 w-3 bg-purple-400 shadow-[0_0_0_3px_rgba(167,139,250,0.3),0_0_10px_#a78bfa]'
                            : cn('ml-0.5 mt-1 h-2 w-2', isPast ? 'bg-purple-400' : 'bg-gray-700'),
                        )}
                      />
                      <span
                        title={commit.message}
                        className='truncate whitespace-nowrap text-[0.76rem] font-medium leading-[1.3] text-slate-100'
                      >
                        {commit.message || t('timeline.untitled')}
                      </span>
                      <div className='flex items-center gap-1.5 truncate whitespace-nowrap text-[0.66rem] text-gray-400'>
                        {authorAvatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={authorAvatarUrl}
                            alt=''
                            aria-hidden='true'
                            style={{ borderColor: authorColor }}
                            className='h-3.5 w-3.5 flex-shrink-0 rounded-full border bg-slate-900 object-cover'
                          />
                        ) : (
                          <span
                            style={{ backgroundColor: authorColor }}
                            aria-hidden='true'
                            className='inline-flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-full text-[0.55rem] font-bold text-slate-950'
                          >
                            {authorInitials}
                          </span>
                        )}
                        <code className='font-mono text-purple-300'>{commit.shortSha}</code> · {commit.authorName} ·{' '}
                        {formatDate(commit.date, locale)}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      ) : (
        <>
          {filter.author && (
            <div className='p-2 pb-1'>
              <div className='flex items-center justify-between rounded-[7px] border border-purple-400/35 bg-purple-400/[0.15] px-2.5 py-1.5 text-[0.72rem] text-purple-200 [&_button]:cursor-pointer [&_button]:border-none [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-[0.72rem] [&_button]:text-white [&_button]:underline'>
                <span>
                  {t('timeline.activeFilter')} <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  {t('timeline.reset')}
                </button>
              </div>
            </div>
          )}

          {authors.length === 0 ? (
            <p className='mx-3 my-4 text-[0.76rem] text-gray-400'>{t('timeline.noAuthors')}</p>
          ) : (
            <ol
              role='listbox'
              aria-label={t('timeline.contributors')}
              className='m-0 flex flex-1 flex-col gap-1.5 list-none overflow-y-auto p-2 overscroll-contain [scrollbar-width:thin]'
            >
              {authors.map((author) => {
                const isSelected = filter.author === author.name;
                const color = getAuthorColor(author.name);
                const initials = getAuthorInitials(author.name);
                const sampleCommit = commits.find((c) => c.authorName === author.name);
                const avatarUrl = getAuthorAvatarUrl(sampleCommit?.authorEmail, author.name);
                const percent = totalCommits > 0 ? (author.count / totalCommits) * 100 : 0;

                return (
                  <li key={author.name} role='presentation'>
                    <button
                      type='button'
                      role='option'
                      aria-selected={isSelected}
                      onClick={() => {
                        onFilterChange({
                          ...filter,
                          author: isSelected ? null : author.name,
                        });
                      }}
                      className={cn(
                        'flex w-full flex-col gap-1.5 rounded-lg border p-2 px-2.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2',
                        isSelected
                          ? 'border-purple-400/50 bg-purple-400/[0.12]'
                          : 'border-white/[0.06] bg-white/[0.025] hover:border-white/[0.14] hover:bg-white/[0.06]',
                      )}
                    >
                      <div className='flex w-full items-center gap-2'>
                        {avatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={avatarUrl}
                            alt=''
                            aria-hidden='true'
                            style={{ borderColor: color }}
                            className='h-6 w-6 flex-shrink-0 rounded-full border bg-slate-900 object-cover shadow-[0_0_6px_rgba(0,0,0,0.3)]'
                          />
                        ) : (
                          <span
                            style={{ backgroundColor: color }}
                            aria-hidden='true'
                            className='inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold text-slate-950 shadow-[0_0_6px_rgba(0,0,0,0.3)]'
                          >
                            {initials}
                          </span>
                        )}
                        <div className='flex min-w-0 flex-1 flex-col gap-px'>
                          <span
                            title={author.name}
                            className='truncate whitespace-nowrap text-[0.78rem] font-semibold text-gray-100'
                          >
                            {author.name}
                          </span>
                          <span className='text-[0.7rem] font-medium tabular-nums text-purple-400'>
                            {t('timeline.commitCount', { count: author.count })} ({Math.round(percent)}%)
                          </span>
                        </div>
                      </div>
                      <div aria-hidden='true' className='h-1 w-full overflow-hidden rounded-[2px] bg-white/[0.08]'>
                        <div
                          style={{
                            width: `${Math.max(2, Math.min(100, percent))}%`,
                            backgroundColor: color || '#34d399',
                          }}
                          className='h-full rounded-[2px]'
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </aside>
  );
}

export default CommitList;
