import React from 'react';
import { DEFAULT_SETTINGS, type GroveSettings, type PresetKey } from '@/context/SettingsContext';
import { cn } from '@/lib/cn';

export type PendingAction =
  { type: 'reset-defaults' | 'reset-ui' | 'reset-all' } | { type: 'profile'; preset: PresetKey } | null;

export type StudioTabKey =
  | 'general'
  | 'appearance'
  | 'cosmos'
  | 'camera'
  | 'atoms'
  | 'physics'
  | 'project'
  | 'diagnostics'
  | 'diff'
  | 'profiles'
  | 'advanced';

export interface SettingsTabBaseProps {
  settings: GroveSettings;
  updateSetting: <K extends keyof GroveSettings>(key: K, value: GroveSettings[K]) => void;
  resetSingle: <K extends keyof GroveSettings>(key: K, isPhysics?: boolean) => void;
  matchesSearch: (...terms: string[]) => boolean;
  showSection: (tabKey: StudioTabKey, sectionTerms: string[]) => boolean;
}

export function ActionButton({
  variant = 'ghost',
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger' | 'ghost' | 'accent' }) {
  return (
    <button
      type='button'
      {...props}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-[5px] text-[0.74rem] font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'ghost' &&
          'border-white/12 bg-white/[0.06] text-white/80 hover:border-white/25 hover:bg-white/12 hover:text-white',
        variant === 'danger' &&
          'border-red-500/25 bg-red-500/[0.12] text-red-300 hover:border-red-500/40 hover:bg-red-500/[0.22]',
        variant === 'primary' &&
          'border-grove-accent bg-grove-accent/25 text-white hover:bg-grove-accent/35 shadow-[0_0_12px_rgb(var(--grove-accent-rgb)/0.2)]',
        variant === 'accent' &&
          'border-grove-accent/45 bg-grove-accent/15 text-grove-accent hover:border-grove-accent hover:bg-grove-accent/25',
        className,
      )}>
      {children}
    </button>
  );
}

export function SubgroupHeader({ title }: { title: string }) {
  return (
    <div className='mt-2 flex items-center gap-2 pt-1 first:mt-0 first:pt-0'>
      <span className='text-[11px] font-bold uppercase tracking-[0.08em] text-grove-accent/90'>{title}</span>
      <div className='h-px flex-1 bg-white/[0.08]' />
    </div>
  );
}

export function isSettingModified<K extends keyof GroveSettings>(settings: GroveSettings, key: K): boolean {
  const a = settings[key];
  const b = DEFAULT_SETTINGS[key];
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) >= 0.0001;
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a.toLowerCase() !== b.toLowerCase();
  }
  return a !== b;
}
