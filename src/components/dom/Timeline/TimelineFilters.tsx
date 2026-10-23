import React from 'react';
import { FilterRow, SearchInput, AuthorSelect } from './Timeline.style';
import type { TimelineFilter } from '@/lib/timelineTypes';

interface TimelineFiltersProps {
  filter: TimelineFilter;
  onChange: (filter: TimelineFilter) => void;
  authors: Array<{ name: string; count: number }>;
}

export function TimelineFilters({ filter, onChange, authors }: TimelineFiltersProps) {
  return (
    <FilterRow role='search' aria-label='Filter commits'>
      <SearchInput
        type='search'
        placeholder='Filter commits...'
        value={filter.query}
        onChange={(e) => onChange({ ...filter, query: e.target.value })}
        aria-label='Search commit messages, hashes or authors'
      />
      <AuthorSelect
        value={filter.author ?? ''}
        onChange={(e) => onChange({ ...filter, author: e.target.value || null })}
        aria-label='Filter by author'
      >
        <option value=''>All authors ({authors.length})</option>
        {authors.map(({ name, count }) => (
          <option key={name} value={name}>
            {name} ({count})
          </option>
        ))}
      </AuthorSelect>
    </FilterRow>
  );
}

export default TimelineFilters;
