import React, { useState, useMemo, useEffect } from 'react';
import type { AuditReport, AuditSeverity, PackageAuditSummary } from '@/lib/auditTypes';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';

export interface AuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditReport?: AuditReport | null;
  onRescan?: () => Promise<void> | void;
  loading?: boolean;
}

function getShieldClasses(severity?: string): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-500/[0.18] text-red-500 border-red-500/30';
    case 'high':
      return 'bg-orange-500/[0.18] text-orange-500 border-orange-500/30';
    case 'moderate':
      return 'bg-yellow-500/[0.18] text-yellow-500 border-yellow-500/30';
    default:
      return 'bg-emerald-500/[0.18] text-emerald-400 border-emerald-500/30';
  }
}

function getSeverityBadgeClasses(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'border-red-500 bg-red-500/[0.25] text-red-500';
    case 'high':
      return 'border-orange-500 bg-orange-500/[0.25] text-orange-500';
    case 'moderate':
      return 'border-yellow-500 bg-yellow-500/[0.25] text-yellow-500';
    default:
      return 'border-sky-400 bg-sky-500/[0.25] text-sky-400';
  }
}

function getCardBorderClass(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'border-red-500/35';
    case 'high':
      return 'border-orange-500/35';
    case 'moderate':
      return 'border-yellow-500/35';
    default:
      return 'border-sky-500/35';
  }
}

