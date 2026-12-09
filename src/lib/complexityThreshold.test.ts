import { describe, expect, it } from 'vitest';
import type { ComplexityReport } from './complexityTypes';
import {
  applyComplexityStrictness,
  BASE_COMPLEXITY_THRESHOLD,
  clampComplexityStrictness,
  getEffectiveComplexityThreshold,
  getHotspotThresholds,
  getWarningComplexityThreshold,
  isComplexityDisabled,
  strictnessToThreshold,
} from './complexityThreshold';

describe('complexityThreshold', () => {
  it('clamps non-finite and out-of-range strictness values safely', () => {
    expect(clampComplexityStrictness(undefined)).toBe(100);
    expect(clampComplexityStrictness(NaN)).toBe(100);
    expect(clampComplexityStrictness(-20)).toBe(0);
    expect(clampComplexityStrictness(140)).toBe(100);
    expect(clampComplexityStrictness(74.6)).toBe(75);
  });

  it('maps strictness [0..100] along a smooth exponential curve', () => {
    expect(strictnessToThreshold(100)).toBe(BASE_COMPLEXITY_THRESHOLD);
    expect(strictnessToThreshold(75)).toBe(30);
    expect(strictnessToThreshold(50)).toBe(61);
    expect(strictnessToThreshold(25)).toBe(124);
    expect(strictnessToThreshold(0)).toBe(Infinity);
  });

  it('scales hotspot and warning thresholds proportionally and disables at 0%', () => {
    expect(getWarningComplexityThreshold(15)).toBe(8);
    expect(getWarningComplexityThreshold(Infinity)).toBe(Infinity);

    expect(getHotspotThresholds(15)).toEqual({ high: 25, medium: 10 });
    expect(getHotspotThresholds(30)).toEqual({ high: 50, medium: 20 });
    expect(getHotspotThresholds(Infinity)).toEqual({ high: Infinity, medium: Infinity });
    expect(isComplexityDisabled(Infinity)).toBe(true);
    expect(isComplexityDisabled(15)).toBe(false);
  });

  it('recomputes overThresholdCount and preserves Infinity threshold in reports', () => {
    const baseReport: ComplexityReport = {
      ok: true,
      threshold: 15,
      summary: {
        filesCount: 2,
        functionsCount: 3,
        overThresholdCount: 2,
        avgCognitive: 30,
        p90Cognitive: 50,
      },
      files: {
        'src/a.ts': {
          ok: true,
          filename: 'src/a.ts',
          sloc: 50,
          functionsCount: 2,
          cognitiveSum: 65,
          cognitiveMax: 50,
          cyclomaticSum: 10,
          cyclomaticMax: 7,
          churn: 2,
          hotspot: 20,
          functions: [
            {
              name: 'fn1',
              cognitive: 15,
              cyclomatic: 4,
              maxNesting: 2,
              sloc: 20,
              paramsCount: 1,
              start: { line: 1, column: 0 },
              end: { line: 20, column: 1 },
            },
            {
              name: 'fn2',
              cognitive: 50,
              cyclomatic: 6,
              maxNesting: 3,
              sloc: 30,
              paramsCount: 2,
              start: { line: 22, column: 0 },
              end: { line: 50, column: 1 },
            },
          ],
        },
        'src/b.ts': {
          ok: true,
          filename: 'src/b.ts',
          sloc: 10,
          functionsCount: 1,
          cognitiveSum: 4,
          cognitiveMax: 4,
          cyclomaticSum: 2,
          cyclomaticMax: 2,
          churn: 1,
          hotspot: 4,
          functions: [
            {
              name: 'simple',
              cognitive: 4,
              cyclomatic: 2,
              maxNesting: 1,
              sloc: 10,
              paramsCount: 0,
              start: { line: 1, column: 0 },
              end: { line: 10, column: 1 },
            },
          ],
        },
      },
      durationMs: 12,
      timestamp: 1000,
    };

    const strict = applyComplexityStrictness(baseReport, 100);
    expect(strict?.threshold).toBe(15);
    expect(strict?.summary.overThresholdCount).toBe(2);

    const balanced = applyComplexityStrictness(baseReport, 75);
    expect(balanced?.threshold).toBe(30);
    expect(balanced?.summary.overThresholdCount).toBe(1);

    const off = applyComplexityStrictness(baseReport, 0);
    expect(off?.threshold).toBe(Infinity);
    expect(getEffectiveComplexityThreshold(off)).toBe(Infinity);
    expect(off?.summary.overThresholdCount).toBe(0);
  });
});
