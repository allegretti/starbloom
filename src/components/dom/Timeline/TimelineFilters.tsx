import React from 'react';
import { FilterRow, SearchInput, AuthorSelect } from './Timeline.style';
import type { TimelineFilter } from '@/lib/timelineTypes';
import { useTranslation } from '@/i18n/I18nContext';

interface TimelineFiltersProps {
  filter: TimelineFilter;
  onChange: (filter: TimelineFilter) => void;
  authors: Array<{ name: string; count: number }>;
}

export function TimelineFilters({ filter, onChange, authors }: TimelineFiltersProps) {
  const { t } = useTranslation();

  return (
    <FilterRow role='search' aria-label={t('timeline.filterCommits')}>
      <SearchInput
        type='search'
        placeholder={t('timeline.filterPlaceholder')}
        value={filter.query}
        onChange={(e) => onChange({ ...filter, query: e.target.value })}
        aria-label={t('timeline.searchAria')}
      />
      <AuthorSelect
        value={filter.author ?? ''}
        onChange={(e) => onChange({ ...filter, author: e.target.value || null })}
        aria-label={t('timeline.filterAuthor')}
      >
        <option value=''>{t('timeline.allAuthors', { count: authors.length })}</option>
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