export function AuditModal({ isOpen, onClose, auditReport, onRescan, loading = false }: AuditModalProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');

  // Handle ESC key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const summary = useMemo(
    () =>
      auditReport?.summary ?? {
        info: 0,
        low: 0,
        moderate: 0,
        high: 0,
        critical: 0,
        total: 0,
      },
    [auditReport?.summary],
  );

  const highestSeverityOverall: AuditSeverity = useMemo(() => {
    if (summary.critical > 0) return 'critical';
    if (summary.high > 0) return 'high';
    if (summary.moderate > 0) return 'moderate';
    if (summary.low > 0 || summary.info > 0) return 'low';
    return 'info';
  }, [summary]);

  const filteredPackages = useMemo(() => {
    if (!auditReport || !auditReport.packages) return [];

    const list: PackageAuditSummary[] = Object.values(auditReport.packages);
    const q = search.trim().toLowerCase();

    return list.filter((pkg) => {
      // Severity filter
      if (severityFilter !== 'all') {
        if (severityFilter === 'low') {
          if (pkg.highestSeverity !== 'low' && pkg.highestSeverity !== 'info') return false;
        } else if (pkg.highestSeverity !== severityFilter) {
          return false;
        }
      }

      // Text search: matches package name, advisory titles, or CVEs
      if (q) {
        const matchesName = pkg.packageName.toLowerCase().includes(q);
        const matchesAdv = pkg.advisories.some(
          (adv: { title: string; cves: string[] }) =>
            adv.title.toLowerCase().includes(q) || adv.cves.some((cve: string) => cve.toLowerCase().includes(q)),
        );
        return matchesName || matchesAdv;
      }

      return true;
    });
  }, [auditReport, search, severityFilter]);

  const severityLabel = (severity: AuditSeverity) =>
    severity === 'critical'
      ? t('audit.critical')
      : severity === 'high'
        ? t('audit.high')
        : severity === 'moderate'
          ? t('audit.moderate')
          : t('audit.lowInfo');

  const handleFocusNode = (nodeId: string) => {
    emit('grove:selectnode', { nodeId });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid='audit-modal-overlay'
      className='fixed inset-0 z-[2100] flex items-start justify-center overflow-y-auto bg-black/70 px-6 pb-8 pt-[8vh] backdrop-blur-[12px] animate-fade-in'
    >
      <div
        role='dialog'
        aria-modal='true'
        aria-label={t('audit.dialogAria')}
        className='flex w-full max-w-[680px] animate-scale-up flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-slate-900/95 font-compact text-slate-50 shadow-[0_25px_65px_rgba(0,0,0,0.8),0_0_1px_1px_rgba(239,68,68,0.2)] backdrop-blur-[24px]'
      >
        {/* Header */}
        <div className='flex items-center justify-between border-b border-white/[0.08] bg-slate-800/40 px-[22px] py-4'>
          <div className='flex items-center gap-3'>
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-lg border',
                getShieldClasses(summary.total > 0 ? highestSeverityOverall : 'clean'),
              )}
            >
              <svg
                width='18'
                height='18'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
              </svg>
            </div>
            <div>
              <h2 className='m-0 text-base font-semibold tracking-tight text-slate-50'>{t('audit.title')}</h2>
            </div>
          </div>

          <div className='flex items-center gap-2.5'>
            {onRescan && (
              <button
                type='button'
                onClick={onRescan}
                disabled={loading}
                title={t('audit.rescanTitle')}
                data-testid='rescan-audit-button'
                className='flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[0.78rem] font-medium text-slate-300 transition-all duration-150 hover:border-white/20 hover:bg-white/12 hover:text-white disabled:cursor-not-allowed disabled:opacity-50'
              >
                <svg
                  width='12'
                  height='12'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'
                >
                  <path d='M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2' />
                </svg>
                <span>{loading ? t('audit.scanning') : t('audit.rescan')}</span>
              </button>
            )}

            <button
              type='button'
              onClick={onClose}
              aria-label={t('audit.closeAria')}
              className='flex cursor-pointer items-center justify-center rounded-md border-none bg-transparent p-1 text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'
            >
              <svg
                width='18'
                height='18'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
              >
                <line x1='18' y1='6' x2='6' y2='18' />
                <line x1='6' y1='6' x2='18' y2='18' />
              </svg>
            </button>
          </div>
        </div>

        {/* Metric summary cards */}
        <div className='grid grid-cols-4 gap-2.5 border-b border-white/[0.06] bg-slate-900/60 px-[22px] py-4 pb-3'>
          <button
            type='button'
            onClick={() =>
              setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'critical' ? 'all' : 'critical'))
            }
            data-testid='filter-critical'
            className={cn(
              'flex cursor-pointer flex-col items-start gap-1 rounded-[10px] border p-2.5 px-3 text-left transition-all duration-150 hover:border-white/20 hover:bg-white/[0.08]',
              severityFilter === 'critical'
                ? 'border-red-500 bg-red-500/[0.25]'
                : 'border-white/[0.08] bg-white/[0.04]',
            )}
          >
            <span className='count text-[1.35rem] font-bold leading-none text-red-500'>{summary.critical}</span>
            <span className='label text-[0.72rem] font-semibold uppercase tracking-wider text-slate-400'>
              {t('audit.critical')}
            </span>
          </button>

          <button
            type='button'
            onClick={() => setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'high' ? 'all' : 'high'))}
            data-testid='filter-high'
            className={cn(
              'flex cursor-pointer flex-col items-start gap-1 rounded-[10px] border p-2.5 px-3 text-left transition-all duration-150 hover:border-white/20 hover:bg-white/[0.08]',
              severityFilter === 'high'
                ? 'border-orange-500 bg-orange-500/[0.25]'
                : 'border-white/[0.08] bg-white/[0.04]',
            )}
          >
            <span className='count text-[1.35rem] font-bold leading-none text-orange-500'>{summary.high}</span>
            <span className='label text-[0.72rem] font-semibold uppercase tracking-wider text-slate-400'>
              {t('audit.high')}
            </span>
          </button>

          <button
            type='button'
            onClick={() =>
              setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'moderate' ? 'all' : 'moderate'))
            }
            data-testid='filter-moderate'
            className={cn(
              'flex cursor-pointer flex-col items-start gap-1 rounded-[10px] border p-2.5 px-3 text-left transition-all duration-150 hover:border-white/20 hover:bg-white/[0.08]',
              severityFilter === 'moderate'
                ? 'border-yellow-500 bg-yellow-500/[0.25]'
                : 'border-white/[0.08] bg-white/[0.04]',
            )}
          >
            <span className='count text-[1.35rem] font-bold leading-none text-yellow-500'>{summary.moderate}</span>
            <span className='label text-[0.72rem] font-semibold uppercase tracking-wider text-slate-400'>
              {t('audit.moderate')}
            </span>
          </button>

          <button
            type='button'
            onClick={() => setSeverityFilter((prev: 'all' | AuditSeverity) => (prev === 'low' ? 'all' : 'low'))}
            data-testid='filter-low'
            className={cn(
              'flex cursor-pointer flex-col items-start gap-1 rounded-[10px] border p-2.5 px-3 text-left transition-all duration-150 hover:border-white/20 hover:bg-white/[0.08]',
              severityFilter === 'low' ? 'border-sky-400 bg-sky-500/[0.25]' : 'border-white/[0.08] bg-white/[0.04]',
            )}
          >
            <span className='count text-[1.35rem] font-bold leading-none text-sky-400'>
              {summary.low + summary.info}
            </span>
            <span className='label text-[0.72rem] font-semibold uppercase tracking-wider text-slate-400'>
              {t('audit.lowInfo')}
            </span>
          </button>
        </div>

        {/* Search Input */}
        <div className='flex items-center gap-2.5 border-b border-white/[0.06] px-[22px] py-3 [&>input]:flex-1 [&>input]:border-none [&>input]:bg-transparent [&>input]:text-[0.9rem] [&>input]:text-white [&>input]:placeholder-slate-500 [&>input]:outline-none'>
          <svg
            width='15'
            height='15'
            viewBox='0 0 24 24'
            fill='none'
            stroke='#64748b'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <input
            type='text'
            placeholder={t('audit.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid='audit-search-input'
          />
        </div>

        {/* Vulnerability List */}
        <div
          data-testid='audit-list'
          className='flex max-h-[480px] flex-col gap-3 overflow-y-auto p-3.5 px-[22px] [scrollbar-width:thin]'
        >
          {filteredPackages.length === 0 ? (
            <div className='flex flex-col items-center gap-2.5 px-5 py-10 text-center [&>h3]:m-0 [&>h3]:text-base [&>h3]:font-semibold [&>h3]:text-emerald-400 [&>p]:m-0 [&>p]:max-w-[320px] [&>p]:text-[0.82rem] [&>p]:text-slate-400'>
              <div className='text-[2rem]'>🛡️</div>
              <h3>{summary.total === 0 ? t('audit.noVulnsTitle') : t('audit.noMatchTitle')}</h3>
              <p>{summary.total === 0 ? t('audit.noVulnsDesc') : t('audit.noMatchDesc')}</p>
            </div>
          ) : (
            filteredPackages.map((pkg) => {
              const primaryAdv = pkg.advisories[0];
              const cves: string[] = Array.from(new Set(pkg.advisories.flatMap((a: { cves: string[] }) => a.cves)));
              const parentPath = pkg.topLevelParents.length > 0 ? pkg.topLevelParents.join(', ') : null;

              return (
                <div
                  key={pkg.packageName}
                  data-testid={`audit-item-${pkg.packageName}`}
                  className={cn(
                    'flex flex-col gap-2.5 rounded-xl border bg-slate-800/45 p-3.5 px-4 transition-all duration-150 hover:border-white/25',
                    getCardBorderClass(pkg.highestSeverity),
                  )}
                >
                  <div className='flex flex-wrap items-center justify-between gap-3'>
                    <div className='flex items-center gap-2'>
                      <strong className='text-[0.96rem] font-semibold text-slate-100'>{pkg.packageName}</strong>
                      {parentPath && (
                        <span className='text-[0.74rem] text-slate-400'>{t('audit.via', { parents: parentPath })}</span>
                      )}
                    </div>

                    <div className='flex flex-wrap items-center gap-1.5'>
                      <span
                        className={cn(
                          'rounded-md border px-2 py-[3px] text-[0.68rem] font-bold uppercase tracking-wider',
                          getSeverityBadgeClasses(pkg.highestSeverity),
                        )}
                      >
                        {severityLabel(pkg.highestSeverity)}
                      </span>
                      {cves.map((cve) => (
                        <span
                          key={cve}
                          className='rounded border border-white/10 bg-white/[0.08] px-1.5 py-0.5 font-mono text-[0.7rem] text-slate-300'
                        >
                          {cve}
                        </span>
                      ))}
                    </div>
                  </div>

                  {primaryAdv && (
                    <div className='text-[0.86rem] font-medium leading-[1.4] text-slate-200'>
                      {primaryAdv.title}
                      {pkg.advisories.length > 1 && ` ${t('audit.more', { count: pkg.advisories.length - 1 })}`}
                    </div>
                  )}

                  {primaryAdv?.recommendation && (
                    <div className='flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-slate-900/65 px-3 py-2 text-[0.78rem] text-slate-400 [&>code]:rounded [&>code]:bg-sky-400/10 [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:font-mono [&>code]:text-sky-400'>
                      <span>{t('audit.recommendation')}</span>
                      <code>{primaryAdv.recommendation}</code>
                    </div>
                  )}

                  <div className='mt-0.5 flex items-center justify-between'>
                    <button
                      type='button'
                      onClick={() => handleFocusNode(pkg.packageName)}
                      title={t('audit.focusTitle', { name: pkg.packageName })}
                      data-testid={`focus-node-${pkg.packageName}`}
                      className='flex cursor-pointer items-center gap-1 rounded-md border border-sky-400/35 bg-sky-400/[0.15] px-2.5 py-1 text-[0.76rem] font-semibold text-sky-400 transition-all duration-150 hover:border-sky-400 hover:bg-sky-400/25 hover:text-white'
                    >
                      <svg
                        width='12'
                        height='12'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        aria-hidden='true'
                      >
                        <circle cx='12' cy='12' r='10' />
                        <line x1='22' y1='12' x2='18' y2='12' />
                        <line x1='6' y1='12' x2='2' y2='12' />
                        <line x1='12' y1='6' x2='12' y2='2' />
                        <line x1='12' y1='22' x2='12' y2='18' />
                      </svg>
                      <span>{t('audit.focus')}</span>
                    </button>

                    {primaryAdv?.url && (
                      <a
                        href={primaryAdv.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='flex items-center gap-1 text-[0.76rem] text-slate-500 no-underline transition-colors hover:text-slate-400 hover:underline'
                      >
                        <span>{t('audit.details')}</span>
                        <svg
                          width='11'
                          height='11'
                          viewBox='0 0 24 24'
                          fill='none'
                          stroke='currentColor'
                          strokeWidth='2'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                          aria-hidden='true'
                        >
                          <path d='M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' />
                          <polyline points='15 3 21 3 21 9' />
                          <line x1='10' y1='14' x2='21' y2='3' />
                        </svg>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default AuditModal;
