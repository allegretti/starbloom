/**
 * Tracks route history to allow modal-style panels (Settings, Diagnostics)
 * to close back to the user's previous active screen instead of a hardcoded Project ('/').
 */

const STORAGE_KEY = 'starbloom:nav-history';

function readHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function writeHistory(history: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage errors
  }
}

// In-memory fallback for SSR / environments without sessionStorage
let inMemoryHistory: string[] = ['/'];

export function recordNavigation(path: string): void {
  const clean = path.split('?')[0] || '/';
  const history = typeof window !== 'undefined' ? readHistory() : inMemoryHistory;

  // Don't record duplicate consecutive entries
  if (history[history.length - 1] === clean) {
    return;
  }

  const updated = [...history, clean];
  if (updated.length > 20) {
    updated.shift();
  }

  inMemoryHistory = updated;
  writeHistory(updated);
}

/**
 * Returns the most recent previous route before `currentPath`.
 * Also trims history backwards so sequential closes peel off overlays gracefully.
 */
export function getPreviousPath(currentPath?: string): string {
  const history = typeof window !== 'undefined' ? readHistory() : inMemoryHistory;
  const cleanCurrent = currentPath ? currentPath.split('?')[0] : undefined;

  for (let i = history.length - 1; i >= 0; i--) {
    const candidate = history[i];
    if (candidate && (!cleanCurrent || candidate !== cleanCurrent)) {
      const trimmed = history.slice(0, i + 1);
      inMemoryHistory = trimmed;
      writeHistory(trimmed);
      return candidate;
    }
  }

  return '/';
}

export function resetNavigationHistory(): void {
  inMemoryHistory = ['/'];
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
