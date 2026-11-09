import React, { useEffect, useState, useMemo } from 'react';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { NodeGroveLogo } from './NodeGroveLogo';
import { cn } from '@/lib/cn';

export function AppLoader() {
  const { t } = useTranslation();
  const { loading, isInitialComplete, dismissInitialLoader } = useDiagnostics();

  const [mounted, setMounted] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [visible, setVisible] = useState(true);

  // Anti-hydration mismatch: do not render on SSR
  useEffect(() => {
    setMounted(true);
  }, []);

  const steps = useMemo(
    () => [
      { id: 'scan', label: t('loader.stepScan'), done: !loading.scan },
      { id: 'audit', label: t('loader.stepAudit'), done: !loading.audit },
      { id: 'outdated', label: t('loader.stepOutdated'), done: !loading.outdated },
      { id: 'complexity', label: t('loader.stepComplexity'), done: !loading.complexity },
    ],
    [t, loading],
  );

  const completedCount = steps.filter((s) => s.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);

  const handleSkip = () => {
    setFadingOut(true);
    dismissInitialLoader();
    setTimeout(() => {
      setVisible(false);
    }, 700);
  };

  useEffect(() => {
    if (isInitialComplete && !fadingOut) {
      // Small delay so the user perceives 100% completion
      const timer = setTimeout(() => {
        setFadingOut(true);
        // After fade transition finishes, hide from DOM
        const hideTimer = setTimeout(() => {
          setVisible(false);
        }, 700);
        return () => clearTimeout(hideTimer);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isInitialComplete, fadingOut]);

  if (!mounted || !visible) return null;

  return (
    <div
      data-testid='app-initial-loader'
      className={cn(
        'fixed inset-0 z-[150] flex flex-col items-center justify-center bg-[#070a13] font-sans text-slate-100 select-none transition-all duration-700 ease-out',
        fadingOut ? 'pointer-events-none opacity-0 scale-[1.02]' : 'opacity-100 scale-100',
      )}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.08) 0%, rgba(14, 165, 233, 0.02) 40%, transparent 70%)',
      }}>
      {/* Central Content Card */}
      <div className='relative flex w-[90%] max-w-[440px] flex-col items-center gap-6 rounded-2xl border border-white/[0.08] bg-[#0c1222]/90 p-8 shadow-[0_16px_48px_rgba(0,0,0,0.7)] backdrop-blur-xl'>
        {/* Animated Brand Emblem */}
        <div className='relative flex h-16 w-16 items-center justify-center'>
          {/* Orbital pulse ring */}
          <div className='absolute inset-0 rounded-full border border-sky-400/30 animate-ping opacity-25' />
          <div className='absolute -inset-2 rounded-full border border-sky-400/20 animate-spin [animation-duration:8s]' />
          <div className='absolute inset-0 rounded-full bg-sky-500/10 blur-md' />
          <div className='relative z-10 text-sky-400'>
            <NodeGroveLogo size={38} />
          </div>
        </div>

        {/* Title & Subtitle */}
        <div className='flex flex-col items-center gap-1.5 text-center'>
          <h1 className='m-0 bg-gradient-to-r from-sky-400 via-indigo-300 to-sky-300 bg-clip-text font-mono text-xl font-bold tracking-tight text-transparent'>
            {t('loader.title')}
          </h1>
          <p className='m-0 text-[0.82rem] text-slate-400 font-medium leading-relaxed max-w-[320px]'>
            {t('loader.subtitle')}
          </p>
        </div>

        {/* Progress Bar */}
        <div className='w-full flex flex-col gap-2'>
          <div className='flex items-center justify-between text-[0.74rem] font-mono text-slate-400'>
            <span>{isInitialComplete ? t('loader.ready') : `${completedCount} / ${steps.length}`}</span>
            <span className='font-semibold text-sky-400'>{progressPercent}%</span>
          </div>
          <div className='h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06] border border-white/[0.05]'>
            <div
              className='h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 transition-all duration-300 ease-out'
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Step Checklist */}
        <div className='w-full flex flex-col gap-2'>
          {steps.map((step) => (
            <div
              key={step.id}
              className={cn(
                'flex items-center justify-between rounded-lg border px-3 py-2 text-[0.78rem] transition-all duration-200',
                step.done
                  ? 'border-emerald-500/20 bg-emerald-500/[0.05] text-slate-200'
                  : 'border-white/[0.05] bg-white/[0.02] text-slate-400',
              )}>
              <span className='flex items-center gap-2'>
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    step.done ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-sky-400/60 animate-pulse',
                  )}
                />
                <span className={step.done ? 'text-slate-200 font-medium' : 'text-slate-400'}>{step.label}</span>
              </span>

              {step.done ? (
                <span className='flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-400'>
                  ✓
                </span>
              ) : (
                <span className='h-3 w-3 animate-spin rounded-full border-[1.5px] border-sky-400/40 border-t-sky-400' />
              )}
            </div>
          ))}
        </div>

        {/* Skip button */}
        <button
          type='button'
          onClick={handleSkip}
          className='text-[0.74rem] font-mono text-slate-400 underline-offset-4 hover:text-sky-400 hover:underline transition-colors cursor-pointer bg-transparent border-0 p-1'>
          {t('loader.skip')}
        </button>
      </div>
    </div>
  );
}

export default AppLoader;
