import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { StarBloomLogo } from './StarBloomLogo';
import { ProjectIcon, TimelineIcon, VideoIcon, DiagnosticsIcon, SettingsIcon, DocsIcon, CoffeeIcon } from './NavIcons';
import { GitMenu, GitMenuProps } from './GitMenu';
import { LanguageSelector } from './LanguageSelector';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import type { MessageKey } from '@/i18n';
import pkg from '../../../package.json';

export interface NavLinkConfig {
  path: string;
  labelKey: MessageKey;
  Icon: (props: { size?: number; className?: string }) => JSX.Element;
  activeColor: string;
}

export const DOCS_URL = 'https://allegretti.github.io/starbloom/#/docs/introduction';
export const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/allegretti';

export const NAV_LINKS: NavLinkConfig[] = [
  { path: '/', labelKey: 'nav.project', Icon: ProjectIcon, activeColor: 'text-sky-400' },
  { path: '/timeline', labelKey: 'nav.timeline', Icon: TimelineIcon, activeColor: 'text-orange-400' },
  { path: '/video', labelKey: 'nav.video', Icon: VideoIcon, activeColor: 'text-pink-400' },
  { path: '/diagnostics', labelKey: 'nav.diagnostics', Icon: DiagnosticsIcon, activeColor: 'text-emerald-400' },
  { path: '/settings', labelKey: 'nav.settings', Icon: SettingsIcon, activeColor: 'text-purple-400' },
];

/**
 * Reusable horizontal navigation tabs component, rendered in the secondary HUD bar.
 */
export function GlobalNav() {
  const { t } = useTranslation();
  const [isGit, setIsGit] = useState<boolean | null>(null);

  useStarBloomEvent<{ isGit?: boolean }>('starbloom:gitstatus', (detail) => {
    if (detail && typeof detail.isGit === 'boolean') {
      setIsGit(detail.isGit);
    }
  });

  const router = useRouter();
  const currentPath = router?.pathname || '/';

  return (
    <nav
      aria-label={t('nav.aria')}
      className={cn(
        'pointer-events-auto',
        'flex',
        'items-center',
        'gap-1',
        'rounded-full',
        'border',
        'border-white/[0.08]',
        'bg-white/[0.04]',
        'p-1',
        'shadow-[inset_0_1px_3px_rgba(0,0,0,0.25)]',
        'max-[520px]:gap-0.5',
        'max-[520px]:p-0.5',
      )}>
      {NAV_LINKS.map(({ path, labelKey, Icon, activeColor }) => {
        const isActive = currentPath === path;
        const isGitDependent = (path === '/timeline' || path === '/video') && isGit === false;

        if (isGitDependent) {
          const disabledTitle = path === '/timeline' ? t('nav.timelineRequiresGit') : t('nav.videoRequiresGit');
          return (
            <span
              key={path}
              title={disabledTitle}
              aria-disabled='true'
              className={cn(
                'group',
                'inline-flex',
                'cursor-not-allowed',
                'items-center',
                'gap-1.5',
                'whitespace-nowrap',
                'rounded-full',
                'px-3',
                'py-1',
                'text-[13px]',
                'font-medium',
                'text-white/30',
                'opacity-40',
                'max-[640px]:gap-0',
                'max-[640px]:px-2',
                'max-[640px]:text-xs',
              )}>
              <Icon size={14} className='text-white/30' />
              <span className='max-[640px]:hidden'>{t(labelKey)}</span>
            </span>
          );
        }

        return (
          <Link key={path} href={path} passHref legacyBehavior>
            <a
              aria-current={isActive ? 'page' : undefined}
              title={path === '/settings' ? `${t(labelKey)} (⌘,)` : undefined}
              className={cn(
                'group inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium no-underline transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-2 max-[640px]:gap-0 max-[640px]:px-2 max-[640px]:text-xs',
                isActive
                  ? 'bg-white/10 text-white shadow-[0_1px_3px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.16)]'
                  : 'bg-transparent text-white/60 hover:bg-white/5 hover:text-white',
              )}>
              <Icon
                size={14}
                className={isActive ? activeColor : 'text-white/40 transition-colors group-hover:text-white/70'}
              />
              <span className='max-[640px]:hidden'>{t(labelKey)}</span>
            </a>
          </Link>
        );
      })}
      <span className='mx-0.5 h-3.5 w-px bg-white/10' aria-hidden='true' />
      <a
        href={DOCS_URL}
        target='_blank'
        rel='noopener noreferrer'
        className='group inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-transparent px-3 py-1 text-[13px] font-medium text-white/60 no-underline transition-all duration-200 hover:bg-white/5 hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-2 max-[640px]:gap-0 max-[640px]:px-2 max-[640px]:text-xs'>
        <DocsIcon size={14} className='text-white/40 transition-colors group-hover:text-emerald-300' />
        <span className='max-[640px]:hidden'>{t('nav.docs')}</span>
      </a>
      <a
        href={BUY_ME_A_COFFEE_URL}
        target='_blank'
        rel='noopener noreferrer'
        aria-label={t('nav.buyMeACoffee')}
        title={t('nav.buyMeACoffee')}
        className='group inline-flex cursor-pointer items-center justify-center rounded-full bg-transparent px-2 py-1 text-white/60 no-underline transition-all duration-200 hover:bg-white/5 hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-2'>
        <CoffeeIcon size={14} className='transition-colors group-hover:text-amber-300' />
      </a>
    </nav>
  );
}

