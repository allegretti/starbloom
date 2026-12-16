import React, { useEffect, useRef, useState } from 'react';
import {
  createPresetRange,
  EMPTY_TIMELINE_RANGE,
  hasActiveTimelineRange,
  type TimelineRangePreset,
  type TimelineRangeState,
} from '@/lib/timelineRange';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

interface TimelineRangePopoverProps {
  range: TimelineRangeState;
  onChange: (next: TimelineRangeState) => void;
}

function toDateTimeLocalValue(iso: string | null, endOfDay: boolean): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return `${iso}T${endOfDay ? '23:59' : '00:00'}`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(iso)) return iso;
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '';
  const d = new Date(parsed);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function TimelineRangePopover({ range, onChange }: TimelineRangePopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const isFiltered = hasActiveTimelineRange(range);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeLabel = (() => {
    if (range.preset === '24h') return t('timeline.range24h');
    if (range.preset === '7d') return t('timeline.range7d');
    if (range.preset === '30d') return t('timeline.range30d');
    if (isFiltered) return t('timeline.rangeCustom');
    return t('timeline.rangeAll');
  })();

  const handlePresetClick = (preset: TimelineRangePreset) => {
    onChange(createPresetRange(preset));
    if (preset !== 'custom') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className='relative flex-shrink-0'>
      <button
        type='button'
        data-testid='timeline-range-trigger'
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup='dialog'
        title={t('timeline.rangeTitle')}
        className={cn(
          'inline-flex h-[24px] cursor-pointer items-center gap-1 rounded border px-1.5 text-[0.66rem] font-semibold transition-colors',
          isFiltered || open
            ? 'border-purple-400/60 bg-purple-400/[0.22] text-purple-100 hover:bg-purple-400/[0.32]'
            : 'border-white/15 bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white',
        )}>
        <svg
          width='11'
          height='11'
          viewBox='0 0 16 16'
          fill='none'
          stroke='currentColor'
          strokeWidth='1.6'
          aria-hidden='true'>
          <rect x='2' y='3' width='12' height='11' rx='2' />
          <path d='M5 1.5V4M11 1.5V4M2 6.5h12' strokeLinecap='round' />
        </svg>
        <span>{activeLabel}</span>
      </button>

      {open && (
        <div
          role='dialog'
          data-testid='timeline-range-popover'
          aria-label={t('timeline.rangeTitle')}
          className='absolute bottom-full right-0 mb-2 z-[95] flex w-[272px] flex-col gap-2.5 rounded-xl border border-white/15 bg-[rgba(15,17,24,0.96)] p-3 text-slate-200 shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-xl'>
          <div className='flex items-center justify-between'>
            <span className='text-[0.7rem] font-semibold text-slate-100'>{t('timeline.rangeTitle')}</span>
            {isFiltered && (
              <button
                type='button'
                data-testid='timeline-range-clear'
                onClick={() => {
                  onChange({ ...EMPTY_TIMELINE_RANGE });
                  setOpen(false);
                }}
                className='cursor-pointer border-none bg-transparent p-0 text-[0.68rem] font-medium text-purple-300 hover:text-purple-200'>
                {t('timeline.clear')}
              </button>
            )}
          </div>

          <div className='grid grid-cols-4 gap-1'>
            {(['all', '24h', '7d', '30d'] as const).map((preset) => {
              const labelKey =
                preset === 'all'
                  ? 'timeline.rangeAll'
                  : preset === '24h'
                    ? 'timeline.range24h'
                    : preset === '7d'
                      ? 'timeline.range7d'
                      : 'timeline.range30d';
              const active = range.preset === preset && !range.startSha && !range.endSha;
              return (
                <button
                  key={preset}
                  type='button'
                  data-testid={`timeline-range-preset-${preset}`}
                  onClick={() => handlePresetClick(preset)}
                  className={cn(
                    'cursor-pointer rounded-md border px-2 py-1 text-[0.68rem] font-semibold transition-colors',
                    active
                      ? 'border-purple-400/70 bg-purple-500/25 text-white'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white',
                  )}>
                  {t(labelKey)}
                </button>
              );
            })}
          </div>

          <div className='flex flex-col gap-2'>
            <label className='flex flex-col gap-1 text-[0.64rem] text-slate-400'>
              <span>{t('timeline.rangeFrom')}</span>
              <input
                type='datetime-local'
                data-testid='timeline-range-since'
                value={toDateTimeLocalValue(range.since, false)}
                onChange={(e) => {
                  const val = e.target.value || null;
                  onChange({
                    ...range,
                    preset: val || range.until || range.startSha || range.endSha ? 'custom' : 'all',
                    since: val,
                  });
                }}
                className='h-[26px] rounded border border-white/15 bg-black/35 px-1.5 font-mono text-[0.68rem] text-slate-100 outline-none focus:border-purple-400/70'
              />
            </label>
            <label className='flex flex-col gap-1 text-[0.64rem] text-slate-400'>
              <span>{t('timeline.rangeTo')}</span>
              <input
                type='datetime-local'
                data-testid='timeline-range-until'
                value={toDateTimeLocalValue(range.until, true)}
                onChange={(e) => {
                  const val = e.target.value || null;
                  onChange({
                    ...range,
                    preset: range.since || val || range.startSha || range.endSha ? 'custom' : 'all',
                    until: val,
                  });
                }}
                className='h-[26px] rounded border border-white/15 bg-black/35 px-1.5 font-mono text-[0.68rem] text-slate-100 outline-none focus:border-purple-400/70'
              />
            </label>
          </div>

          {(range.startSha || range.endSha) && (
            <div className='flex flex-wrap gap-1.5 border-t border-white/10 pt-2 text-[0.64rem]'>
              {range.startSha && (
                <button
                  type='button'
                  onClick={() =>
                    onChange({
                      ...range,
                      startSha: null,
                      preset: range.since || range.until || range.endSha ? range.preset : 'all',
                    })
                  }
                  title={t('timeline.rangeClearStart')}
                  className='inline-flex cursor-pointer items-center gap-1 rounded border border-purple-400/40 bg-purple-500/15 px-1.5 py-0.5 font-mono text-purple-200 hover:bg-purple-500/25'>
                  <span>
                    {t('timeline.rangeStartSha')}: {range.startSha.slice(0, 7)}
                  </span>
                  <span aria-hidden='true'>×</span>
                </button>
              )}
              {range.endSha && (
                <button
                  type='button'
                  onClick={() =>
                    onChange({
                      ...range,
                      endSha: null,
                      preset: range.since || range.until || range.startSha ? range.preset : 'all',
                    })
                  }
                  title={t('timeline.rangeClearEnd')}
                  className='inline-flex cursor-pointer items-center gap-1 rounded border border-purple-400/40 bg-purple-500/15 px-1.5 py-0.5 font-mono text-purple-200 hover:bg-purple-500/25'>
                  <span>
                    {t('timeline.rangeEndSha')}: {range.endSha.slice(0, 7)}
                  </span>
                  <span aria-hidden='true'>×</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default TimelineRangePopover;
