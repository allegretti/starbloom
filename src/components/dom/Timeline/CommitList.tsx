import React, { useEffect, useRef } from 'react';
import type { TimelineCommit, TimelineFilter } from '@/lib/timelineTypes';
import { ListPanel, ListHeader, ListTitle, List, Row, Dot, RowMessage, RowMeta, Notice } from './Timeline.style';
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
  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeRowRef.current && typeof activeRowRef.current.scrollIntoView === 'function') {
      activeRowRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeSha]);

  return (
    <ListPanel aria-label='Commit History'>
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
            // The list is oldest-first. A commit is "past" if its index is <= active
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
    </ListPanel>
  );
}

export default CommitList;