export interface AppHeaderProps {
  gitProps?: GitMenuProps;
}

/**
 * Clean, modern top header: Version and Brand on the left, wide spotlight search in the center,
 * and Git repository controls combobox on the right.
 */
export function AppHeader({ gitProps }: AppHeaderProps = {}) {
  const { t } = useTranslation();
  const { surfaceMode } = useSettings();
  const lastNonSettingsPathRef = useRef<string>('/');
  const routerInstance = useRouter();

  const currentPathname = routerInstance?.pathname || '/';
  useEffect(() => {
    if (currentPathname && currentPathname !== '/settings') {
      lastNonSettingsPathRef.current = currentPathname;
    }
  }, [currentPathname]);

  // Global ⌘, / Ctrl+, shortcut to toggle Settings while keeping route & nav item
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        if (!routerInstance) return;
        if (routerInstance.pathname === '/settings') {
          void routerInstance.push(lastNonSettingsPathRef.current || '/');
        } else {
          void routerInstance.push('/settings');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [routerInstance]);

  return (
    <header
      role='banner'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'pointer-events-none',
        'fixed',
        'left-0',
        'right-0',
        'top-0',
        'z-[100]',
        'flex',
        'h-[50px]',
        'items-center',
        'justify-between',
        'gap-2',
        'min-[900px]:gap-4',
        'border-b',
        'border-white/[0.08]',
        'bg-[var(--starbloom-bg,rgba(10,14,23,0.82))]',
        'px-2.5',
        'min-[900px]:px-5',
        'shadow-[0_4px_24px_rgba(0,0,0,0.35)]',
        '[backdrop-filter:blur(var(--starbloom-glass-blur,14px))]',
        '[-webkit-backdrop-filter:blur(var(--starbloom-glass-blur,14px))]',
      )}>
      <div className={cn('pointer-events-auto', 'flex', 'flex-shrink-0', 'items-center', 'gap-2', 'min-[900px]:gap-3')}>
        <Link href='/' passHref legacyBehavior>
          <a
            aria-label={t('header.home')}
            className={cn(
              'inline-flex',
              'items-center',
              'gap-1',
              'rounded-md',
              'text-neutral-50',
              'no-underline',
              'focus-visible:outline',
              'focus-visible:outline-2',
              'focus-visible:outline-starbloom-accent',
              'focus-visible:outline-offset-4',
            )}>
            <StarBloomLogo size={32} />
            <span
              className={cn(
                'hidden',
                'bg-gradient-to-br',
                surfaceMode === 'light' ? 'from-slate-900 to-slate-700' : 'from-white to-slate-300',
                'bg-clip-text',
                'font-mono',
                'text-[14.7px]',
                'font-semibold',
                'tracking-tight',
                'text-transparent',
                'min-[421px]:inline-block',
              )}>
              <span className={surfaceMode === 'light' ? 'text-slate-500' : 'text-slate-400'}>Star</span>Bloom
            </span>
          </a>
        </Link>
        <span
          title={t('header.version')}
          className={cn(
            'hidden',
            'rounded-full',
            'border',
            'border-starbloom-accent/25',
            'bg-starbloom-accent/10',
            'px-2',
            'py-0.5',
            'font-mono',
            'text-[11px]',
            'font-medium',
            'tracking-wide',
            'text-starbloom-accent',
            'min-[681px]:inline-block',
          )}>
          {`v${pkg.version}`}
        </span>
      </div>

      <div
        data-testid='header-nav'
        className={cn(
          'pointer-events-auto',
          'flex',
          'min-w-0',
          'flex-1',
          'items-center',
          'justify-center',
          'overflow-x-auto',
          '[scrollbar-width:none]',
          '[&::-webkit-scrollbar]:hidden',
        )}>
        <GlobalNav />
      </div>

      <div
        className={cn(
          'pointer-events-auto',
          'flex',
          'flex-shrink-0',
          'items-center',
          'gap-1.5',
          'min-[900px]:gap-2.5',
        )}>
        <button
          type='button'
          onClick={() => emit('starbloom:openspotlight')}
          title={t('header.searchPlaceholder')}
          aria-label={t('header.searchPlaceholder')}
          data-testid='header-search-button'
          className={cn(
            'inline-flex',
            'items-center',
            'gap-2',
            'rounded-xl',
            'border',
            'border-white/10',
            'bg-white/5',
            'px-2.5',
            'py-1.5',
            'text-[13px]',
            'font-medium',
            'text-slate-300',
            'transition-all',
            'duration-200',
            'hover:border-starbloom-accent/35',
            'hover:bg-starbloom-accent/10',
            'hover:text-white',
            '[&:hover_kbd]:border-starbloom-accent/35',
            '[&:hover_kbd]:text-starbloom-accent',
            'max-[720px]:px-2',
          )}>
          <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
            className={cn('flex-shrink-0', 'text-starbloom-accent')}>
            <circle cx='11' cy='11' r='8' />
            <line x1='21' y1='21' x2='16.65' y2='16.65' />
          </svg>
          <kbd
            className={cn(
              'flex-shrink-0',
              'rounded-[5px]',
              'border',
              'border-white/15',
              'bg-white/[0.08]',
              'px-1.5',
              'py-0.5',
              'font-mono',
              'text-[11px]',
              'text-slate-400',
              'max-[720px]:hidden',
            )}>
            ⌘K
          </kbd>
        </button>
        <LanguageSelector />
        <GitMenu {...gitProps} />
      </div>
    </header>
  );
}

export default AppHeader;
