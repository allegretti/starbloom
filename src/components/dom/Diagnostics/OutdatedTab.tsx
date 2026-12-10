import React from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import type { OutdatedPackageInfo, UpdateType } from '@/lib/outdatedTypes';

function getUpdateTypeBadgeClasses(type: UpdateType): string {
  switch (type) {
    case 'deprecated':
      return 'border-rose-500/40 bg-rose-500/20 text-rose-400';
    case 'major':
      return 'border-amber-500/40 bg-amber-500/20 text-amber-400';
    case 'minor':
      return 'border-yellow-500/40 bg-yellow-500/20 text-yellow-300';
    case 'patch':
      return 'border-sky-400/40 bg-sky-500/20 text-sky-400';
  }
}

function getUpdateCardBorderClass(type: UpdateType): string {
  switch (type) {
    case 'deprecated':
      return 'border-rose-500/35 hover:border-rose-500/60';
    case 'major':
      return 'border-amber-500/35 hover:border-amber-500/60';
    case 'minor':
      return 'border-yellow-500/35 hover:border-yellow-500/60';
    case 'patch':
      return 'border-sky-500/35 hover:border-sky-500/60';
  }
}

export interface OutdatedTabProps {
  search: string;
  setSearch: (value: string) => void;
  outdatedFilter: 'all' | UpdateType;
  setOutdatedFilter: React.Dispatch<React.SetStateAction<'all' | UpdateType>>;
  copiedPkg: string | null;
  setCopiedPkg: (pkg: string | null) => void;
  outdatedSummary: { major: number; minor: number; patch: number; deprecated?: number; total: number };
  filteredOutdated: OutdatedPackageInfo[];
  handleFocusNode: (nodeId: string) => void;
  handleCardKeyDown: (e: React.KeyboardEvent<HTMLDivElement>, nodeId: string) => void;
}

