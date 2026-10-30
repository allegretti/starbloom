import React, { useState, useRef, useEffect } from 'react';
import { LOCALES, LOCALE_LABELS, type Locale, isLocale } from '@/i18n';
import { useTranslation } from '@/i18n/I18nContext';
import { ChevronDownIcon } from './NavIcons';
import { cn } from '@/lib/cn';

export const LOCALE_FLAGS: Record<Locale, string> = {
  en: '🇺🇸',
  pt: '🇧🇷',
  es: '🇪🇸',
  de: '🇩🇪',
  it: '🇮🇹',
};

/**
 * Modern language picker for the persistent header.
 *
 * Shows only the active country flag with a localized tooltip in the header bar.
 * Clicking opens an elaborate dropdown menu with the "IDIOMA" title, flag icons,
 * native language labels, and an active indicator.
 */
export function LanguageSelector() {
  const { locale, setLocale, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent | PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentFlag = LOCALE_FLAGS[locale] ?? '🌐';
  const currentLabel = LOCALE_LABELS[locale] ?? locale;

  return (
    <div ref={containerRef} className='relative inline-flex items-center'>
      <button
        type='button'
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup='menu'
        aria-expanded={isOpen}
        aria-label={currentLabel}
        title={currentLabel}
        data-testid='language-selector'
        className={cn(
          'group inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-base leading-none transition-all duration-150',
          'hover:-translate-y-[0.5px] hover:border-white/20 hover:bg-white/[0.09] hover:shadow-[0_0_12px_rgba(255,255,255,0.08)]',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-grove-accent focus-visible:outline-offset-2',
          isOpen && 'border-white/25 bg-white/10 shadow-[0_0_14px_rgba(255,255,255,0.1)]',
        )}
      >
        <span role='img' aria-label={currentLabel} className='select-none text-[17px]'>
          {currentFlag}
        </span>
        <span
          className={cn(
            'inline-flex items-center text-white/40 transition-all duration-200 group-hover:text-white/85',
            isOpen ? 'rotate-180' : 'rotate-0',
          )}
        >
          <ChevronDownIcon size={11} />
        </span>
      </button>

      {isOpen && (
        <div
          role='menu'
          aria-label={t('header.language')}
          data-testid='language-dropdown'
          className='absolute right-0 top-[calc(100%+8px)] z-[130] flex w-48 animate-fade-in flex-col gap-1 rounded-xl border border-white/15 bg-[rgba(13,17,28,0.96)] p-2 shadow-[0_16px_40px_-4px_rgba(0,0,0,0.75),0_0_0_1px_rgba(255,255,255,0.06),0_0_24px_rgba(56,189,248,0.08)] backdrop-blur-[20px]'
        >
          <div className='border-b border-white/[0.08] px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-white/45'>
            {t('header.language')}
          </div>

          <div className='flex flex-col gap-0.5 pt-1'>
            {LOCALES.map((code) => {
              const isCurrent = locale === code;
              const flag = LOCALE_FLAGS[code] ?? '🌐';
              const name = LOCALE_LABELS[code];

              return (
                <button
                  key={code}
                  type='button'
                  role='menuitem'
                  data-testid={`language-option-${code}`}
                  onClick={() => {
                    if (isLocale(code)) {
                      setLocale(code);
                    }
                    setIsOpen(false);
                  }}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all duration-100',
                    isCurrent
                      ? 'border border-grove-accent/30 bg-grove-accent/15 text-white shadow-[0_0_10px_rgba(56,189,248,0.15)]'
                      : 'border border-transparent bg-transparent text-slate-300 hover:border-white/10 hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <div className='flex items-center gap-2.5'>
                    <span role='img' aria-hidden='true' className='select-none text-[16px]'>
                      {flag}
                    </span>
                    <span>{name}</span>
                  </div>

                  {isCurrent && (
                    <svg
                      width='14'
                      height='14'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2.5'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                      aria-hidden='true'
                      className='text-grove-accent'
                    >
                      <polyline points='20 6 9 17 4 12' />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default LanguageSelector;
