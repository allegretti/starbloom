import React, { useEffect, useRef, useState } from 'react';
import type { TimelineCommit, TimelineFilter } from '@/lib/timelineTypes';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import TimelineFilters from './TimelineFilters';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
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
  startSha?: string | null;
  endSha?: string | null;
  onSetStartSha?: (sha: string | null) => void;
  onSetEndSha?: (sha: string | null) => void;
}

const COMMIT_WINDOW_SIZE = 200;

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
  startSha,
  endSha,
  onSetStartSha,
  onSetEndSha,
}: CommitListProps) {
  const { t, locale } = useTranslation();
  const { settings } = useSettings();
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

  const excludedSet = new Set(filter.excludedAuthors ?? []);
  const selectedCount = authors.filter((a) => !excludedSet.has(a.name)).length;
  const excludedCount = authors.length - selectedCount;
  const allSelected = authors.length > 0 && selectedCount === authors.length;

  const totalCommits = commits.length;

  const [windowBounds, setWindowBounds] = useState(() => {
    const start = Math.max(0, activeOrderIndex - Math.floor(COMMIT_WINDOW_SIZE / 2));
    return { start, end: start + COMMIT_WINDOW_SIZE };
  });

  useEffect(() => {
    if (filteredCommits.length <= COMMIT_WINDOW_SIZE) {
      setWindowBounds({ start: 0, end: filteredCommits.length });
      return;
    }
    setWindowBounds((prev) => {
      if (activeOrderIndex >= prev.start && activeOrderIndex < prev.end) {
        return {
          start: Math.max(0, Math.min(prev.start, filteredCommits.length - 1)),
          end: Math.min(filteredCommits.length, Math.max(prev.end, prev.start + COMMIT_WINDOW_SIZE)),
        };
      }
      const nextStart = Math.max(
        0,
        Math.min(activeOrderIndex - Math.floor(COMMIT_WINDOW_SIZE / 2), filteredCommits.length - COMMIT_WINDOW_SIZE),
      );
      return {
        start: nextStart,
        end: Math.min(filteredCommits.length, nextStart + COMMIT_WINDOW_SIZE),
      };
    });
  }, [activeOrderIndex, filteredCommits.length]);

  const effectiveStart = filteredCommits.length <= COMMIT_WINDOW_SIZE ? 0 : Math.max(0, windowBounds.start);
  const effectiveEnd =
    filteredCommits.length <= COMMIT_WINDOW_SIZE
      ? filteredCommits.length
      : Math.min(filteredCommits.length, windowBounds.end);
  const visibleCommits = filteredCommits.slice(effectiveStart, effectiveEnd);
  const hiddenBefore = effectiveStart;
  const hiddenAfter = Math.max(0, filteredCommits.length - effectiveEnd);

  return (
    <aside
      aria-label={t('timeline.commitHistory')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='fixed bottom-[124px] left-3 top-[102px] z-[85] flex w-[320px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-white/10 bg-[rgba(13,17,28,0.92)] shadow-[0_16px_40px_rgba(0,0,0,0.7)] backdrop-blur-[18px]'>
      <div className='p-2 pb-0'>
        <div
          role='tablist'
          aria-label={t('timeline.views')}
          className='flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] p-[3px]'>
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
            )}>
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
            )}>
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
            <TimelineFilters filter={filter} onChange={onFilterChange} />
          </header>

          {(filter.author || excludedCount > 0) && (
            <div className='p-2 pb-1.5'>
              <div className='flex items-center justify-between rounded-[7px] border border-purple-400/35 bg-purple-400/[0.15] px-2.5 py-1.5 text-[0.72rem] text-purple-200 [&_button]:cursor-pointer [&_button]:border-none [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-[0.72rem] [&_button]:text-white [&_button]:underline'>
                <span>
                  {filter.author ? (
                    <>
                      {t('timeline.by')} <strong>{filter.author}</strong>
                    </>
                  ) : (
                    t('timeline.authorsHidden', { count: excludedCount })
                  )}
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null, excludedAuthors: [] })}>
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
              className='m-0 flex-1 list-none overflow-y-auto p-1.5 overscroll-contain [scrollbar-width:thin]'>
              {hiddenBefore > 0 && (
                <li role='presentation' className='mb-1 flex justify-center'>
                  <button
                    type='button'
                    data-testid='commit-list-show-earlier'
                    onClick={() =>
                      setWindowBounds((prev) => ({
                        ...prev,
                        start: Math.max(0, prev.start - COMMIT_WINDOW_SIZE),
                      }))
                    }
                    className='w-full cursor-pointer rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[0.68rem] font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white'>
                    {t('timeline.showEarlier', { count: hiddenBefore })}
                  </button>
                </li>
              )}
              {visibleCommits.map((commit, offset) => {
                const i = effectiveStart + offset;
                const isActive = commit.sha === activeSha;
                const isPast = i <= activeOrderIndex;
                const isStart = startSha === commit.sha;
                const isEnd = endSha === commit.sha;
                const authorColor = getAuthorColor(commit.authorName);
                const authorInitials = getAuthorInitials(commit.authorName);
                const authorAvatarUrl = settings.loadRemoteAvatars
                  ? getAuthorAvatarUrl(commit.authorEmail, commit.authorName)
                  : null;

                return (
                  <li key={commit.sha} role='presentation' className='group relative'>
                    <button
                      ref={isActive ? activeRowRef : undefined}
                      type='button'
                      role='option'
                      aria-selected={isActive}
                      onClick={() => onSelectCommit(commit.sha)}
                      className={cn(
                        'relative flex w-full items-center gap-2.5 rounded-lg border-0 px-2 py-2 text-left transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2',
                        isActive
                          ? 'bg-purple-400/[0.18] shadow-[inset_0_0_0_1px_rgba(167,139,250,0.35)]'
                          : 'bg-transparent hover:bg-white/[0.05]',
                        isActive || isPast ? 'opacity-100' : 'opacity-60 hover:opacity-100',
                      )}>
                      {/* Big Author Avatar occupying full height of the list item */}
                      <div className='relative flex-shrink-0'>
                        {authorAvatarUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={authorAvatarUrl}
                            alt=''
                            aria-hidden='true'
                            style={{ borderColor: authorColor }}
                            className={cn(
                              'h-10 w-10 rounded-lg border-2 bg-slate-900 object-cover transition-transform',
                              isActive && 'scale-105 shadow-[0_0_12px_rgba(167,139,250,0.45)]',
                            )}
                          />
                        ) : (
                          <span
                            style={{ backgroundColor: authorColor }}
                            aria-hidden='true'
                            className={cn(
                              'flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white/20 text-xs font-bold text-slate-950 transition-transform',
                              isActive && 'scale-105 shadow-[0_0_12px_rgba(167,139,250,0.45)]',
                            )}>
                            {authorInitials}
                          </span>
                        )}
                        {isActive && (
                          <span
                            aria-hidden='true'
                            className='absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-slate-900 bg-purple-400 shadow-[0_0_8px_#a78bfa]'
                          />
                        )}
                      </div>

                      {/* Text info pushed to the right and squeezed */}
                      <div className='flex min-w-0 flex-1 flex-col justify-center gap-0.5 overflow-hidden'>
                        <span
                          title={commit.message}
                          className='truncate whitespace-nowrap text-[0.78rem] font-semibold leading-tight text-slate-100'>
                          {commit.message || t('timeline.untitled')}
                        </span>
                        <div className='flex items-center gap-1.5 truncate whitespace-nowrap text-[0.66rem] text-slate-400'>
                          <code className='font-mono font-bold text-purple-300'>{commit.shortSha}</code>
                          <span>·</span>
                          <span className='truncate'>{commit.authorName}</span>
                          <span>·</span>
                          <span className='flex-shrink-0'>{formatDate(commit.date, locale)}</span>
                        </div>
                      </div>
                    </button>

                    {(onSetStartSha || onSetEndSha) && (
                      <div
                        className={cn(
                          'absolute right-1.5 top-1.5 flex items-center gap-1 transition-opacity',
                          isStart || isEnd
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
                        )}>
                        {onSetStartSha && (
                          <button
                            type='button'
                            data-testid={`commit-start-${commit.shortSha}`}
                            onClick={() => onSetStartSha(isStart ? null : commit.sha)}
                            title={t('timeline.rangeStartHere')}
                            aria-label={`${t('timeline.rangeStartHere')} (${commit.shortSha})`}
                            className={cn(
                              'cursor-pointer rounded border px-1 py-[1px] text-[0.58rem] font-semibold leading-tight backdrop-blur-sm',
                              isStart
                                ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-100'
                                : 'border-white/15 bg-slate-900/90 text-slate-300 hover:border-emerald-400/50 hover:text-white',
                            )}>
                            {t('timeline.rangeStartSha')}
                          </button>
                        )}
                        {onSetEndSha && (
                          <button
                            type='button'
                            data-testid={`commit-end-${commit.shortSha}`}
                            onClick={() => onSetEndSha(isEnd ? null : commit.sha)}
                            title={t('timeline.rangeEndHere')}
                            aria-label={`${t('timeline.rangeEndHere')} (${commit.shortSha})`}
                            className={cn(
                              'cursor-pointer rounded border px-1 py-[1px] text-[0.58rem] font-semibold leading-tight backdrop-blur-sm',
                              isEnd
                                ? 'border-amber-400/70 bg-amber-500/25 text-amber-100'
                                : 'border-white/15 bg-slate-900/90 text-slate-300 hover:border-amber-400/50 hover:text-white',
                            )}>
                            {t('timeline.rangeEndSha')}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
              {hiddenAfter > 0 && (
                <li role='presentation' className='mt-1 flex justify-center'>
                  <button
                    type='button'
                    data-testid='commit-list-show-later'
                    onClick={() =>
                      setWindowBounds((prev) => ({
                        ...prev,
                        end: Math.min(filteredCommits.length, prev.end + COMMIT_WINDOW_SIZE),
                      }))
                    }
                    className='w-full cursor-pointer rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[0.68rem] font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white'>
                    {t('timeline.showLater', { count: hiddenAfter })}
                  </button>
                </li>
              )}
            </ol>
          )}
        </>
      ) : (
        <>
          {authors.length > 0 && (
            <div className='flex items-center justify-between border-b border-white/[0.06] px-3 py-2 text-[0.7rem] text-slate-300'>
              <span className='tabular-nums text-slate-400'>
                {selectedCount} / {authors.length}
              </span>
              <button
                type='button'
                onClick={() =>
                  onFilterChange({
                    ...filter,
                    author: null,
                    excludedAuthors: allSelected ? authors.map((a) => a.name) : [],
                  })
                }
                className='cursor-pointer border-none bg-transparent p-0 text-[0.7rem] font-medium text-purple-300 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'>
                {allSelected ? t('timeline.deselectAll') : t('timeline.selectAll')}
              </button>
            </div>
          )}

          {authors.length === 0 ? (
            <p className='mx-3 my-4 text-[0.76rem] text-gray-400'>{t('timeline.noAuthors')}</p>
          ) : (
            <ol
              role='list'
              aria-label={t('timeline.contributors')}
              className='m-0 flex flex-1 flex-col gap-1.5 list-none overflow-y-auto p-2 overscroll-contain [scrollbar-width:thin]'>
              {authors.map((author) => {
                const isIncluded = !excludedSet.has(author.name);
                const color = getAuthorColor(author.name);
                const initials = getAuthorInitials(author.name);
                const sampleCommit = commits.find((c) => c.authorName === author.name);
                const avatarUrl = settings.loadRemoteAvatars
                  ? getAuthorAvatarUrl(sampleCommit?.authorEmail, author.name)
                  : null;
                const percent = totalCommits > 0 ? (author.count / totalCommits) * 100 : 0;

                return (
                  <li key={author.name}>
                    <label
                      className={cn(
                        'flex w-full flex-col gap-1.5 rounded-lg border p-2 px-2.5 text-left transition-all duration-150 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-purple-400 focus-within:outline-offset-2',
                        isIncluded
                          ? 'border-purple-400/35 bg-purple-400/[0.08] opacity-100 hover:border-purple-400/50 hover:bg-purple-400/[0.12]'
                          : 'border-white/[0.06] bg-white/[0.02] opacity-45 hover:border-white/[0.14] hover:opacity-75',
                      )}>
                      <div className='flex w-full items-center gap-2'>
                        <input
                          type='checkbox'
                          checked={isIncluded}
                          aria-label={author.name}
                          onChange={() => {
                            const nextExcluded = new Set(filter.excludedAuthors ?? []);
                            if (isIncluded) nextExcluded.add(author.name);
                            else nextExcluded.delete(author.name);
                            onFilterChange({
                              ...filter,
                              author: null,
                              excludedAuthors: Array.from(nextExcluded),
                            });
                          }}
                          className='h-3.5 w-3.5 flex-shrink-0 cursor-pointer accent-purple-500'
                        />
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
                            className='inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold text-slate-950 shadow-[0_0_6px_rgba(0,0,0,0.3)]'>
                            {initials}
                          </span>
                        )}
                        <div className='flex min-w-0 flex-1 flex-col gap-px'>
                          <span
                            title={author.name}
                            className='truncate whitespace-nowrap text-[0.78rem] font-semibold text-gray-100'>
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
                    </label>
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
