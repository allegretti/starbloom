import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  detectLocale,
  readStoredLocale,
  translate,
  type Locale,
  type MessageKey,
  type TranslationVars,
} from './index';

export interface I18nContextValue {
  /** Locale currently rendered. */
  locale: Locale;
  /** Switch locale and persist the choice for the next visit. */
  setLocale: (locale: Locale) => void;
  /** Restore the browser locale without saving an explicit choice. */
  resetLocale: () => void;
  /** Translate a key, interpolating `{placeholders}`. */
  t: (key: MessageKey, vars?: TranslationVars) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/** Translation used by components rendered without a provider (e.g. unit tests). */
const fallbackValue: I18nContextValue = {
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  resetLocale: () => {},
  t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
};

export interface I18nProviderProps {
  children: React.ReactNode;
  /** Initial locale; defaults to English so the prerendered HTML is stable. */
  initialLocale?: Locale;
}

/**
 * Client-side i18n provider.
 *
 * The static export has no server-side locale routing, so the locale lives in
 * React state. The first render is always English (matching the exported HTML);
 * an effect then reads `localStorage` / the browser language and switches,
 * which avoids a hydration mismatch.
 */
export function I18nProvider({ children, initialLocale = DEFAULT_LOCALE }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const hydratedRef = useRef(false);
  const skipNextPersistRef = useRef(false);

  // Restore the persisted choice, or fall back to the browser language.
  useEffect(() => {
    const stored = readStoredLocale();
    setLocaleState(stored ?? detectLocale());
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = locale;

    // Skip the first run: it would overwrite the stored value before the
    // restore effect above has applied it.
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }

    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Storage can be unavailable (private mode, blocked cookies); the UI
      // keeps working for the current session.
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const resetLocale = useCallback(() => {
    const browserLocale = detectLocale();
    if (browserLocale !== locale) skipNextPersistRef.current = true;
    try {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    } catch {
      // Storage can be unavailable; the current locale still resets for this session.
    }
    setLocaleState(browserLocale);
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      resetLocale,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, setLocale, resetLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Access the active locale and the `t()` helper.
 *
 * Never throws: components rendered outside the provider (tests, isolated
 * stories) get the English catalogue and a no-op `setLocale`.
 */
export function useTranslation(): I18nContextValue {
  return useContext(I18nContext) ?? fallbackValue;
}
