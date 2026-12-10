import React from 'react';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import {
  clampComplexityStrictness,
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  getWarningComplexityThreshold,
  isComplexityDisabled,
  strictnessToThreshold,
} from '@/lib/complexityThreshold';
import type { ComplexityReport } from '@/lib/complexityTypes';

type FileComplexityEntry = ComplexityReport['files'][string];

export interface ComplexityTabProps {
  search: string;
  setSearch: (value: string) => void;
  complexityReport: ComplexityReport | null;
  qualityFilter: 'all' | 'threshold' | 'hotspot';
  setQualityFilter: React.Dispatch<React.SetStateAction<'all' | 'threshold' | 'hotspot'>>;
  expandedFiles: Set<string>;
  setExpandedFiles: React.Dispatch<React.SetStateAction<Set<string>>>;
  filteredComplexityFiles: FileComplexityEntry[];
  handleFocusNode: (nodeId: string) => void;
  handleCardKeyDown: (e: React.KeyboardEvent<HTMLDivElement>, nodeId: string) => void;
}

export function ComplexityTab({
  search,
  setSearch,
  complexityReport,
  qualityFilter,
  setQualityFilter,
  expandedFiles,
  setExpandedFiles,
  filteredComplexityFiles,
  handleFocusNode,
  handleCardKeyDown,
}: ComplexityTabProps) {
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();
  const strictness = clampComplexityStrictness(settings.complexityStrictness);
  const threshold = getEffectiveComplexityThreshold(complexityReport);
  const disabled = isComplexityDisabled(threshold);
  const warningThreshold = getWarningComplexityThreshold(threshold);
  const hotspot = getHotspotThresholds(threshold);
  const effectiveStrictnessThreshold = strictnessToThreshold(strictness);
  const highHotspotsCount = disabled
    ? 0
    : Object.values(complexityReport?.files ?? {}).filter((f) => f.hotspot >= hotspot.medium).length;

  return (
    <>
      {/* 1. Strictness Slider Control */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        className='flex flex-col gap-2 border-b border-white/[0.06] bg-slate-950/60 px-4 py-3'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex flex-col gap-0.5'>
            <span className='text-xs font-semibold text-white'>{t('quality.strictnessLabel')}</span>
            <span className='text-[0.7rem] text-slate-400'>{t('quality.strictnessHint')}</span>
          </div>
          <div className='flex items-center gap-2'>
            {strictness !== 100 && (
              <button
                type='button'
                onClick={() => updateSetting('complexityStrictness', 100)}
                data-testid='complexity-strictness-reset'
                className='cursor-pointer rounded border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[0.7rem] font-medium text-slate-300 transition-colors hover:border-cyan-400/40 hover:text-white'>
                {t('quality.strictnessReset')}
              </button>
            )}
            <span
              data-testid='complexity-strictness-value'
              className={cn(
                'rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums',
                disabled
                  ? 'border-slate-500/30 bg-slate-500/15 text-slate-300'
                  : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200',
              )}>
              {strictness === 0
                ? `0% · ${t('quality.strictnessOff')}`
                : `${strictness}% · ≥${effectiveStrictnessThreshold}`}
            </span>
          </div>
        </div>

        <input
          type='range'
          min={0}
          max={100}
          step={1}
          value={strictness}
          data-testid='complexity-strictness-slider'
          aria-label={t('quality.ariaStrictness')}
          onChange={(e) => updateSetting('complexityStrictness', clampComplexityStrictness(Number(e.target.value)))}
          className='starbloom-slider w-full'
        />

        <div className='flex items-center justify-between text-[0.68rem] text-slate-500'>
          <span>{t('quality.strictnessPermissive')}</span>
          <span>{t('quality.strictnessStrict')}</span>
        </div>
      </div>

      {/* 2. Complexity Metrics Overview Cards */}
      <div className='grid grid-cols-4 gap-2 border-b border-white/[0.06] bg-slate-900/40 p-4 max-sm:grid-cols-2'>
        <button
          type='button'
          onClick={() => setQualityFilter((prev) => (prev === 'threshold' ? 'all' : 'threshold'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            qualityFilter === 'threshold'
              ? 'border-rose-500 bg-rose-500/[0.18] shadow-[0_0_12px_rgba(244,63,94,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-rose-500/40 hover:bg-rose-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-rose-400'>
            {disabled ? 0 : (complexityReport?.summary?.overThresholdCount ?? 0)}
          </span>
          <span className='text-[0.72rem] font-medium text-slate-400'>
            {disabled ? t('quality.overThresholdOff') : t('quality.overThreshold', { threshold })}
          </span>
        </button>

        <button
          type='button'
          onClick={() => setQualityFilter((prev) => (prev === 'hotspot' ? 'all' : 'hotspot'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            qualityFilter === 'hotspot'
              ? 'border-amber-500 bg-amber-500/[0.18] shadow-[0_0_12px_rgba(245,158,11,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-amber-500/40 hover:bg-amber-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-amber-400'>{highHotspotsCount}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>
            {disabled ? t('quality.highHotspotsOff') : t('quality.highHotspots', { score: hotspot.medium })}
          </span>
        </button>

        <div className='flex flex-col items-start rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-left'>
          <span className='font-mono text-xl font-bold text-cyan-300'>
            {complexityReport?.summary?.avgCognitive ?? 0}
          </span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('quality.avgComplexity')}</span>
        </div>

        <div className='flex flex-col items-start rounded-lg border border-white/[0.08] bg-white/[0.03] p-2.5 text-left'>
          <span className='font-mono text-xl font-bold text-purple-300'>
            {complexityReport?.summary?.p90Cognitive ?? 0}
          </span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('quality.p90Complexity')}</span>
        </div>
      </div>

      {/* 3. Search and Quality Filters */}
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-slate-950/40 px-4 py-3'>
        <div className='flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 focus-within:border-cyan-400/50 focus-within:bg-white/[0.07]'>
          <svg
            width='14'
            height='14'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-slate-400'>
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <input
            type='text'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('quality.filterPlaceholder')}
            className='flex-1 border-none bg-transparent font-sans text-xs text-white placeholder-slate-500 outline-none'
          />
          {search && (
            <button type='button' onClick={() => setSearch('')} className='text-slate-400 hover:text-white text-xs'>
              ✕
            </button>
          )}
        </div>

        <div className='flex items-center gap-1.5 overflow-x-auto'>
          {(['all', 'threshold', 'hotspot'] as const).map((filter) => {
            const isSelected = qualityFilter === filter;
            return (
              <button
                key={filter}
                type='button'
                onClick={() => setQualityFilter(filter)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[0.72rem] font-medium transition-all whitespace-nowrap cursor-pointer',
                  isSelected
                    ? 'border border-cyan-400/40 bg-cyan-500/20 text-white'
                    : 'border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                )}>
                {filter === 'all'
                  ? t('quality.allFiles')
                  : filter === 'threshold'
                    ? disabled
                      ? t('quality.overThresholdOff')
                      : t('quality.overThreshold', { threshold })
                    : disabled
                      ? t('quality.highHotspotsOff')
                      : t('quality.highHotspots', { score: hotspot.medium })}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Files List */}
      <div className='flex-1 overflow-y-auto p-4 starbloom-scroll'>
        {filteredComplexityFiles.length > 0 ? (
          <div className='flex flex-col gap-3'>
            {filteredComplexityFiles.map((file) => {
              const isExpanded = expandedFiles.has(file.filename);
              const isCritical = !disabled && file.cognitiveMax >= threshold;
              const isModerate = !disabled && file.cognitiveMax >= warningThreshold;

              return (
                <div
                  key={file.filename}
                  data-testid={`quality-file-${file.filename}`}
                  role='group'
                  tabIndex={0}
                  aria-label={t('diagnostics.focusNodeLabel', { name: file.filename })}
                  onClick={() => handleFocusNode(file.filename)}
                  onKeyDown={(event) => handleCardKeyDown(event, file.filename)}
                  className={cn(
                    'flex cursor-pointer flex-col gap-3 rounded-xl border bg-slate-900/60 p-4 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400',
                    isCritical
                      ? 'border-rose-500/35 hover:border-rose-500/60'
                      : isModerate
                        ? 'border-amber-500/35 hover:border-amber-500/60'
                        : 'border-white/10 hover:border-cyan-500/40',
                  )}>
                  {/* File title row */}
                  <div
                    className='flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5 cursor-pointer'
                    onClick={() => {
                      setExpandedFiles((prev) => {
                        const next = new Set(prev);
                        if (next.has(file.filename)) next.delete(file.filename);
                        else next.add(file.filename);
                        return next;
                      });
                    }}>
                    <div className='flex items-center gap-2.5'>
                      <span className='font-mono text-sm font-semibold text-white'>{file.filename}</span>
                    </div>

                    <div className='flex items-center gap-2'>
                      <span className='text-[11px] text-white/40 font-mono'>
                        {t('quality.sloc', { count: file.sloc })} •{' '}
                        {t('quality.functionsCount', { count: file.functionsCount })} •{' '}
                        {t('quality.commits', { count: file.churn })}
                      </span>
                      <span
                        className={cn(
                          'rounded px-2 py-0.5 font-mono text-[11px] font-semibold border',
                          isCritical
                            ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                            : isModerate
                              ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                              : 'border-cyan-500/40 bg-cyan-500/20 text-cyan-300',
                        )}>
                        Max {file.cognitiveMax}
                      </span>
                      <span
                        className={cn(
                          'rounded px-2 py-0.5 font-mono text-[11px] font-semibold border',
                          !disabled && file.hotspot >= hotspot.high
                            ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                            : !disabled && file.hotspot >= hotspot.medium
                              ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                              : 'border-white/10 bg-white/5 text-white/50',
                        )}>
                        Hotspot {file.hotspot}
                      </span>
                      <svg
                        width='14'
                        height='14'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        className={cn('text-slate-400 transition-transform duration-200', isExpanded && 'rotate-180')}>
                        <polyline points='6 9 12 15 18 9' />
                      </svg>
                    </div>
                  </div>

                  {/* Functions details */}
                  {isExpanded && (
                    <div className='flex flex-col gap-2 pt-1'>
                      {file.functions.length === 0 ? (
                        <p className='text-xs italic text-slate-500'>{t('quality.noFunctions')}</p>
                      ) : (
                        file.functions.map((fn, idx) => (
                          <div
                            key={`${fn.name}-${idx}`}
                            className='flex items-center justify-between rounded-lg border border-white/5 bg-black/40 px-3 py-2'>
                            <div className='flex items-center gap-2'>
                              <span className='font-mono text-xs font-semibold text-cyan-300'>{fn.name}</span>
                              <span className='font-mono text-[10px] text-slate-400'>
                                L{fn.start.line}:{fn.start.column} ({fn.sloc} lines)
                              </span>
                            </div>
                            <div className='flex items-center gap-2'>
                              <span className='font-mono text-[10px] text-slate-400'>
                                {t('quality.cyclomatic', { score: fn.cyclomatic })}
                              </span>
                              <span
                                className={cn(
                                  'rounded px-2 py-0.5 font-mono text-[10.5px] border',
                                  !disabled && fn.cognitive >= threshold
                                    ? 'border-rose-500/40 bg-rose-500/20 text-rose-300 font-bold'
                                    : !disabled && fn.cognitive >= warningThreshold
                                      ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                                      : 'border-cyan-500/40 bg-cyan-500/20 text-cyan-300',
                                )}>
                                {t('quality.cognitive', { score: fn.cognitive })}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className='flex flex-col items-center justify-center gap-2 py-16 text-center'>
            <div className='flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400'>
              <svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14' />
                <polyline points='22 4 12 14.01 9 11.01' />
              </svg>
            </div>
            <h3 className='m-0 text-sm font-semibold text-white'>
              {search || qualityFilter !== 'all' ? t('quality.noMatch') : t('quality.noData')}
            </h3>
          </div>
        )}
      </div>
    </>
  );
}
