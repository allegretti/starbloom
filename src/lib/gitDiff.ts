import type { TechConfig } from '@/config/techIcons';

export interface GroveDiff {
  baseRef: string;
  /** Node ids that exist only in the current ref. */
  added: Set<string>;
  /** Node ids that exist only in the base ref (rendered as ghosts). */
  removed: Set<string>;
}

const hasOwn = (map: Record<string, TechConfig>, id: string) => Object.prototype.hasOwnProperty.call(map, id);

/**
 * Presence diff between two scans.
 *
 * Only presence is compared for now: the scan does not carry dependency
 * versions yet, so a "changed" state (same id, different version) is tracked in
 * ROADMAP and intentionally out of scope.
 */
export function diffScans(
  base: Record<string, TechConfig>,
  current: Record<string, TechConfig>,
  baseRef: string,
): GroveDiff {
  const added = new Set<string>();
  const removed = new Set<string>();

  for (const id of Object.keys(current)) {
    if (!hasOwn(base, id)) added.add(id);
  }
  for (const id of Object.keys(base)) {
    if (!hasOwn(current, id)) removed.add(id);
  }

  return { baseRef, added, removed };
}
