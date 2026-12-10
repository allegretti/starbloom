import React, { useState } from 'react';
import { DEFAULT_SETTINGS, type StarBloomSettings, type PresetKey } from '@/context/SettingsContext';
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
  settings: StarBloomSettings;
  updateSetting: <K extends keyof StarBloomSettings>(key: K, value: StarBloomSettings[K]) => void;
  resetSingle: <K extends keyof StarBloomSettings>(key: K, isPhysics?: boolean) => void;
  matchesSearch: (...terms: string[]) => boolean;
  showSection: (tabKey: StudioTabKey, sectionTerms: string[]) => boolean;
  isSearching?: boolean;
}

const DOMAIN_BADGE_TONES: Record<StudioTabKey, string> = {
  general: 'bg-slate-500/25 text-slate-200 border-slate-400/30',
  appearance: 'bg-purple-500/25 text-purple-300 border-purple-400/35',
  cosmos: 'bg-cyan-500/25 text-cyan-300 border-cyan-400/35',
  camera: 'bg-sky-500/25 text-sky-300 border-sky-400/35',
  atoms: 'bg-violet-500/25 text-violet-300 border-violet-400/35',
  physics: 'bg-amber-500/25 text-amber-300 border-amber-400/35',
  project: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/35',
  diagnostics: 'bg-rose-500/25 text-rose-300 border-rose-400/35',
  diff: 'bg-teal-500/25 text-teal-300 border-teal-400/35',
  profiles: 'bg-fuchsia-500/25 text-fuchsia-300 border-fuchsia-400/35',
  advanced: 'bg-zinc-500/25 text-zinc-200 border-zinc-400/30',
};

function DomainVector({ domain, className }: { domain: StudioTabKey; className: string }) {
  switch (domain) {
    case 'general':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <circle cx='12' cy='12' r='3' />
          <path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.44 1H21a2 2 0 1 1 0 4h-.09c-.65 0-1.25.4-1.51 1z' />
        </svg>
      );
    case 'appearance':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <circle cx='12' cy='12' r='9' />
          <path d='M12 3a9 9 0 0 0 0 18z' fill='currentColor' stroke='none' />
        </svg>
      );
    case 'cosmos':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <path d='M12 2l2.1 6.4L20.5 10l-6.4 2.1L12 18.5l-2.1-6.4L3.5 10l6.4-1.6L12 2z' />
          <circle cx='19' cy='19' r='1.5' fill='currentColor' stroke='none' />
        </svg>
      );
    case 'camera':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <path d='M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z' />
          <circle cx='12' cy='12' r='3' />
        </svg>
      );
    case 'atoms':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <circle cx='12' cy='12' r='2' fill='currentColor' stroke='none' />
          <ellipse cx='12' cy='12' rx='9' ry='3.8' transform='rotate(30 12 12)' />
          <ellipse cx='12' cy='12' rx='9' ry='3.8' transform='rotate(-30 12 12)' />
        </svg>
      );
    case 'physics':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <polygon points='13 2 4 14 12 14 11 22 20 10 12 10 13 2' />
        </svg>
      );
    case 'project':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <path d='M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z' />
        </svg>
      );
    case 'diagnostics':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
          <path d='M9 12l2 2 4-4' />
        </svg>
      );
    case 'diff':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <circle cx='6' cy='6' r='3' />
          <circle cx='18' cy='18' r='3' />
          <path d='M13 6h4v4' />
          <path d='M17 6l-5 5' />
          <path d='M6 9v9h6' />
        </svg>
      );
    case 'profiles':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <rect x='3' y='4' width='18' height='6' rx='2' />
          <rect x='3' y='14' width='18' height='6' rx='2' />
          <circle cx='7.5' cy='7' r='1' fill='currentColor' stroke='none' />
          <circle cx='7.5' cy='17' r='1' fill='currentColor' stroke='none' />
        </svg>
      );
    case 'advanced':
      return (
        <svg
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className={className}
          aria-hidden='true'>
          <polyline points='4 17 10 11 4 5' />
          <line x1='12' y1='19' x2='20' y2='19' />
        </svg>
      );
  }
}

