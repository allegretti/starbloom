import React from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import type { AuditReport, AuditSeverity, PackageAuditSummary } from '@/lib/auditTypes';

function getSeverityBadgeClasses(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'border-red-500/40 bg-red-500/20 text-red-400';
    case 'high':
      return 'border-orange-500/40 bg-orange-500/20 text-orange-400';
    case 'moderate':
      return 'border-yellow-500/40 bg-yellow-500/20 text-yellow-400';
    default:
      return 'border-sky-400/40 bg-sky-500/20 text-sky-400';
  }
}

function getCardBorderClass(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'border-red-500/35 hover:border-red-500/60';
    case 'high':
      return 'border-orange-500/35 hover:border-orange-500/60';
    case 'moderate':
      return 'border-yellow-500/35 hover:border-yellow-500/60';
    default:
      return 'border-sky-500/35 hover:border-sky-500/60';
  }
}

export interface SecurityTabProps {
  search: string;
  setSearch: (value: string) => void;
  severityFilter: 'all' | AuditSeverity;
  setSeverityFilter: React.Dispatch<React.SetStateAction<'all' | AuditSeverity>>;
  summary: AuditReport['summary'];
  filteredPackages: PackageAuditSummary[];
  severityLabel: (severity: AuditSeverity) => string;
  handleFocusNode: (nodeId: string) => void;
  handleCardKeyDown: (e: React.KeyboardEvent<HTMLDivElement>, nodeId: string) => void;
}