export function OutdatedTab({
  search,
  setSearch,
  outdatedFilter,
  setOutdatedFilter,
  copiedPkg,
  setCopiedPkg,
  outdatedSummary,
  filteredOutdated,
  handleFocusNode,
  handleCardKeyDown,
}: OutdatedTabProps) {
  const { t } = useTranslation();
  return (
    <>
      {/* Outdated Metrics Overview Cards */}
      <div className='grid grid-cols-4 gap-2 border-b border-white/[0.06] bg-slate-900/40 p-4 max-sm:grid-cols-2'>
        <button
          type='button'
          onClick={() => setOutdatedFilter((prev) => (prev === 'major' ? 'all' : 'major'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            outdatedFilter === 'major'
              ? 'border-amber-500 bg-amber-500/[0.18] shadow-[0_0_12px_rgba(245,158,11,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-amber-500/40 hover:bg-amber-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-amber-400'>{outdatedSummary.major}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('outdated.major')}</span>
        </button>

        <button
          type='button'
          onClick={() => setOutdatedFilter((prev) => (prev === 'minor' ? 'all' : 'minor'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            outdatedFilter === 'minor'
              ? 'border-yellow-500 bg-yellow-500/[0.18] shadow-[0_0_12px_rgba(234,179,8,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-yellow-500/40 hover:bg-yellow-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-yellow-300'>{outdatedSummary.minor}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('outdated.minor')}</span>
        </button>

        <button
          type='button'
          onClick={() => setOutdatedFilter((prev) => (prev === 'patch' ? 'all' : 'patch'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            outdatedFilter === 'patch'
              ? 'border-sky-400 bg-sky-500/[0.18] shadow-[0_0_12px_rgba(56,189,248,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-sky-400/40 hover:bg-sky-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-sky-400'>{outdatedSummary.patch}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('outdated.patch')}</span>
        </button>

        <button
          type='button'
          onClick={() => setOutdatedFilter('all')}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all cursor-pointer',
            outdatedFilter === 'all'
              ? 'border-emerald-400 bg-emerald-500/[0.18] shadow-[0_0_12px_rgba(52,211,153,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-emerald-400/40 hover:bg-emerald-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-slate-200'>{outdatedSummary.total}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('outdated.all')}</span>
        </button>
      </div>

      {/* Outdated Search and Filter */}
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-slate-950/40 px-4 py-3'>
        <div className='flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 focus-within:border-amber-400/50 focus-within:bg-white/[0.07]'>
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
            placeholder={t('outdated.searchPlaceholder')}
            className='flex-1 border-none bg-transparent font-sans text-xs text-white placeholder-slate-500 outline-none'
          />
          {search && (
            <button type='button' onClick={() => setSearch('')} className='text-slate-400 hover:text-white text-xs'>
              ✕
            </button>
          )}
        </div>

        <div className='flex items-center gap-1.5 overflow-x-auto'>
          {(['all', 'major', 'minor', 'patch'] as const).map((filter) => {
            const isSelected = outdatedFilter === filter;
            return (
              <button
                key={filter}
                type='button'
                onClick={() => setOutdatedFilter(filter)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[0.72rem] font-medium transition-all whitespace-nowrap cursor-pointer',
                  isSelected
                    ? 'border border-amber-400/40 bg-amber-500/20 text-white'
                    : 'border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                )}>
                {filter === 'all'
                  ? t('outdated.all')
                  : filter === 'major'
                    ? t('outdated.major')
                    : filter === 'minor'
                      ? t('outdated.minor')
                      : t('outdated.patch')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Outdated Packages List or Clean State */}
      <div className='flex-1 overflow-y-auto p-4 starbloom-scroll'>
        {filteredOutdated.length > 0 ? (
          <div className='flex flex-col gap-3'>
            {filteredOutdated.map((pkg) => {
              const isCopied = copiedPkg === pkg.packageName;
              return (
                <div
                  key={pkg.packageName}
                  data-testid={`outdated-package-${pkg.packageName}`}
                  role='group'
                  tabIndex={0}
                  aria-label={t('diagnostics.focusNodeLabel', { name: pkg.packageName })}
                  onClick={() => handleFocusNode(pkg.packageName)}
                  onKeyDown={(event) => handleCardKeyDown(event, pkg.packageName)}
                  className={cn(
                    'flex cursor-pointer flex-col gap-3 rounded-xl border bg-slate-900/60 p-4 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400',
                    getUpdateCardBorderClass(pkg.updateType),
                  )}>
                  {/* Package title & versions row */}
                  <div className='flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5'>
                    <div className='flex items-center gap-2.5'>
                      <span className='font-mono text-sm font-semibold text-white'>{pkg.packageName}</span>
                      <span className='flex items-center gap-1.5 rounded bg-white/[0.07] px-2 py-0.5 font-mono text-[0.72rem] text-slate-300'>
                        <span>{pkg.current}</span>
                        <span className='text-amber-400'>➔</span>
                        <span className='font-semibold text-white'>{pkg.latest}</span>
                      </span>
                      <span
                        className={cn(
                          'rounded border px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider',
                          getUpdateTypeBadgeClasses(pkg.updateType),
                        )}>
                        {pkg.updateType === 'major'
                          ? t('outdated.majorUpdate')
                          : pkg.updateType === 'minor'
                            ? t('outdated.minorUpdate')
                            : t('outdated.patchUpdate')}
                      </span>
                    </div>

                    <div className='flex items-center gap-2'>
                      <button
                        type='button'
                        onClick={(event) => {
                          event.stopPropagation();
                          const cmd = `yarn add ${pkg.packageName}@latest`;
                          navigator.clipboard?.writeText(cmd);
                          setCopiedPkg(pkg.packageName);
                          setTimeout(() => setCopiedPkg(null), 2000);
                        }}
                        className='inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[0.72rem] font-medium text-slate-300 transition-all hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-white'>
                        <span>{isCopied ? t('outdated.copied') : t('outdated.copyCommand')}</span>
                      </button>
                    </div>
                  </div>

                  {pkg.wanted && pkg.wanted !== pkg.latest && (
                    <div className='text-[0.72rem] font-mono text-slate-400'>
                      <span className='text-slate-500'>{t('outdated.wanted')}: </span>
                      <span>{pkg.wanted}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : outdatedSummary.total === 0 ? (
          <div className='flex h-full flex-col items-center justify-center p-8 text-center'>
            <div className='flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.2)]'>
              <svg width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <polyline points='20 6 9 17 4 12' />
              </svg>
            </div>
            <h2 className='mt-4 text-base font-semibold text-white'>{t('outdated.noOutdated')}</h2>
            <p className='mt-1 max-w-sm text-xs text-slate-400'>{t('outdated.noOutdatedDesc')}</p>
          </div>
        ) : (
          <div className='flex h-full flex-col items-center justify-center p-8 text-center'>
            <p className='text-sm text-slate-400'>{t('audit.noMatchTitle')}</p>
            <p className='mt-1 text-xs text-slate-500'>{t('audit.noMatchDesc')}</p>
          </div>
        )}
      </div>
    </>
  );
}
