import React from 'react';
import type { TimelineFilter } from '@/lib/timelineTypes';
import { useTranslation } from '@/i18n/I18nContext';

interface TimelineFiltersProps {
  filter: TimelineFilter;
  onChange: (filter: TimelineFilter) => void;
}

export function TimelineFilters({ filter, onChange }: TimelineFiltersProps) {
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
    </div>
  );
}

export default TimelineFilters;
