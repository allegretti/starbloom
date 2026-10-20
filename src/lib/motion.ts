/**
 * Respect the user's reduced-motion preference.
 *
 * Safe on the server (returns false) so it can be used from components that are
 * rendered during hydration.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
