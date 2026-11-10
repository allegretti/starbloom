import React from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/i18n/I18nContext';
import { FPS_TARGET_OPTIONS, FpsState } from './autoQuality';

export interface AutoQualityControlProps {
  /** Whether the automatic quality optimizer is on. */
  enabled: boolean;
  /** Target frame rate chosen by the user. */
  targetFps: number;
  /** Live measured frame rate (0 while sampling is inactive). */
  fps: number;
  /** Colour bucket derived from `fps` and `targetFps`. */
  state: FpsState;
  onToggle: () => void;
  onTargetChange: (targetFps: number) => void;
}

const STATE_CLASSES: Record<FpsState, { dot: string; text: string }> = {
  green: { dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]', text: 'text-emerald-200' },
  yellow: { dot: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]', text: 'text-amber-200' },
  red: { dot: 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)]', text: 'text-rose-200' },
  idle: { dot: 'bg-slate-500', text: 'text-slate-400' },
};

/**
 * Compact Auto-quality control for the StatusBar: live FPS colour indicator,
 * an on/off toggle and the target FPS selector.
 */
export function AutoQualityControl({
  enabled,
  targetFps,
  fps,
  state,
  onToggle,
  onTargetChange,
}: AutoQualityControlProps) {
  const { t } = useTranslation();
  const palette = STATE_CLASSES[state];

  return (
    <div
      data-testid='auto-quality-control'
      className='inline-flex h-[26px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5'>
      <span
        aria-hidden='true'
        data-testid='auto-quality-indicator'
        data-state={state}
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', palette.dot)}
      />
      <span
        data-testid='auto-quality-fps'
        title={t('status.autoQualityTargetTitle')}
        className={cn('min-w-[46px] text-center font-mono text-[10px] font-bold tabular-nums', palette.text)}>
        {fps > 0 ? `${fps} FPS` : '-- FPS'}
      </span>

      <button
        type='button'
        role='switch'
        aria-checked={enabled}
        aria-label={t('status.autoQualityAria')}
        title={t('status.autoQualityAria')}
        data-testid='auto-quality-toggle'
        onClick={onToggle}
        className={cn(
          'inline-flex h-[20px] cursor-pointer items-center gap-1 rounded border px-1.5 text-[10px] font-semibold whitespace-nowrap transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-1',
          enabled
            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100 shadow-[0_0_8px_rgba(52,211,153,0.25)]'
            : 'border-white/[0.08] bg-white/[0.04] text-slate-400 hover:border-white/20 hover:text-slate-200',
        )}>
        <span className={cn('h-1 w-1 rounded-full', enabled ? 'bg-emerald-300' : 'bg-slate-500')} aria-hidden='true' />
        <span>{enabled ? t('status.autoQuality') : t('status.autoQualityOff')}</span>
      </button>

      <label className='inline-flex items-center gap-1'>
        <span className='sr-only'>{t('status.autoQualityTarget')}</span>
        <select
          value={targetFps}
          title={t('status.autoQualityTargetTitle')}
          aria-label={t('status.autoQualityTarget')}
          data-testid='auto-quality-target'
          onChange={(event) => onTargetChange(Number(event.target.value))}
          className='h-[20px] cursor-pointer rounded border border-white/[0.08] bg-slate-900/80 px-1 font-mono text-[10px] font-semibold text-slate-300 outline-none transition-colors hover:border-white/20 focus:border-emerald-400/60'>
          {FPS_TARGET_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default AutoQualityControl;
