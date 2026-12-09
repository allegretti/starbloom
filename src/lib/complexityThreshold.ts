import type { ComplexityReport } from './complexityTypes';

export const BASE_COMPLEXITY_THRESHOLD = 15;
export const MAX_FINITE_COMPLEXITY_THRESHOLD = 250;
export const BASE_HOTSPOT_HIGH = 25;
export const BASE_HOTSPOT_MEDIUM = 10;

/** Clamps a user strictness percentage into `[0, 100]`, defaulting to `100`. */
export function clampComplexityStrictness(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 100;
  return Math.round(Math.max(0, Math.min(100, value)));
}

/**
 * Maps strictness `[0, 100]` to a cognitive complexity threshold on an exponential curve:
 * - `100%` -> `15` (default strict threshold)
 * - `75%`  -> `30`
 * - `50%`  -> `61`
 * - `25%`  -> `124`
 * - `0%`   -> `Infinity` (any complexity allowed)
 */
export function strictnessToThreshold(strictness: number): number {
  const s = clampComplexityStrictness(strictness);
  if (s <= 0) return Infinity;
  if (s >= 100) return BASE_COMPLEXITY_THRESHOLD;
  return Math.round(
    BASE_COMPLEXITY_THRESHOLD * Math.pow(MAX_FINITE_COMPLEXITY_THRESHOLD / BASE_COMPLEXITY_THRESHOLD, (100 - s) / 100),
  );
}

/** Returns true when complexity checking is turned off (`threshold === Infinity`). */
export function isComplexityDisabled(threshold: number): boolean {
  return !Number.isFinite(threshold);
}

/** Extracts the effective cognitive complexity threshold from a report (preserving `Infinity`). */
export function getEffectiveComplexityThreshold(report?: ComplexityReport | null): number {
  if (!report) return BASE_COMPLEXITY_THRESHOLD;
  if (report.threshold === Infinity) return Infinity;
  if (typeof report.threshold === 'number' && Number.isFinite(report.threshold) && report.threshold > 0) {
    return report.threshold;
  }
  return BASE_COMPLEXITY_THRESHOLD;
}

/** Computes the moderate/approaching cognitive complexity threshold (`round(threshold / 2)` or `Infinity`). */
export function getWarningComplexityThreshold(threshold: number): number {
  if (!Number.isFinite(threshold)) return Infinity;
  return Math.round(threshold / 2);
}

/** Scales hotspot thresholds proportionally with the active strictness threshold (`Infinity` when off). */
export function getHotspotThresholds(threshold: number): { high: number; medium: number } {
  if (!Number.isFinite(threshold)) {
    return { high: Infinity, medium: Infinity };
  }
  const ratio = Math.max(1, threshold / BASE_COMPLEXITY_THRESHOLD);
  return {
    high: Math.round(BASE_HOTSPOT_HIGH * ratio),
    medium: Math.round(BASE_HOTSPOT_MEDIUM * ratio),
  };
}

/**
 * Recomputes `threshold` and `overThresholdCount` client-side in O(F) without re-scanning disk.
 */
export function applyComplexityStrictness(
  report: ComplexityReport | null,
  strictness: number,
): ComplexityReport | null {
  if (!report || !report.ok) return report;

  const threshold = strictnessToThreshold(strictness);
  let overThresholdCount = 0;

  if (Number.isFinite(threshold)) {
    const files = Object.values(report.files ?? {});
    for (let i = 0; i < files.length; i++) {
      const functions = files[i]?.functions ?? [];
      for (let j = 0; j < functions.length; j++) {
        if ((functions[j]?.cognitive ?? 0) >= threshold) {
          overThresholdCount++;
        }
      }
    }
  }

  return {
    ...report,
    threshold,
    summary: {
      ...report.summary,
      overThresholdCount,
    },
  };
}
