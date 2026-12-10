import { ShortcutKbd } from './ShortcutKbd';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';

interface ProjectToolsProps {
  isPresentationActive: boolean;
}

/** Architecture mesh, proportional weight, 2D navigator and presentation. */
export function ProjectTools({ isPresentationActive }: ProjectToolsProps) {
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();

  return (
    <div
      aria-label={t('status.projectTools')}
      className='inline-flex items-center gap-[3px] rounded-lg border border-white/[0.07] bg-white/[0.025] p-[2px_3px]'>
      <button
        type='button'
        onClick={() => {
          const next = !settings.showArchitectureMesh;
          updateSetting('showArchitectureMesh', next);
          emit('starbloom:togglemesh', { enabled: next });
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
        <span className='hidden sm:inline'>{t('status.mesh')}</span>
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
        <span className='hidden md:inline'>{t('status.proportionalSizing')}</span>
      </button>

      {settings.viewMode === '2d' && (
        <button
          type='button'
          onClick={() => emit('starbloom:navigatortoggle')}
          title={t('status.navigatorTitle')}
          aria-label={t('status.navigatorToggle')}
          data-testid='navigator-button'
          className='group inline-flex h-[26px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.04] px-2 text-[11px] font-semibold text-slate-300 transition-all hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-white active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1'>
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
            <rect x='3' y='3' width='18' height='18' rx='2' />
            <rect x='7' y='7' width='7' height='5' rx='1' />
          </svg>
          <span>{t('status.navigator')}</span>
          <ShortcutKbd>M</ShortcutKbd>
        </button>
      )}

      {settings.viewMode !== '2d' && (
        <button
          type='button'
          onClick={() => emit('starbloom:presentationtoggle', { active: !isPresentationActive })}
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
          <span className='hidden sm:inline'>
            {isPresentationActive ? t('status.touring') : t('status.presentation')}
          </span>
          <ShortcutKbd>P</ShortcutKbd>
        </button>
      )}
    </div>
  );
}
