import type { Locale } from '@/i18n';

/**
 * Format an ISO date for the timeline and time-machine UIs.
 *
 * Returns an empty string for a missing value and falls back to the raw input
 * when the date cannot be formatted.
 */
export function formatDate(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
