import React from 'react';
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
    <div role='search' aria-label={t('timeline.filterCommits')} className='flex gap-1.5'>
      <input
        type='search'
        placeholder={t('timeline.filterPlaceholder')}
        value={filter.query}
        onChange={(e) => onChange({ ...filter, query: e.target.value })}
        aria-label={t('timeline.searchAria')}
        className='h-7 flex-1 min-w-0 rounded-[7px] border border-white/10 bg-white/[0.04] px-[9px] text-[0.74rem] text-slate-200 placeholder-gray-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
      />
      <select
        value={filter.author ?? ''}
        onChange={(e) => onChange({ ...filter, author: e.target.value || null })}
        aria-label={t('timeline.filterAuthor')}
        className='h-7 w-[112px] min-w-0 cursor-pointer rounded-[7px] border border-white/10 bg-white/[0.04] px-1.5 text-[0.74rem] text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-2'
      >
        <option value='' className='bg-slate-900 text-white'>
          {t('timeline.allAuthors', { count: authors.length })}
        </option>
        {authors.map(({ name, count }) => (
          <option key={name} value={name} className='bg-slate-900 text-white'>
            {name} ({count})
          </option>
        ))}
      </select>
    </div>
  );
}

export default TimelineFilters;
