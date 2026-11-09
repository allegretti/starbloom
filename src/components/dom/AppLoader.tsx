import React, { useEffect, useState } from 'react';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

const PROGRESS_RADIUS = 19;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;

export function AppLoader() {
  const { t } = useTranslation();
  const { loading, isInitialComplete } = useDiagnostics();

  const [mounted, setMounted] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isInitialComplete || fadingOut) return;

    const timer = setTimeout(() => setFadingOut(true), 350);
    return () => clearTimeout(timer);
  }, [isInitialComplete, fadingOut]);

  useEffect(() => {
    if (!fadingOut) return;

    const timer = setTimeout(() => setVisible(false), 700);
    return () => clearTimeout(timer);
  }, [fadingOut]);

  const completedCount = Object.values(loading).filter((isLoading) => !isLoading).length;
  const progressPercent = isInitialComplete ? 100 : Math.round((completedCount / 4) * 100);
  const progressOffset = PROGRESS_CIRCUMFERENCE * (1 - progressPercent / 100);

  if (!mounted || !visible) return null;

  return (
    <div
      data-testid='app-initial-loader'
      className={cn(
        'fixed inset-0 z-[150] flex flex-col items-center justify-center bg-[#070a13] font-sans text-slate-100 select-none transition-opacity duration-700 ease-out',
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}>
      <div className='flex flex-col items-center gap-4'>
        <svg
          aria-label={t('loader.initializing')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          role='progressbar'
          className='h-10 w-10'
          viewBox='0 0 48 48'
          fill='none'>
          <circle cx='24' cy='24' r={PROGRESS_RADIUS} stroke='#3f4652' strokeWidth='2.5' />
          <circle
            cx='24'
            cy='24'
            r={PROGRESS_RADIUS}
            stroke='white'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeDasharray={PROGRESS_CIRCUMFERENCE}
            strokeDashoffset={progressOffset}
            transform='rotate(-90 24 24)'
            className='transition-[stroke-dashoffset] duration-300 ease-out'
          />
        </svg>
        <span className='font-mono text-xs tracking-[0.16em] text-slate-400'>{t('loader.initializing')}</span>
      </div>
    </div>
  );
}

export default AppLoader;
