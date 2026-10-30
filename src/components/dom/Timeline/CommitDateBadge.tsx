import React, { useMemo } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface CommitDateBadgeProps {
  dateString?: string | null;
  isHistoryOpen: boolean;
}

/**
 * Bottom-left floating commit timestamp with temporal hierarchy:
 * 1. Year: maximum prominence in a dedicated highlight box
 * 2. Month: full name, high prominence (changes less frequently)
 * 3. Day: medium prominence
 * 4. Time: lowest prominence (changes every commit)
 *
 * Smoothly shifts rightwards when the History sidebar opens.
 */
export function CommitDateBadge({ dateString, isHistoryOpen }: CommitDateBadgeProps) {
  const { locale } = useTranslation();

  const dateParts = useMemo(() => {
    if (!dateString) return null;
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return null;

    const year = date.getFullYear();
    // Month name in full in current locale
    const month = date.toLocaleDateString(locale, { month: 'long' });
    const day = date.getDate();
    // Time format HH:mm
    const time = date.toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    return { year, month, day, time };
  }, [dateString, locale]);

  if (!dateParts) return null;

  return (
    <aside
      aria-label='Commit date'
      data-testid='commit-date-badge'
      className={cn(
        'fixed bottom-[126px] z-[85] flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[var(--grove-bg,rgba(13,14,18,0.88))] p-2.5 pr-4 shadow-[0_8px_30px_rgba(0,0,0,0.55)] [backdrop-filter:blur(16px)] [-webkit-backdrop-filter:blur(16px)] transition-[left] duration-300 ease-out select-none pointer-events-none',
        isHistoryOpen ? 'left-[344px]' : 'left-4',
      )}
    >
      {/* Year Box (highest prominence) */}
      <div className='flex flex-col items-center justify-center rounded-lg border border-purple-400/35 bg-purple-500/[0.18] px-3 py-1 shadow-[0_0_14px_rgba(167,139,250,0.22)]'>
        <span className='font-mono text-xl font-black tracking-tight text-purple-200'>
          {dateParts.year}
        </span>
      </div>

      {/* Temporal hierarchy: Month > Day > Time */}
      <div className='flex flex-col justify-center gap-0.5 min-w-[85px]'>
        <span className='text-[15px] font-bold tracking-wide text-slate-100 capitalize leading-tight'>
          {dateParts.month}
        </span>
        <div className='flex items-baseline gap-2'>
          <span className='text-xs font-semibold text-slate-300'>
            {dateParts.day}
          </span>
          <span className='text-[11px] font-mono font-medium text-slate-400/90'>
            {dateParts.time}
          </span>
        </div>
      </div>
    </aside>
  );
}

export default CommitDateBadge;
