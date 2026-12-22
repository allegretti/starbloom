import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import HomeTree from '@/components/canvas/HomeTree';
import HomeD3Tree from '@/components/d3/HomeD3Tree';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import { getPreviousPath } from '@/lib/navigationHistory';
import { cn } from '@/lib/cn';
import { StudioPanel } from '@/components/dom/StudioPanel';
import { SecurityTab } from '@/components/dom/Diagnostics/SecurityTab';
import { ComplexityTab } from '@/components/dom/Diagnostics/ComplexityTab';
import { OutdatedTab } from '@/components/dom/Diagnostics/OutdatedTab';
import type { AuditReport, AuditSeverity, PackageAuditSummary } from '@/lib/auditTypes';
import type { OutdatedReport, OutdatedPackageInfo, UpdateType } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import {
  applyComplexityStrictness,
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  isComplexityDisabled,
} from '@/lib/complexityThreshold';
import { formatDiagnosticsReportMarkdown } from '@/lib/diagnosticsMarkdown';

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

export default function DiagnosticsPage() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const router = useRouter();

  // Diagnostics Tab state (Security vs Quality vs Outdated)
  const tabQuery = router?.query?.['tab'];
  const initialTab =
    tabQuery === 'quality' || tabQuery === 'outdated' || tabQuery === 'security'
      ? (tabQuery as 'security' | 'quality' | 'outdated')
      : 'security';
  const [activeTab, setActiveTab] = useState<'security' | 'quality' | 'outdated'>(initialTab);

  useEffect(() => {
    if (tabQuery === 'quality' || tabQuery === 'outdated' || tabQuery === 'security') {
      setActiveTab(tabQuery);
    }
  }, [tabQuery]);

  // Audit state
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportActionMessage, setReportActionMessage] = useState('');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');

  // Quality state
  const [rawComplexityReport, setRawComplexityReport] = useState<ComplexityReport | null>(null);
  const complexityReport = useMemo(
    () => applyComplexityStrictness(rawComplexityReport, settings.complexityStrictness),
    [rawComplexityReport, settings.complexityStrictness],
  );
  useEffect(() => {
    if (complexityReport) {
      emit('starbloom:complexityreport', complexityReport);
    }
  }, [complexityReport]);
  const [qualityFilter, setQualityFilter] = useState<'all' | 'threshold' | 'hotspot'>('all');
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());

  // Outdated state
  const [outdatedReport, setOutdatedReport] = useState<OutdatedReport | null>(null);
  const [outdatedFilter, setOutdatedFilter] = useState<'all' | UpdateType>('all');
  const [copiedPkg, setCopiedPkg] = useState<string | null>(null);

  // Fetch reports on mount
  const fetchReport = useCallback(async (fresh = false) => {
    try {
      setLoading(true);
      const [auditRes, outdatedRes, complexityRes] = await Promise.all([
        fetch(`/api/audit/report${fresh ? '?fresh=true' : ''}`).catch(() => null),
        fetch(`/api/package/outdated${fresh ? '?fresh=true' : ''}`).catch(() => null),
        fetch(`/api/analysis/complexity${fresh ? '?fresh=true' : ''}`).catch(() => null),
      ]);

      if (auditRes && auditRes.ok) {
        const data: AuditReport = await auditRes.json();
        setAuditReport(data);
        emit('starbloom:auditreport', data);
      }

      if (outdatedRes && outdatedRes.ok) {
        const outData: OutdatedReport = await outdatedRes.json();
        setOutdatedReport(outData);
        emit('starbloom:outdatedreport', outData);
      }

      if (complexityRes && complexityRes.ok) {
        const compData: ComplexityReport = await complexityRes.json();
        setRawComplexityReport(compData);
      }
    } catch {
      // Ignore network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchReport(false);
  }, [fetchReport]);

  const handleClose = useCallback(() => {
    const target = getPreviousPath('/diagnostics');
    if (router) {
      void router.push(target);
    } else if (typeof window !== 'undefined') {
      window.location.href = target;
    }
  }, [router]);

  // Handle ESC key to return to previous page
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || target?.isContentEditable) {
        target?.blur();
        return;
      }
      e.preventDefault();
      handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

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
      if (severityFilter !== 'all') {
        if (severityFilter === 'low') {
          if (pkg.highestSeverity !== 'low' && pkg.highestSeverity !== 'info') return false;
        } else if (pkg.highestSeverity !== severityFilter) {
          return false;
        }
      }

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

  const outdatedSummary = useMemo(
    () =>
      outdatedReport?.summary ?? {
        major: 0,
        minor: 0,
        patch: 0,
        total: 0,
      },
    [outdatedReport?.summary],
  );

  const filteredOutdated = useMemo(() => {
    if (!outdatedReport || !outdatedReport.packages) return [];
    const list: OutdatedPackageInfo[] = Object.values(outdatedReport.packages);
    const q = search.trim().toLowerCase();

    return list.filter((pkg) => {
      if (outdatedFilter !== 'all' && pkg.updateType !== outdatedFilter) {
        return false;
      }
      if (q) {
        return pkg.packageName.toLowerCase().includes(q);
      }
      return true;
    });
  }, [outdatedReport, search, outdatedFilter]);

  const filteredComplexityFiles = useMemo(() => {
    if (!complexityReport || !complexityReport.files) return [];
    let list = Object.values(complexityReport.files);
    const q = search.trim().toLowerCase();
    const threshold = getEffectiveComplexityThreshold(complexityReport);
    const hotspot = getHotspotThresholds(threshold);

    if (q) {
      list = list.filter(
        (f) =>
          (f?.filename || '').toLowerCase().includes(q) ||
          (f?.functions || []).some((fn) => (fn?.name || '').toLowerCase().includes(q)),
      );
    }

    if (qualityFilter === 'threshold') {
      list = isComplexityDisabled(threshold) ? [] : list.filter((f) => f.cognitiveMax >= threshold);
    } else if (qualityFilter === 'hotspot') {
      list = isComplexityDisabled(threshold) ? [] : list.filter((f) => f.hotspot >= hotspot.medium);
    }

    return list.sort((a, b) => b.hotspot - a.hotspot || b.cognitiveMax - a.cognitiveMax);
  }, [complexityReport, search, qualityFilter]);

  const severityLabel = (severity: AuditSeverity) =>
    severity === 'critical'
      ? t('audit.critical')
      : severity === 'high'
        ? t('audit.high')
        : severity === 'moderate'
          ? t('audit.moderate')
          : t('audit.lowInfo');

  const handleFocusNode = (nodeId: string) => {
    emit('starbloom:selectnode', { nodeId });
  };

  const getDiagnosticsMarkdown = () =>
    formatDiagnosticsReportMarkdown({ auditReport, complexityReport, outdatedReport });

  const handleCopyReport = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API is unavailable');
      await navigator.clipboard.writeText(getDiagnosticsMarkdown());
      setReportActionMessage(t('diagnostics.reportCopied'));
    } catch {
      setReportActionMessage(t('diagnostics.reportCopyFailed'));
    }
  };

  const handleDownloadReport = () => {
    let objectUrl: string | null = null;
    let link: HTMLAnchorElement | null = null;
    try {
      const report = getDiagnosticsMarkdown();
      const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' });
      objectUrl = URL.createObjectURL(blob);
      link = document.createElement('a');
      link.href = objectUrl;
      link.download = `starbloom-diagnostics-${new Date().toISOString().slice(0, 10)}.md`;
      document.body.appendChild(link);
      link.click();
      setReportActionMessage(t('diagnostics.reportDownloaded'));
    } catch {
      setReportActionMessage(t('diagnostics.reportDownloadFailed'));
    } finally {
      link?.remove();
      const urlToRevoke = objectUrl;
      if (urlToRevoke) window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000);
    }
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, nodeId: string) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    handleFocusNode(nodeId);
  };

  return (
    <>
      {settings.viewMode === '2d' && <HomeD3Tree />}
      <div className='pointer-events-none fixed inset-x-0 bottom-[44px] top-[60px] z-30 flex justify-end px-3 max-md:bottom-[40px] max-md:top-[56px] max-md:px-1.5'>
        {/* 3D background hint */}
        <div className='pointer-events-none flex flex-1 items-end p-2 max-md:hidden'>
          <div className='inline-flex select-none items-center gap-2 rounded-full border border-white/10 bg-[var(--starbloom-bg,rgba(15,23,42,0.78))] px-3.5 py-1.5 text-xs font-medium text-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-[14px]'>
            <span className='h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' />
            <span>{t('nav.diagnostics')}</span>
            <span className='text-[0.7rem] text-white/45'>{t('settings.resizeHint')}</span>
          </div>
        </div>

        {/* Resizable Diagnostics Drawer */}
        <StudioPanel
          storageKey='starbloom:diagnostics:panel-width'
          color='green'
          defaultWidthRatio={0.5}
          dataTestId='diagnostics-panel'
          className='border border-white/[0.12] bg-[rgba(14,17,26,0.88)] text-[var(--starbloom-text,#f8fafc)] shadow-[-12px_0_44px_rgba(0,0,0,0.65)] backdrop-blur-[24px]'>
          {/* 1. Header */}
          <div className='flex flex-shrink-0 items-center justify-between border-b border-white/[0.08] bg-slate-900/60 px-5 py-3.5'>
            <div className='flex items-center gap-3'>
              <div
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg border',
                  getShieldClasses(summary.total > 0 ? highestSeverityOverall : 'clean'),
                )}>
                <svg
                  width='18'
                  height='18'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'>
                  <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
                  <path d='m9 12 2 2 4-4' />
                </svg>
              </div>
              <div>
                <h1 className='m-0 text-base font-bold tracking-tight text-white'>{t('nav.diagnostics')}</h1>
                <p className='m-0 text-[0.74rem] text-slate-400'>
                  {activeTab === 'security'
                    ? summary.total > 0
                      ? t('status.vulnsCount', { count: summary.total })
                      : t('audit.noVulnsDesc')
                    : activeTab === 'quality'
                      ? complexityReport?.summary
                        ? isComplexityDisabled(getEffectiveComplexityThreshold(complexityReport))
                          ? `0 over threshold (disabled), ${complexityReport.summary.functionsCount} functions`
                          : `${complexityReport.summary.overThresholdCount} over threshold (≥${getEffectiveComplexityThreshold(complexityReport)}), ${complexityReport.summary.functionsCount} functions`
                        : t('quality.subtitle')
                      : outdatedSummary.total > 0
                        ? `${outdatedSummary.total} packages have updates available`
                        : t('outdated.noOutdatedDesc')}
                </p>
              </div>
            </div>

            <div className='flex flex-shrink-0 items-center gap-2'>
              <button
                type='button'
                onClick={() => fetchReport(true)}
                disabled={loading}
                title={t('audit.rescanTitle')}
                data-testid='diagnostics-rescan-button'
                className='flex flex-shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[0.76rem] font-medium text-slate-200 transition-all duration-150 hover:border-emerald-400/40 hover:bg-emerald-500/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-50'>
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  className={cn('transition-transform duration-500', loading && 'animate-spin')}>
                  <path d='M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2' />
                </svg>
                <span className='whitespace-nowrap'>{loading ? t('audit.scanning') : t('audit.rescan')}</span>
              </button>

              <button
                type='button'
                onClick={handleClose}
                aria-label={t('audit.closeAria')}
                title={t('audit.closeAria')}
                data-testid='diagnostics-close-button'
                className='group flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition-all duration-150 hover:border-white/20 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400'>
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2.2'
                  strokeLinecap='round'
                  strokeLinejoin='round'>
                  <line x1='18' y1='6' x2='6' y2='18' />
                  <line x1='6' y1='6' x2='18' y2='18' />
                </svg>
              </button>
            </div>
          </div>

          {/* Navigation Tabs and report actions */}
          <div
            data-testid='diagnostics-toolbar'
            className='flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-white/[0.08] bg-slate-950/70 px-3 py-2 sm:px-5'>
            <div className='flex min-w-0 flex-wrap items-center justify-start gap-2'>
              <button
                type='button'
                onClick={() => {
                  setActiveTab('security');
                  setSearch('');
                }}
                data-testid='tab-security'
                className={cn(
                  'flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1 text-left text-xs font-semibold transition-all',
                  activeTab === 'security'
                    ? 'bg-white/10 text-white shadow-sm border border-white/15'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent',
                )}>
                <span>🛡️</span>
                <span className='whitespace-nowrap'>{t('outdated.tabSecurity')}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 font-mono text-[10.5px]',
                    summary.total > 0 ? 'bg-red-500/25 text-red-300 font-bold' : 'bg-white/10 text-slate-400',
                  )}>
                  {summary.total}
                </span>
              </button>

              <button
                type='button'
                onClick={() => {
                  setActiveTab('quality');
                  setSearch('');
                }}
                data-testid='tab-quality'
                className={cn(
                  'flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1 text-left text-xs font-semibold transition-all',
                  activeTab === 'quality'
                    ? 'bg-white/10 text-white shadow-sm border border-white/15'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent',
                )}>
                <span>🧠</span>
                <span className='whitespace-nowrap'>{t('quality.tabTitle')}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 font-mono text-[10.5px]',
                    (complexityReport?.summary?.overThresholdCount ?? 0) > 0
                      ? 'bg-rose-500/25 text-rose-300 font-bold'
                      : 'bg-white/10 text-slate-400',
                  )}>
                  {complexityReport?.summary?.overThresholdCount ?? 0}
                </span>
              </button>
            </div>

            <div className='flex min-w-max flex-1 items-center justify-between gap-2'>
              <button
                type='button'
                onClick={() => {
                  setActiveTab('outdated');
                  setSearch('');
                }}
                data-testid='tab-outdated'
                className={cn(
                  'flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1 text-left text-xs font-semibold transition-all',
                  activeTab === 'outdated'
                    ? 'bg-white/10 text-white shadow-sm border border-white/15'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent',
                )}>
                <span>📦</span>
                <span className='whitespace-nowrap'>{t('outdated.tabTitle')}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 font-mono text-[10.5px]',
                    outdatedSummary.total > 0
                      ? 'bg-amber-500/25 text-amber-300 font-bold'
                      : 'bg-white/10 text-slate-400',
                  )}>
                  {outdatedSummary.total}
                </span>
              </button>

              <div className='flex items-center justify-end gap-1.5'>
                <button
                  type='button'
                  onClick={() => void handleCopyReport()}
                  disabled={loading}
                  title={t('diagnostics.copyReportTitle')}
                  aria-label={t('diagnostics.copyReport')}
                  data-testid='diagnostics-copy-report'
                  className='flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-40'>
                  <svg
                    width='15'
                    height='15'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='1.8'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    aria-hidden='true'>
                    <rect x='8' y='8' width='13' height='13' rx='2' />
                    <path d='M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3' />
                  </svg>
                </button>
                <button
                  type='button'
                  onClick={handleDownloadReport}
                  disabled={loading}
                  title={t('diagnostics.downloadReportTitle')}
                  aria-label={t('diagnostics.downloadReport')}
                  data-testid='diagnostics-download-report'
                  className='flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-40'>
                  <svg
                    width='15'
                    height='15'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='1.8'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    aria-hidden='true'>
                    <path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' />
                    <path d='m7 10 5 5 5-5M12 15V3' />
                  </svg>
                </button>
              </div>
              <span className='sr-only absolute' role='status' aria-live='polite'>
                {reportActionMessage}
              </span>
            </div>
          </div>

          {activeTab === 'security' && (
            <SecurityTab
              search={search}
              setSearch={setSearch}
              severityFilter={severityFilter}
              setSeverityFilter={setSeverityFilter}
              summary={summary}
              filteredPackages={filteredPackages}
              severityLabel={severityLabel}
              handleFocusNode={handleFocusNode}
              handleCardKeyDown={handleCardKeyDown}
            />
          )}

          {activeTab === 'quality' && (
            <ComplexityTab
              search={search}
              setSearch={setSearch}
              complexityReport={complexityReport}
              qualityFilter={qualityFilter}
              setQualityFilter={setQualityFilter}
              expandedFiles={expandedFiles}
              setExpandedFiles={setExpandedFiles}
              filteredComplexityFiles={filteredComplexityFiles}
              handleFocusNode={handleFocusNode}
              handleCardKeyDown={handleCardKeyDown}
            />
          )}

          {activeTab === 'outdated' && (
            <OutdatedTab
              search={search}
              setSearch={setSearch}
              outdatedFilter={outdatedFilter}
              setOutdatedFilter={setOutdatedFilter}
              copiedPkg={copiedPkg}
              setCopiedPkg={setCopiedPkg}
              outdatedSummary={outdatedSummary}
              filteredOutdated={filteredOutdated}
              handleFocusNode={handleFocusNode}
              handleCardKeyDown={handleCardKeyDown}
            />
          )}
        </StudioPanel>
      </div>
    </>
  );
}

DiagnosticsPage.canvas = () => <HomeTree />;