export function SettingsDomainIcon({ domain, size = 'sm' }: { domain: StudioTabKey; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden='true'
      className={cn(
        'inline-flex flex-shrink-0 items-center justify-center border',
        DOMAIN_BADGE_TONES[domain],
        size === 'md' ? 'h-9 w-9 rounded-xl' : 'h-[22px] w-[22px] rounded-[6px]',
      )}>
      <DomainVector domain={domain} className={size === 'md' ? 'h-[18px] w-[18px]' : 'h-[13px] w-[13px]'} />
    </span>
  );
}

export function SectionHero({
  domain,
  title,
  description,
  actions,
}: {
  domain: StudioTabKey;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.035] px-4 py-3.5'>
      <div className='flex min-w-[200px] flex-1 items-start gap-3'>
        <SettingsDomainIcon domain={domain} size='md' />
        <div className='min-w-0 flex-1'>
          <h2 className='m-0 text-[0.95rem] font-bold tracking-tight text-white'>{title}</h2>
          <p className='mb-0 mt-0.5 text-[0.75rem] leading-[1.4] text-white/55'>{description}</p>
        </div>
      </div>
      {actions && <div className='flex flex-wrap items-center gap-1.5'>{actions}</div>}
    </div>
  );
}

export function SettingsGroup({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {title && <span className='px-1 text-[11px] font-semibold tracking-[0.03em] text-white/55'>{title}</span>}
      <div className='divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.028]'>
        {children}
      </div>
    </div>
  );
}

export function CollapsibleGroup({
  title,
  summary,
  badge,
  defaultOpen = true,
  forceOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isOpen = Boolean(forceOpen) || open;

  return (
    <div className='overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.028]'>
      <button
        type='button'
        aria-expanded={isOpen}
        onClick={() => setOpen((prev) => !prev)}
        className='flex w-full cursor-pointer items-center justify-between gap-2 bg-transparent px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-[-2px]'>
        <div className='flex min-w-0 flex-1 items-center gap-2'>
          <span className='truncate text-[12px] font-semibold text-white/90'>{title}</span>
          {badge}
          {!isOpen && summary && <span className='truncate text-[11px] text-white/45'>{summary}</span>}
        </div>
        <svg
          width='14'
          height='14'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2.2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
          className={cn(
            'flex-shrink-0 text-white/45 transition-transform duration-150',
            isOpen && 'rotate-90 text-white/75',
          )}>
          <polyline points='9 18 15 12 9 6' />
        </svg>
      </button>
      {isOpen && <div className='divide-y divide-white/[0.06] border-t border-white/[0.06]'>{children}</div>}
    </div>
  );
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
        'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-[5px] text-[0.74rem] font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'ghost' &&
          'border-white/12 bg-white/[0.06] text-white/80 hover:border-white/25 hover:bg-white/12 hover:text-white',
        variant === 'danger' &&
          'border-red-500/25 bg-red-500/[0.12] text-red-300 hover:border-red-500/40 hover:bg-red-500/[0.22]',
        variant === 'primary' &&
          'border-starbloom-accent bg-starbloom-accent/25 text-white hover:bg-starbloom-accent/35 shadow-[0_0_12px_rgb(var(--starbloom-accent-rgb)/0.2)]',
        variant === 'accent' &&
          'border-starbloom-accent/45 bg-starbloom-accent/15 text-starbloom-accent hover:border-starbloom-accent hover:bg-starbloom-accent/25',
        className,
      )}>
      {children}
    </button>
  );
}

export function SubgroupHeader({ title }: { title: string }) {
  return (
    <div className='mt-2 flex items-center gap-2 pt-1 first:mt-0 first:pt-0'>
      <span className='text-[11px] font-bold uppercase tracking-[0.08em] text-starbloom-accent/90'>{title}</span>
      <div className='h-px flex-1 bg-white/[0.08]' />
    </div>
  );
}

export function isSettingModified<K extends keyof StarBloomSettings>(settings: StarBloomSettings, key: K): boolean {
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
