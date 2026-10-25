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

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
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
    <ListPanel aria-label='Commit History'>
      <div style={{ padding: '8px 8px 0 8px' }}>
        <TabsHeader role='tablist' aria-label='Timeline Views'>
          <TabButton
            type='button'
            role='tab'
            aria-selected={activeTab === 'commits'}
            $active={activeTab === 'commits'}
            onClick={() => setActiveTab('commits')}
          >
            <span>Commits</span>
            <small>{commits.length}</small>
          </TabButton>
          <TabButton
            type='button'
            role='tab'
            aria-selected={activeTab === 'authors'}
            $active={activeTab === 'authors'}
            onClick={() => setActiveTab('authors')}
          >
            <span>Authors</span>
            <small>{authors.length}</small>
          </TabButton>
        </TabsHeader>
      </div>

      {activeTab === 'commits' ? (
        <>
          <ListHeader>
            <ListTitle>
              <span>History</span>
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
                  By: <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  Clear
                </button>
              </ActiveFilterBanner>
            </div>
          )}

          {error ? (
            <Notice $error role='alert'>
              {error}
            </Notice>
          ) : loading && commits.length === 0 ? (
            <Notice>Loading timeline...</Notice>
          ) : filteredCommits.length === 0 ? (
            <Notice>No commits match the current filter.</Notice>
          ) : (
            <List role='listbox' aria-label='Commits'>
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
                      <RowMessage title={commit.message}>{commit.message || 'Untitled commit'}</RowMessage>
                      <RowMeta>
                        <code>{commit.shortSha}</code> · {commit.authorName} · {formatDate(commit.date)}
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
                  Active filter: <strong>{filter.author}</strong>
                </span>
                <button type='button' onClick={() => onFilterChange({ ...filter, author: null })}>
                  Reset
                </button>
              </ActiveFilterBanner>
            </div>
          )}

          {authors.length === 0 ? (
            <Notice>No authors found.</Notice>
          ) : (
            <AuthorsList role='listbox' aria-label='Contributors'>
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
                            {author.count} {author.count === 1 ? 'commit' : 'commits'} ({Math.round(percent)}%)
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