export function SecurityTab({
  search,
  setSearch,
  severityFilter,
  setSeverityFilter,
  summary,
  filteredPackages,
  severityLabel,
  handleFocusNode,
  handleCardKeyDown,
}: SecurityTabProps) {
  const { t } = useTranslation();
  return (
    <>
      {/* 2. Metrics Overview Cards */}
      <div className='grid grid-cols-4 gap-2 border-b border-white/[0.06] bg-slate-900/40 p-4 max-sm:grid-cols-2'>
        <button
          type='button'
          onClick={() => setSeverityFilter((prev) => (prev === 'critical' ? 'all' : 'critical'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all',
            severityFilter === 'critical'
              ? 'border-red-500 bg-red-500/[0.18] shadow-[0_0_12px_rgba(239,68,68,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-red-500/40 hover:bg-red-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-red-400'>{summary.critical}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('audit.critical')}</span>
        </button>

        <button
          type='button'
          onClick={() => setSeverityFilter((prev) => (prev === 'high' ? 'all' : 'high'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all',
            severityFilter === 'high'
              ? 'border-orange-500 bg-orange-500/[0.18] shadow-[0_0_12px_rgba(249,115,22,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-orange-500/40 hover:bg-orange-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-orange-400'>{summary.high}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('audit.high')}</span>
        </button>

        <button
          type='button'
          onClick={() => setSeverityFilter((prev) => (prev === 'moderate' ? 'all' : 'moderate'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all',
            severityFilter === 'moderate'
              ? 'border-yellow-500 bg-yellow-500/[0.18] shadow-[0_0_12px_rgba(234,179,8,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-yellow-500/40 hover:bg-yellow-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-yellow-400'>{summary.moderate}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('audit.moderate')}</span>
        </button>

        <button
          type='button'
          onClick={() => setSeverityFilter((prev) => (prev === 'low' ? 'all' : 'low'))}
          className={cn(
            'flex flex-col items-start rounded-lg border p-2.5 text-left transition-all',
            severityFilter === 'low'
              ? 'border-sky-400 bg-sky-500/[0.18] shadow-[0_0_12px_rgba(56,189,248,0.25)]'
              : 'border-white/[0.08] bg-white/[0.03] hover:border-sky-400/40 hover:bg-sky-500/[0.08]',
          )}>
          <span className='font-mono text-xl font-bold text-sky-400'>{summary.low + summary.info}</span>
          <span className='text-[0.72rem] font-medium text-slate-400'>{t('audit.lowInfo')}</span>
        </button>
      </div>

      {/* 3. Search and Severity Filters */}
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-slate-950/40 px-4 py-3'>
        <div className='flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 focus-within:border-emerald-400/50 focus-within:bg-white/[0.07]'>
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
            placeholder={t('audit.searchPlaceholder')}
            className='flex-1 border-none bg-transparent font-sans text-xs text-white placeholder-slate-500 outline-none'
          />
          {search && (
            <button type='button' onClick={() => setSearch('')} className='text-slate-400 hover:text-white text-xs'>
              ✕
            </button>
          )}
        </div>

        <div className='flex items-center gap-1.5 overflow-x-auto'>
          {(['all', 'critical', 'high', 'moderate', 'low'] as const).map((sev) => {
            const isSelected = severityFilter === sev;
            return (
              <button
                key={sev}
                type='button'
                onClick={() => setSeverityFilter(sev)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[0.72rem] font-medium transition-all whitespace-nowrap',
                  isSelected
                    ? 'border border-emerald-400/40 bg-emerald-500/20 text-white'
                    : 'border border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                )}>
                {sev === 'all' ? t('spotlight.layer.all') : severityLabel(sev)}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Packages List or Clean State */}
      <div className='flex-1 overflow-y-auto p-4 starbloom-scroll'>
        {filteredPackages.length > 0 ? (
          <div className='flex flex-col gap-3'>
            {filteredPackages.map((pkg) => (
              <div
                key={pkg.packageName}
                data-testid={`audit-package-${pkg.packageName}`}
                role='group'
                tabIndex={0}
                aria-label={t('diagnostics.focusNodeLabel', { name: pkg.packageName })}
                onClick={() => handleFocusNode(pkg.packageName)}
                onKeyDown={(event) => handleCardKeyDown(event, pkg.packageName)}
                className={cn(
                  'flex cursor-pointer flex-col gap-3 rounded-xl border bg-slate-900/60 p-4 transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400',
                  getCardBorderClass(pkg.highestSeverity),
                )}>
                {/* Package title row */}
                <div className='flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5'>
                  <div className='flex items-center gap-2.5'>
                    <span className='font-mono text-sm font-semibold text-white'>{pkg.packageName}</span>
                    <span className='rounded bg-white/[0.07] px-2 py-0.5 font-mono text-[0.68rem] text-slate-300'>
                      {pkg.advisories[0]?.vulnerableVersions || 'installed'}
                    </span>
                    <span
                      className={cn(
                        'rounded border px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider',
                        getSeverityBadgeClasses(pkg.highestSeverity),
                      )}>
                      {severityLabel(pkg.highestSeverity)}
                    </span>
                  </div>
                </div>

                {/* Advisories */}
                <div className='flex flex-col gap-2.5'>
                  {pkg.advisories.map((adv) => (
                    <div key={adv.id} className='rounded-lg bg-black/25 p-3 flex flex-col gap-1.5'>
                      <div className='flex items-start justify-between gap-2'>
                        <span className='text-[0.82rem] font-medium text-slate-200'>{adv.title}</span>
                        {adv.url && (
                          <a
                            href={adv.url}
                            target='_blank'
                            rel='noopener noreferrer'
                            onClick={(event) => event.stopPropagation()}
                            className='flex-shrink-0 text-sky-400 hover:text-sky-300 text-[0.72rem] font-medium inline-flex items-center gap-1'>
                            <span>GHSA</span>
                            <svg
                              width='11'
                              height='11'
                              viewBox='0 0 24 24'
                              fill='none'
                              stroke='currentColor'
                              strokeWidth='2'>
                              <path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' />
                              <polyline points='15 3 21 3 21 9' />
                              <line x1='10' y1='14' x2='21' y2='3' />
                            </svg>
                          </a>
                        )}
                      </div>

                      {/* CVE Badges */}
                      {adv.cves.length > 0 && (
                        <div className='flex flex-wrap items-center gap-1.5 pt-0.5'>
                          {adv.cves.map((cve) => (
                            <span
                              key={cve}
                              className='rounded border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 font-mono text-[0.68rem] text-red-300'>
                              {cve}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Dependency path */}
                      {adv.paths && adv.paths.length > 0 && (
                        <div className='pt-1 text-[0.7rem] text-slate-400 font-mono'>
                          <span className='text-slate-500'>Path: </span>
                          {adv.paths[0]}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : summary.total === 0 ? (
          <div className='flex h-full flex-col items-center justify-center p-8 text-center'>
            <div className='flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.2)]'>
              <svg width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
                <path d='m9 12 2 2 4-4' />
              </svg>
            </div>
            <h2 className='mt-4 text-base font-semibold text-white'>{t('audit.noVulnsTitle')}</h2>
            <p className='mt-1 max-w-sm text-xs text-slate-400'>{t('audit.noVulnsDesc')}</p>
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
