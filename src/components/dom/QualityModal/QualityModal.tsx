import React, { useState, useMemo, useEffect } from 'react';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { emit } from '@/lib/groveEvents';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface QualityModalProps {
  isOpen: boolean;
  onClose: () => void;
  complexityReport?: ComplexityReport | null;
  onRescan?: () => Promise<void> | void;
  loading?: boolean;
}

function getComplexityBadgeClasses(score: number, threshold = 15): string {
  if (score >= threshold) {
    return 'border-rose-500/40 bg-rose-500/20 text-rose-400';
  }
  if (score >= Math.round(threshold / 2)) {
    return 'border-amber-500/40 bg-amber-500/20 text-amber-300';
  }
  return 'border-cyan-500/40 bg-cyan-500/20 text-cyan-300';
}

function getHotspotBadgeClasses(hotspot: number): string {
  if (hotspot >= 25) {
    return 'border-rose-500/40 bg-rose-500/20 text-rose-400';
  }
  if (hotspot >= 10) {
    return 'border-amber-500/40 bg-amber-500/20 text-amber-300';
  }
  return 'border-white/10 bg-white/5 text-white/50';
}

export function QualityModal({
  isOpen,
  onClose,
  complexityReport,
  onRescan,
  loading = false,
}: QualityModalProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filterOverThreshold, setFilterOverThreshold] = useState(false);
  const [expandedFile, setExpandedFile] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const threshold = complexityReport?.threshold || 15;

  const sortedFiles = useMemo(() => {
    if (!complexityReport || !complexityReport.files) return [];
    let list = Object.values(complexityReport.files);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (f) =>
          f.filename.toLowerCase().includes(q) ||
          f.functions.some((fn) => fn.name.toLowerCase().includes(q)),
      );
    }

    if (filterOverThreshold) {
      list = list.filter((f) => f.cognitiveMax >= threshold);
    }

    // Sort by hotspot risk descending, then cognitiveSum
    return list.sort((a, b) => b.hotspot - a.hotspot || b.cognitiveSum - a.cognitiveSum);
  }, [complexityReport, search, filterOverThreshold, threshold]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-4xl max-h-[88vh] bg-zinc-950/95 border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('quality.title')}</h2>
              <p className="text-xs text-white/50">{t('quality.subtitle')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onRescan && (
              <button
                onClick={onRescan}
                disabled={loading}
                className="px-3 py-1.5 text-xs font-medium text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition disabled:opacity-50"
              >
                {loading ? t('quality.analyzing') : t('quality.reanalyze')}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-white/40 hover:text-white rounded-lg hover:bg-white/5 transition"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Metrics Banner */}
        {complexityReport?.summary && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 px-6 py-4 border-b border-white/10 bg-white/[0.01]">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">{t('quality.files')}</span>
              <p className="text-xl font-bold text-white">{complexityReport.summary.filesCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">{t('quality.functions')}</span>
              <p className="text-xl font-bold text-white">{complexityReport.summary.functionsCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/[0.08] border border-rose-500/20">
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400/80">
                {t('quality.overThreshold', { threshold })}
              </span>
              <p className="text-xl font-bold text-rose-400">{complexityReport.summary.overThresholdCount}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">{t('quality.avgComplexity')}</span>
              <p className="text-xl font-bold text-white">{complexityReport.summary.avgCognitive}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/40">{t('quality.p90Complexity')}</span>
              <p className="text-xl font-bold text-white">{complexityReport.summary.p90Cognitive}</p>
            </div>
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-white/10 bg-white/[0.02]">
          <div className="relative flex-1 min-w-[220px]">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('quality.filterPlaceholder')}
              className="w-full pl-9 pr-3 py-1.5 text-xs text-white bg-white/5 border border-white/10 rounded-lg placeholder-white/30 focus:outline-none focus:border-cyan-500/50"
            />
          </div>
          <button
            onClick={() => setFilterOverThreshold((prev) => !prev)}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg border transition',
              filterOverThreshold
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                : 'bg-white/5 text-white/60 border-white/10 hover:text-white',
            )}
          >
            {t('quality.filterOverThresholdOnly', { threshold })}
          </button>
        </div>

        {/* File & Function List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {sortedFiles.length === 0 ? (
            <div className="text-center py-12 text-white/40 text-sm">
              {search || filterOverThreshold ? t('quality.noMatch') : t('quality.noData')}
            </div>
          ) : (
            sortedFiles.map((file) => {
              const isExpanded = expandedFile === file.filename;
              return (
                <div
                  key={file.filename}
                  className="rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition overflow-hidden"
                >
                  <div
                    className="flex items-center justify-between p-4 cursor-pointer"
                    onClick={() => setExpandedFile(isExpanded ? null : file.filename)}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          emit('grove:selectnode', { nodeId: file.filename });
                        }}
                        title={t('quality.focus3d')}
                        className="p-1 text-white/40 hover:text-cyan-400 transition"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      </button>
                      <div>
                        <span className="font-mono text-xs text-white font-medium">{file.filename}</span>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-white/40">
                          <span>{t('quality.sloc', { count: file.sloc })}</span>
                          <span>•</span>
                          <span>{t('quality.functionsCount', { count: file.functionsCount })}</span>
                          <span>•</span>
                          <span>{t('quality.commits', { count: file.churn })}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'px-2 py-0.5 text-[11px] font-mono rounded border',
                          getComplexityBadgeClasses(file.cognitiveMax, threshold),
                        )}
                        title={`Max Cognitive Complexity: ${file.cognitiveMax}`}
                      >
                        Max {file.cognitiveMax}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 text-[11px] font-mono rounded border',
                          getHotspotBadgeClasses(file.hotspot),
                        )}
                        title={`Hotspot Score: ${file.hotspot}`}
                      >
                        Hotspot {file.hotspot}
                      </span>
                      <svg
                        className={cn('w-4 h-4 text-white/40 transition-transform', isExpanded && 'rotate-180')}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>

                  {/* Functions Breakdown */}
                  {isExpanded && (
                    <div className="border-t border-white/5 bg-black/40 p-4 space-y-2">
                      {file.functions.length === 0 ? (
                        <p className="text-xs text-white/40 italic">{t('quality.noFunctions')}</p>
                      ) : (
                        file.functions.map((fn, idx) => (
                          <div
                            key={`${fn.name}-${idx}`}
                            className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] border border-white/5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-cyan-300 font-medium">{fn.name}</span>
                              <span className="text-[10px] text-white/40 font-mono">
                                L{fn.start.line}:{fn.start.column} ({fn.sloc} lines)
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-white/40 font-mono">
                                {t('quality.cyclomatic', { score: fn.cyclomatic })}
                              </span>
                              <span
                                className={cn(
                                  'px-2 py-0.5 text-[10px] font-mono rounded border',
                                  getComplexityBadgeClasses(fn.cognitive, threshold),
                                )}
                              >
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
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default QualityModal;
