import type { TechConfig } from '@/config/techIcons';

export type Scan = Record<string, TechConfig>;

/**
 * Applies a `/api/git/scan-diff` delta on top of the scan already held by the
 * client.
 *
 * The copy-on-write spread deliberately keeps the identity of every untouched
 * node config: `NodeAtom` and `PhysicsNode` are memoised, so reusing the same
 * object is what stops the whole starbloom from re-rendering on each timeline step.
 */
export function mergeScanDelta(base: Scan, nodes: Record<string, TechConfig> = {}, removed: string[] = []): Scan {
  const next: Scan = { ...base };
  for (const [id, config] of Object.entries(nodes)) {
    if (config) next[id] = config;
    else delete next[id];
  }
  for (const id of removed) delete next[id];
  return next;
}
