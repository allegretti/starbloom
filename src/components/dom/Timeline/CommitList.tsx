import React, { useEffect, useRef, useState } from 'react';
import type { TimelineCommit, TimelineFilter } from '@/lib/timelineTypes';
import { getAuthorColor, getAuthorInitials } from '@/lib/authorColorMap';
import {
  ListPanel,
  ListHeader,
  ListTitle,
  List,
  Row,
  Dot,
  RowMessage,
  RowMeta,
  Notice,
  TabsHeader,
  TabButton,
  AuthorsList,
  AuthorCard,
  AuthorTopRow,
  AuthorAvatarCircle,
  AuthorInfo,
  AuthorName,
  AuthorCountBadge,
  ContributionBar,
  ContributionFill,
  ActiveFilterBanner,
} from './Timeline.style';
import TimelineFilters from './TimelineFilters';
import { useTranslation } from '@/i18n/I18nContext';
import type { Locale } from '@/i18n';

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

function formatDate(iso: string, locale: Locale): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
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
    <ListPanel aria-label={t('timeline.commitHistory')}>
      <div style={{ padding: '8px 8px 0 8px' }}>
        <TabsHeader role='tablist' aria-label={t('timeline.views')}>
          <TabButton
            type='button'
            role='tab'
            aria-selected={activeTab === 'commits'}
            $active={activeTab === 'commits'}
            onClick={() => setActiveTab('commits')}
          >
            <span>{t('timeline.commits')}</span>
            <small>{commits.length}</small>
          </TabButton>
          <TabButton
            type='button'
            role='tab'
            aria-selected={activeTab === 'authors'}
            $active={activeTab === 'authors'}
            onClick={() => setActiveTab('authors')}
          >
            <span>{t('timeline.authors')}</span>
            <small>{authors.length}</small>
          </TabButton>
        </TabsHeader>
      </div>

      {activeTab === 'commits' ? (
        <>
          <ListHeader>
            <ListTitle>
              <span>{t('timeline.history')}</span>
              <small>
                {filteredCommits.length}
                {filteredCommits.length !== commits.length && ` / ${commits.length}`}
              </small>
            </ListTitle>
            <TimelineFilters filter={filter} onChange={onFilterChange} authors={authors} />
          </ListHeader>

          {filter.author && (
            <div style={{ padding: '0 8px 6px 8px' }}>
              <ActiveFilterBanner>
                <span>
                  {t('timeline.by')} <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  {t('timeline.clear')}
                </button>
              </ActiveFilterBanner>
            </div>
          )}

          {error ? (
            <Notice $error role='alert'>
              {error}
            </Notice>
          ) : loading && commits.length === 0 ? (
            <Notice>{t('timeline.loading')}</Notice>
          ) : filteredCommits.length === 0 ? (
            <Notice>{t('timeline.noCommits')}</Notice>
          ) : (
            <List role='listbox' aria-label={t('timeline.commitsAria')}>
              {filteredCommits.map((commit, i) => {
                const isActive = commit.sha === activeSha;
                const isPast = i <= activeOrderIndex;

                return (
                  <li key={commit.sha} role='presentation'>
                    <Row
                      ref={isActive ? activeRowRef : undefined}
                      role='option'
                      aria-selected={isActive}
                      $active={isActive}
                      $past={isPast}
                      onClick={() => onSelectCommit(commit.sha)}
                    >
                      <Dot $active={isActive} $past={isPast} aria-hidden='true' />
                      <RowMessage title={commit.message}>{commit.message || t('timeline.untitled')}</RowMessage>
                      <RowMeta>
                        <code>{commit.shortSha}</code> · {commit.authorName} · {formatDate(commit.date, locale)}
                      </RowMeta>
                    </Row>
                  </li>
                );
              })}
            </List>
          )}
        </>
      ) : (
        <>
          {filter.author && (
            <div style={{ padding: '8px 8px 4px 8px' }}>
              <ActiveFilterBanner>
                <span>
                  {t('timeline.activeFilter')} <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  {t('timeline.reset')}
                </button>
              </ActiveFilterBanner>
            </div>
          )}

          {authors.length === 0 ? (
            <Notice>{t('timeline.noAuthors')}</Notice>
          ) : (
            <AuthorsList role='listbox' aria-label={t('timeline.contributors')}>
              {authors.map((author) => {
                const isSelected = filter.author === author.name;
                const color = getAuthorColor(author.name);
                const initials = getAuthorInitials(author.name);
                const percent = totalCommits > 0 ? (author.count / totalCommits) * 100 : 0;

                return (
                  <li key={author.name} role='presentation'>
                    <AuthorCard
                      type='button'
                      role='option'
                      aria-selected={isSelected}
                      $selected={isSelected}
                      onClick={() => {
                        onFilterChange({
                          ...filter,
                          author: isSelected ? null : author.name,
                        });
                      }}
                    >
                      <AuthorTopRow>
                        <AuthorAvatarCircle $bg={color} aria-hidden='true'>
                          {initials}
                        </AuthorAvatarCircle>
                        <AuthorInfo>
                          <AuthorName title={author.name}>{author.name}</AuthorName>
                          <AuthorCountBadge>
                            {t('timeline.commitCount', { count: author.count })} ({Math.round(percent)}%)
                          </AuthorCountBadge>
                        </AuthorInfo>
                      </AuthorTopRow>
                      <ContributionBar aria-hidden='true'>
                        <ContributionFill $percent={percent} $color={color} />
                      </ContributionBar>
                    </AuthorCard>
                  </li>
                );
              })}
            </AuthorsList>
          )}
        </>
      )}
    </ListPanel>
  );
}

export default CommitList;
