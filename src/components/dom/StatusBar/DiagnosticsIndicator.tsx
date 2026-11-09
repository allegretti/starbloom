import React from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/i18n/I18nContext';

export interface DiagnosticsIndicatorProps {
  errorsCount: number;
  warningsCount: number;
  errorTab?: 'security' | 'quality' | 'outdated';
  warningTab?: 'security' | 'quality' | 'outdated';
  onNavigate?: (tab?: 'security' | 'quality' | 'outdated') => void;
}

export function DiagnosticsIndicator({
  errorsCount,
  warningsCount,
  errorTab = 'security',
  warningTab = 'security',
  onNavigate,
}: DiagnosticsIndicatorProps) {
  const { t } = useTranslation();

  const tooltip = t('status.diagnosticsTooltip', {
    errors: errorsCount,
    warnings: warningsCount,
  });

  return (
    <div
      data-testid='status-diagnostics-indicator'
      title={tooltip}
      aria-label={t('status.diagnosticsAria', { errors: errorsCount, warnings: warningsCount })}
      className='inline-flex h-[26px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 text-[11px] font-mono text-slate-300 transition-all hover:border-white/20 hover:bg-white/[0.06]'>
      {/* Errors Segment */}
      <button
        type='button'
        onClick={(e) => {
          e.stopPropagation();
          onNavigate?.(errorTab);
        }}
        data-testid='status-errors-button'
        aria-label={`${errorsCount} errors`}
        className={cn(
          'flex h-full cursor-pointer items-center gap-1 rounded px-1 transition-colors hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-rose-400',
          errorsCount > 0 ? 'text-rose-400 font-semibold' : 'text-slate-400 hover:text-slate-200',
        )}>
        <svg
          width='13'
          height='13'
          viewBox='0 0 16 16'
          fill='none'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'>
          <circle cx='8' cy='8' r='6.5' />
          <line x1='5.5' y1='5.5' x2='10.5' y2='10.5' />
          <line x1='10.5' y1='5.5' x2='5.5' y2='10.5' />
        </svg>
        <span>{errorsCount}</span>
      </button>

      {/* Warnings Segment */}
      <button
        type='button'
        onClick={(e) => {
          e.stopPropagation();
          onNavigate?.(warningTab);
        }}
        data-testid='status-warnings-button'
        aria-label={`${warningsCount} warnings`}
        className={cn(
          'flex h-full cursor-pointer items-center gap-1 rounded px-1 transition-colors hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber-400',
          warningsCount > 0 ? 'text-amber-400 font-semibold' : 'text-slate-400 hover:text-slate-200',
        )}>
        <svg
          width='13'
          height='13'
          viewBox='0 0 16 16'
          fill='none'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'>
          <path d='M7.13 2.5a1 1 0 0 1 1.74 0l5.8 10.05A1 1 0 0 1 13.8 14H2.2a1 1 0 0 1-.87-1.45L7.13 2.5z' />
          <line x1='8' y1='6.2' x2='8' y2='9.5' />
          <line x1='8' y1='11.8' x2='8.01' y2='11.8' />
        </svg>
        <span>{warningsCount}</span>
      </button>
    </div>
  );
}

export default DiagnosticsIndicator;

