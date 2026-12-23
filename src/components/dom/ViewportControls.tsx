import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { emit, useStarBloomEvent, type ViewportControlMode, type ViewportModeDetail } from '@/lib/starbloomEvents';

function RotateIcon() {
  return (
    <svg width='16' height='16' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M3 12a9 9 0 1 0 3-6.7L3 8'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path d='M3 3v5h5' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
}

function PanIcon() {
  return (
    <svg width='16' height='16' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function ZoomIcon() {
  return (
    <svg width='16' height='16' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <circle cx='10.5' cy='10.5' r='6.5' stroke='currentColor' strokeWidth='2' />
      <path d='M15.5 15.5L21 21' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
    </svg>
  );
}

/**
 * Compact vertical on-canvas toolbar for switching primary left-drag interaction
 * between Rotate (Orbit), Pan, and Zoom in the 3D viewport.
 */
export function ViewportControls() {
  const router = useRouter();
  const { settings } = useSettings();
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<ViewportControlMode>('rotate');
  const [isTimelineHistoryOpen, setIsTimelineHistoryOpen] = useState(false);

  useStarBloomEvent<{ open?: boolean }>('starbloom:timelinehistorystate', (detail) => {
    if (detail && typeof detail.open === 'boolean') {
      setIsTimelineHistoryOpen(detail.open);
    }
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const isTimeline = router?.pathname === '/timeline';
  const hiddenByHistory = isTimeline && isTimelineHistoryOpen;
  const is3D = settings.viewMode === '3d';
  const effectiveMode: ViewportControlMode = !is3D && mode === 'rotate' ? 'pan' : mode;

  useEffect(() => {
    if (hiddenByHistory) {
      delete document.documentElement.dataset['viewportMode'];
      return;
    }
    emit<ViewportModeDetail>('starbloom:viewportmode', { mode: effectiveMode });
    document.documentElement.dataset['viewportMode'] = effectiveMode;
    return () => {
      delete document.documentElement.dataset['viewportMode'];
    };
  }, [effectiveMode, hiddenByHistory]);

  if (!mounted || hiddenByHistory) return null;

  const handleSelect = (nextMode: ViewportControlMode) => {
    if (nextMode === 'rotate' && !is3D) return;
    setMode(nextMode);
    emit<ViewportModeDetail>('starbloom:viewportmode', { mode: nextMode });
  };

  const buttons: {
    id: ViewportControlMode;
    label: string;
    hint: React.ReactNode;
    disabled?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'rotate',
      label: t('viewport.rotate'),
      hint: t('viewport.rotateHint'),
      disabled: !is3D,
      icon: <RotateIcon />,
    },
    {
      id: 'pan',
      label: t('viewport.pan'),
      hint: (
        <>
          <kbd className='mr-1 inline-flex items-center justify-center rounded-[3px] border border-white/[0.15] bg-white/[0.08] px-1 py-px font-mono text-[9.5px] font-semibold text-slate-200'>
            Shift
          </kbd>
          {t('viewport.panHint')}
        </>
      ),
      icon: <PanIcon />,
    },
    { id: 'zoom', label: t('viewport.zoom'), hint: t('viewport.zoomHint'), icon: <ZoomIcon /> },
  ];

  return (
    <div
      role='toolbar'
      aria-orientation='vertical'
      aria-label={t('viewport.controlsLabel')}
      data-overlay='true'
      data-testid='viewport-controls'
      className={cn(
        'fixed left-3.5 z-[80] flex flex-col items-start gap-1.5 select-none',
        isTimeline ? 'bottom-[168px]' : 'bottom-[50px]',
      )}>
      {is3D && effectiveMode !== 'rotate' && (
        <button
          type='button'
          data-testid='viewport-mode-reset'
          onClick={() => handleSelect('rotate')}
          title={t('viewport.rotateHint')}
          className='inline-flex cursor-pointer items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 shadow-md backdrop-blur-md transition hover:bg-sky-500/30'>
          <span>{effectiveMode === 'pan' ? t('viewport.pan') : t('viewport.zoom')}</span>
          <span aria-hidden='true' className='opacity-75'>
            ×
          </span>
        </button>
      )}
      <div className='flex flex-col gap-1 rounded-xl border border-white/10 bg-[var(--starbloom-bg,rgba(13,14,18,0.82))] p-1 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md'>
        {buttons.map((btn) => {
          const isActive = effectiveMode === btn.id;
          const isNonDefaultActive = isActive && btn.id !== 'rotate' && is3D;
          const tooltipId = `viewport-tooltip-${btn.id}`;
          return (
            <div key={btn.id} className='group relative flex items-center'>
              <button
                type='button'
                data-testid={`viewport-mode-${btn.id}`}
                aria-label={btn.label}
                aria-describedby={tooltipId}
                aria-pressed={isActive}
                disabled={btn.disabled}
                onClick={() => handleSelect(btn.id)}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent',
                  btn.disabled
                    ? 'cursor-not-allowed text-slate-600 opacity-45'
                    : isNonDefaultActive
                      ? 'border border-sky-400/50 bg-sky-500/25 text-sky-100 shadow-inner'
                      : isActive
                        ? 'bg-white/15 text-white shadow-inner'
                        : 'text-slate-400 hover:bg-white/[0.08] hover:text-slate-100',
                )}>
                {btn.icon}
              </button>
              <div
                id={tooltipId}
                role='tooltip'
                className='pointer-events-none absolute left-full ml-2.5 flex flex-col gap-0.5 whitespace-nowrap rounded-lg border border-white/10 bg-[var(--starbloom-bg,rgba(13,14,18,0.94))] px-2.5 py-1.5 text-left opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100'>
                <span className='text-[11px] font-semibold text-white'>{btn.label}</span>
                <span className='flex items-center text-[10.5px] text-slate-400'>{btn.hint}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ViewportControls;
