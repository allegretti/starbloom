import { en, type MessageKey, type Messages } from './locales/en';
import { pt } from './locales/pt';
import { de } from './locales/de';
import { it } from './locales/it';
import { es } from './locales/es';

export type { MessageKey, Messages };

/** Every locale the UI ships with. */
export const LOCALES = ['en', 'pt', 'de', 'it', 'es'] as const;

export type Locale = (typeof LOCALES)[number];

/** Native labels shown in the language selector (never translated). */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  pt: 'Português',
  de: 'Deutsch',
  it: 'Italiano',
  es: 'Español',
};

export const DEFAULT_LOCALE: Locale = 'en';

export const MESSAGES: Record<Locale, Messages> = { en, pt, de, it, es };

/** localStorage key that remembers the user's explicit choice. */
export const LOCALE_STORAGE_KEY = 'starbloom:locale';

export type TranslationVars = Record<string, string | number>;

/** Type guard for values coming from storage / the browser. */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Resolve `key` in `locale`, falling back to English and finally to the key
 * itself so a missing message can never crash the UI.
 *
 * When `vars.count` is a number, `key_one` / `key_other` is preferred so
 * pluralisation stays declarative.
 */
export function translate(locale: Locale, key: MessageKey, vars?: TranslationVars): string {
  const messages = MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];

  let template: string | undefined;
  const count = vars?.['count'];
  if (typeof count === 'number') {
    const pluralKey = `${key}_${count === 1 ? 'one' : 'other'}` as MessageKey;
    template = messages[pluralKey];
  }
  if (template === undefined) template = messages[key];
  if (template === undefined) template = MESSAGES[DEFAULT_LOCALE][key];
  if (template === undefined) return key;

  if (!vars) return template;

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

/**
 * Pick the best locale from the browser preferences.
 *
 * `pt-BR` → `pt`, `de-AT` → `de`, and anything unsupported falls back to
 * English. Only runs in the browser; the server always renders English so the
 * static export stays deterministic.
 */
export function detectLocale(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;

  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
  if (navigator.language) candidates.push(navigator.language);

  for (const candidate of candidates) {
    const base = candidate.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }

  return DEFAULT_LOCALE;
}

/** Read the persisted locale, if any. */
export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}
