import { ShortcutKbd } from './ShortcutKbd';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';
import type { AuditReport } from '@/lib/auditTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';

interface ProjectToolsProps {
  isPresentationActive: boolean;
  isPhysicsFrozen: boolean;
  auditReport?: AuditReport | null;
  isAuditing?: boolean;
  onOpenAudit?: () => void;
  onTogglePhysics: () => void;
  complexityReport?: ComplexityReport | null;
  onOpenQuality?: () => void;
}

/** Architecture mesh, proportional weight, radar, presentation and physics. */
export function ProjectTools({
  isPresentationActive,
  isPhysicsFrozen,
  onTogglePhysics,
  complexityReport,
  onOpenQuality,
}: ProjectToolsProps) {
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();

  return (
    <>
      <div
        aria-label={t('status.projectTools')}
        className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
        <button
          type='button'
          onClick={() => {
            const next = !settings.showArchitectureMesh;
            updateSetting('showArchitectureMesh', next);
            emit('grove:togglemesh', { enabled: next });
          }}
          title={settings.showArchitectureMesh ? t('status.meshHide') : t('status.meshShow')}
          aria-label={t('status.meshToggle')}
          data-testid='architecture-mesh-button'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-400 focus-visible:outline-offset-1',
            settings.showArchitectureMesh
              ? 'border-purple-400/50 bg-purple-500/20 text-purple-200 shadow-[0_0_10px_rgba(192,132,252,0.45)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-purple-400/40 hover:bg-purple-500/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='18' cy='5' r='3' />
            <circle cx='6' cy='12' r='3' />
            <circle cx='18' cy='19' r='3' />
            <line x1='8.59' y1='13.51' x2='15.42' y2='17.49' />
            <line x1='15.41' y1='6.51' x2='8.59' y2='10.49' />
          </svg>
          <span>{t('status.mesh')}</span>
          <ShortcutKbd>A</ShortcutKbd>
        </button>

        <button
          type='button'
          onClick={() => updateSetting('proportionalSizing', !settings.proportionalSizing)}
          title={
            settings.proportionalSizing ? t('status.proportionalSizingDisable') : t('status.proportionalSizingEnable')
          }
          aria-label={
            settings.proportionalSizing ? t('status.proportionalSizingDisable') : t('status.proportionalSizingEnable')
          }
          data-testid='proportional-sizing-button'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-1',
            settings.proportionalSizing
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.45)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='7' cy='12' r='3' />
            <circle cx='16' cy='12' r='5' />
          </svg>
          <span>{t('status.proportionalSizing')}</span>
        </button>

        <button
          type='button'
          onClick={() => emit('grove:minimaptoggle')}
          title={t('status.radarTitle')}
          aria-label={t('status.radarToggle')}
          data-testid='radar-minimap-button'
          className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 transition-all hover:border-emerald-400/40 hover:bg-emerald-500/15 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-1'>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <circle cx='12' cy='12' r='10' />
            <circle cx='12' cy='12' r='4' />
            <line x1='12' y1='2' x2='12' y2='12' />
            <line x1='12' y1='12' x2='19.07' y2='4.93' />
          </svg>
          <span>{t('status.radar')}</span>
          <ShortcutKbd>M</ShortcutKbd>
        </button>

        <button
          type='button'
          onClick={onOpenQuality || (() => emit('grove:openqualitymodal'))}
          title={t('status.qualityTitle')}
          aria-label={t('status.quality')}
          data-testid='quality-metrics-button'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-1',
            complexityReport && complexityReport.summary && complexityReport.summary.overThresholdCount > 0
              ? 'border-rose-400/40 bg-rose-500/15 text-rose-300 hover:border-rose-400/60 hover:bg-rose-500/25 shadow-[0_0_8px_rgba(244,63,94,0.25)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <path d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' />
          </svg>
          <span>{t('status.quality')}</span>
          {complexityReport?.summary && (
            <span
              className={cn(
                'ml-0.5 rounded px-1 py-0.2 text-[10px] font-mono',
                complexityReport.summary.overThresholdCount > 0
                  ? 'bg-rose-500/30 text-rose-300 font-bold'
                  : 'bg-white/10 text-white/60',
              )}>
              {complexityReport.summary.overThresholdCount}
            </span>
          )}
          <ShortcutKbd>Q</ShortcutKbd>
        </button>

        <button
          type='button'
          onClick={() => emit('grove:presentationtoggle', { active: !isPresentationActive })}
          title={isPresentationActive ? t('status.presentationStopTitle') : t('status.presentationStartTitle')}
          aria-label={isPresentationActive ? t('status.presentationStop') : t('status.presentation')}
          data-testid='presentation-mode-button'
          className={cn(
            'group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-all active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-1',
            isPresentationActive
              ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200 shadow-[0_0_10px_rgba(99,102,241,0.45)]'
              : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white',
          )}>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill={isPresentationActive ? '#818cf8' : 'none'}
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'>
            <polygon points='5 3 19 12 5 21 5 3' />
          </svg>
          <span>{isPresentationActive ? t('status.touring') : t('status.presentation')}</span>
          <ShortcutKbd>P</ShortcutKbd>
        </button>
      </div>

      <span className='mx-0.5 h-4 w-px flex-shrink-0 bg-white/[0.08]' />

      <button
        type='button'
        onClick={onTogglePhysics}
        title={isPhysicsFrozen ? t('status.physicsFrozenTitle') : t('status.physicsActiveTitle')}
        className='inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300 transition-all hover:border-emerald-400/30 hover:bg-emerald-500/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:outline-offset-1'>
        <span
          className={cn(
            'h-1.5 w-1.5 flex-shrink-0 rounded-full transition-all duration-300',
            !isPhysicsFrozen
              ? 'animate-pulse bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
              : 'bg-slate-500 opacity-60',
          )}
        />
        <span>{isPhysicsFrozen ? t('status.physicsSettled') : t('status.physicsActive')}</span>
      </button>
    </>
  );
}
