import type { TechConfig } from '@/config/techIcons';

export interface StarBloomDiff {
  baseRef: string;
  /** Node ids that exist only in the current ref. */
  added: Set<string>;
  /** Node ids that exist only in the base ref (rendered as ghosts). */
  removed: Set<string>;
  /** Node ids that exist in both refs but have changed content (hash) or version. */
  modified: Set<string>;
}

const hasOwn = (map: Record<string, TechConfig>, id: string) => Object.prototype.hasOwnProperty.call(map, id);

/**
 * Visual diff between two scans.
 *
 * Compares presence (added/removed) as well as content and version modifications.
 */
export function diffScans(
  base: Record<string, TechConfig>,
  current: Record<string, TechConfig>,
  baseRef: string,
): StarBloomDiff {
  const added = new Set<string>();
  const removed = new Set<string>();
  const modified = new Set<string>();

  for (const id of Object.keys(current)) {
    if (!hasOwn(base, id)) {
      added.add(id);
    } else {
      const curItem = current[id];
      const baseItem = base[id];
      if (
        (curItem?.hash && baseItem?.hash && curItem.hash !== baseItem.hash) ||
        (curItem?.version && baseItem?.version && curItem.version !== baseItem.version)
      ) {
        modified.add(id);
      }
    }
  }
  for (const id of Object.keys(base)) {
    if (!hasOwn(current, id)) removed.add(id);
  }

  return { baseRef, added, removed, modified };
}

/** Returns the current scan with removed base nodes still visible as diff ghosts. */
export function getDiffLayoutData(
  base: Record<string, TechConfig>,
  current: Record<string, TechConfig>,
  baseRef: string,
): Record<string, TechConfig> {
  const { removed } = diffScans(base, current, baseRef);
  const layoutData = { ...current };
  removed.forEach((id) => {
    const config = base[id];
    if (config) layoutData[id] = config;
  });
  return layoutData;
}
