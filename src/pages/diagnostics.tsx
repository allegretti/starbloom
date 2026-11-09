import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import HomeTree from '@/components/canvas/HomeTree';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import { getPreviousPath } from '@/lib/navigationHistory';
import { cn } from '@/lib/cn';
import type { AuditReport, AuditSeverity, PackageAuditSummary } from '@/lib/auditTypes';
import type { OutdatedReport, OutdatedPackageInfo, UpdateType } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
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

export default function DiagnosticsPage() {
  const { t } = useTranslation();
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    router = null;
  }

  // Resizable split panel width (defaults to 50% of screen width)
  const [panelWidth, setPanelWidth] = useState<number>(760);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ startX: number; startWidth: number }>({ startX: 0, startWidth: 760 });
  const drawerRef = useRef<HTMLDivElement>(null);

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
  const [complexityReport, setComplexityReport] = useState<ComplexityReport | null>(null);
  const [qualityFilter, setQualityFilter] = useState<'all' | 'threshold' | 'hotspot'>('all');
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());

  // Outdated state
  const [outdatedReport, setOutdatedReport] = useState<OutdatedReport | null>(null);
  const [outdatedFilter, setOutdatedFilter] = useState<'all' | UpdateType>('all');
  const [copiedPkg, setCopiedPkg] = useState<string | null>(null);

  // Prevent wheel event propagation to 3D canvas
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    const stopWheel = (e: Event) => e.stopPropagation();
    el.addEventListener('wheel', stopWheel, { passive: true });
    return () => el.removeEventListener('wheel', stopWheel);
  }, []);

  // Compute 50% width default on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('grove:diagnostics:panel-width');
      if (stored) {
        const val = parseInt(stored, 10);
        if (!isNaN(val) && val >= 360 && val <= window.innerWidth - 60) {
          setPanelWidth(val);
          return;
        }
      }
      if (typeof window !== 'undefined') {
        const initial = Math.round(window.innerWidth * 0.5);
        setPanelWidth(Math.max(360, Math.min(window.innerWidth - 60, initial)));
      }
    } catch {
      // Ignore localStorage read errors
    }
  }, []);

  const syncLayoutWidth = useCallback((widthPx: number) => {
    if (typeof window === 'undefined') return;
    const effective = window.innerWidth > 640 && widthPx > 0 ? widthPx + 12 : 0;
    document.documentElement.style.setProperty('--grove-settings-width', `${effective}px`);
    emit('grove:settingslayout', { width: effective });
    emit('grove:panellayout', { width: effective });
  }, []);

  useEffect(() => {
    syncLayoutWidth(panelWidth);
  }, [panelWidth, syncLayoutWidth]);

  useEffect(() => {
    return () => {
      document.documentElement.style.setProperty('--grove-settings-width', '0px');
      emit('grove:settingslayout', { width: 0 });
      emit('grove:panellayout', { width: 0 });
    };
  }, []);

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
        emit('grove:auditreport', data);
      }

      if (outdatedRes && outdatedRes.ok) {
        const outData: OutdatedReport = await outdatedRes.json();
        setOutdatedReport(outData);
        emit('grove:outdatedreport', outData);
      }

      if (complexityRes && complexityRes.ok) {
        const compData: ComplexityReport = await complexityRes.json();
        setComplexityReport(compData);
        emit('grove:complexityreport', compData);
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
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose]);

  // Drag resizing logic
  const resizerRef = useRef<HTMLDivElement>(null);
  const panelWidthRef = useRef(panelWidth);
  useEffect(() => {
    panelWidthRef.current = panelWidth;
  }, [panelWidth]);

  useEffect(() => {
    const el = resizerRef.current;
    if (!el) return;

    const handleNativePointerDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      emit('grove:panelresizing', { resizing: true });
      setIsDragging(true);
      dragStartRef.current = { startX: e.clientX, startWidth: panelWidthRef.current };
    };

    el.addEventListener('pointerdown', handleNativePointerDown);
    return () => {
      el.removeEventListener('pointerdown', handleNativePointerDown);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    emit('grove:panelresizing', { resizing: true });
    setIsDragging(true);
    dragStartRef.current = { startX: e.clientX, startWidth: panelWidthRef.current };
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const delta = dragStartRef.current.startX - e.clientX;
      const minW = 360;
      const maxW = Math.max(minW, window.innerWidth - 60);
      const nextWidth = Math.max(minW, Math.min(maxW, dragStartRef.current.startWidth + delta));
      setPanelWidth(nextWidth);
      syncLayoutWidth(nextWidth);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      emit('grove:panelresizing', { resizing: false });
      try {
        localStorage.setItem('grove:diagnostics:panel-width', String(panelWidthRef.current));
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      emit('grove:panelresizing', { resizing: false });
    };
  }, [isDragging, syncLayoutWidth]);

  const handleDoubleClickResizer = () => {
    const default50 = Math.round(window.innerWidth * 0.5);
    setPanelWidth(default50);
    syncLayoutWidth(default50);
    try {
      localStorage.setItem('grove:diagnostics:panel-width', String(default50));
    } catch {
      // Ignore storage errors
    }
  };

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
    const threshold = complexityReport.threshold || 15;

    if (q) {
      list = list.filter(
        (f) =>
          (f?.filename || '').toLowerCase().includes(q) ||
          (f?.functions || []).some((fn) => (fn?.name || '').toLowerCase().includes(q)),
      );
    }

    if (qualityFilter === 'threshold') {
      list = list.filter((f) => f.cognitiveMax >= threshold);
    } else if (qualityFilter === 'hotspot') {
      list = list.filter((f) => f.hotspot >= 10);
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
    emit('grove:selectnode', { nodeId });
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
      link.download = `node-grove-diagnostics-${new Date().toISOString().slice(0, 10)}.md`;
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
    <div className='pointer-events-none fixed inset-x-0 bottom-[44px] top-[60px] z-30 flex justify-end px-3 max-md:bottom-[40px] max-md:top-[56px] max-md:px-1.5'>
      {/* 3D background hint */}
      <div className='pointer-events-none flex flex-1 items-end p-2 max-md:hidden'>
        <div className='inline-flex select-none items-center gap-2 rounded-full border border-white/10 bg-[var(--grove-bg,rgba(15,23,42,0.78))] px-3.5 py-1.5 text-xs font-medium text-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-[14px]'>
          <span className='h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' />
          <span>{t('nav.diagnostics')}</span>
          <span className='text-[0.7rem] text-white/45'>{t('settings.resizeHint')}</span>
        </div>
      </div>

      {/* Resizable 70% Diagnostics Drawer */}
      <aside
        ref={drawerRef}
        data-testid='diagnostics-panel'
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: `${panelWidth}px`,
          transition: isDragging ? 'none' : 'width 0.16s ease',
        }}
        className='pointer-events-auto relative flex h-full max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[rgba(14,17,26,0.88)] text-[var(--grove-text,#f8fafc)] shadow-[-12px_0_44px_rgba(0,0,0,0.65)] backdrop-blur-[24px] max-md:!w-full max-md:max-w-full'>
        {/* Left Drag Handle */}
        <div
          ref={resizerRef}
          onPointerDown={handlePointerDown}
          onDoubleClick={handleDoubleClickResizer}
          title={t('settings.resizeTitle')}
          aria-label={t('settings.resizeAria')}
          className={cn(
            'group absolute bottom-0 left-0 top-0 z-20 flex w-2.5 cursor-col-resize select-none items-center justify-center transition-colors duration-150 hover:bg-emerald-500/20 max-md:hidden',
            isDragging ? 'bg-emerald-500/35' : 'bg-transparent',
          )}>
          <div
            className={cn(
              'h-9 w-[3px] rounded-sm transition-colors duration-150 group-hover:bg-emerald-400',
              isDragging ? 'bg-emerald-400' : 'bg-white/20',
            )}
          />
        </div>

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
                      ? `${complexityReport.summary.overThresholdCount} over threshold (≥${complexityReport.threshold || 15}), ${complexityReport.summary.functionsCount} functions`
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
                  outdatedSummary.total > 0 ? 'bg-amber-500/25 text-amber-300 font-bold' : 'bg-white/10 text-slate-400',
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
                  <button
                    type='button'
                    onClick={() => setSearch('')}
                    className='text-slate-400 hover:text-white text-xs'>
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
            <div className='flex-1 overflow-y-auto p-4 grove-scroll'>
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
        )}

        {activeTab === 'quality' && (
          <>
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
                  {complexityReport?.summary?.overThresholdCount ?? 0}
                </span>
                <span className='text-[0.72rem] font-medium text-slate-400'>
                  {t('quality.overThreshold', { threshold: complexityReport?.threshold || 15 })}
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
                <span className='font-mono text-xl font-bold text-amber-400'>
                  {Object.values(complexityReport?.files ?? {}).filter((f) => f.hotspot >= 10).length}
                </span>
                <span className='text-[0.72rem] font-medium text-slate-400'>
                  {t('quality.highHotspots', { score: 10 })}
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
                  <button
                    type='button'
                    onClick={() => setSearch('')}
                    className='text-slate-400 hover:text-white text-xs'>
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
                          ? t('quality.overThreshold', { threshold: complexityReport?.threshold || 15 })
                          : t('quality.highHotspots', { score: 10 })}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Files List */}
            <div className='flex-1 overflow-y-auto p-4 grove-scroll'>
              {filteredComplexityFiles.length > 0 ? (
                <div className='flex flex-col gap-3'>
                  {filteredComplexityFiles.map((file) => {
                    const isExpanded = expandedFiles.has(file.filename);
                    const threshold = complexityReport?.threshold || 15;
                    const isCritical = file.cognitiveMax >= threshold;
                    const isModerate = file.cognitiveMax >= 8;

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
                                file.hotspot >= 20
                                  ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                                  : file.hotspot >= 10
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
                              className={cn(
                                'text-slate-400 transition-transform duration-200',
                                isExpanded && 'rotate-180',
                              )}>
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
                                        fn.cognitive >= threshold
                                          ? 'border-rose-500/40 bg-rose-500/20 text-rose-300 font-bold'
                                          : fn.cognitive >= 8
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
        )}

        {activeTab === 'outdated' && (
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
                  <button
                    type='button'
                    onClick={() => setSearch('')}
                    className='text-slate-400 hover:text-white text-xs'>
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
            <div className='flex-1 overflow-y-auto p-4 grove-scroll'>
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
        )}
      </aside>
    </div>
  );
}

DiagnosticsPage.canvas = () => <HomeTree />;
