import React from 'react';
import { LOCALES, LOCALE_LABELS, isLocale } from '@/i18n';
import { useTranslation } from '@/i18n/I18nContext';
import { ControlGroup, ControlLabel, ControlSelect } from './Controls';

/**
 * Language picker for the persistent header.
 *
 * Options are always shown in their native language (`English`, `Português`,
 * `Deutsch`…) so the user can find their locale even when the current UI is in
 * a language they do not read. The choice is persisted by `I18nProvider`.
 */
export function LanguageSelector() {
  const { locale, setLocale, t } = useTranslation();

  return (
    <ControlGroup className='w-auto flex-shrink-0 gap-1.5 max-[900px]:px-1.5'>
      <ControlLabel htmlFor='grove-locale'>
        <svg
          width='13'
          height='13'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
          className='flex-shrink-0 text-sky-400'
        >
          <circle cx='12' cy='12' r='9' />
          <path d='M3 12h18' />
          <path d='M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z' />
        </svg>
        <span className='max-[900px]:hidden'>{t('header.language')}</span>
      </ControlLabel>
      <ControlSelect
        id='grove-locale'
        data-testid='language-selector'
        aria-label={t('header.languageAria')}
        title={t('header.languageAria')}
        value={locale}
        onChange={(event) => {
          const next = event.target.value;
          if (isLocale(next)) setLocale(next);
        }}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </ControlSelect>
    </ControlGroup>
  );
}

export default LanguageSelector;
