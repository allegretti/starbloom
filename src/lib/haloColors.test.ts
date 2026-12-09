import { describe, expect, it } from 'vitest';
import { HALO_COLORS, getNodeDiagnosticLevel } from './haloColors';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';

describe('haloColors & getNodeDiagnosticLevel', () => {
  it('exports distinct high-contrast colors for selected warnings and errors', () => {
    expect(HALO_COLORS.selectedWarning).toBe('#ffe600');
    expect(HALO_COLORS.selectedError).toBe('#ff1744');
  });

  it('detects critical or high audit severity as error', () => {
    const mockAudit: AuditReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { critical: 1, high: 0, moderate: 0, low: 0, info: 0, total: 1 },
      packages: {
        vulnerable: {
          packageName: 'vulnerable',
          highestSeverity: 'critical',
          advisories: [],
          topLevelParents: [],
        },
      },
      directDependencies: {},
    };

    expect(getNodeDiagnosticLevel('vulnerable', { auditReport: mockAudit })).toBe('error');
  });

  it('detects moderate or low audit severity as warning', () => {
    const mockAudit: AuditReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { critical: 0, high: 0, moderate: 1, low: 0, info: 0, total: 1 },
      packages: {
        moderatePkg: {
          packageName: 'moderatePkg',
          highestSeverity: 'moderate',
          advisories: [],
          topLevelParents: [],
        },
      },
      directDependencies: {},
    };

    expect(getNodeDiagnosticLevel('moderatePkg', { auditReport: mockAudit })).toBe('warning');
  });

  it('detects deprecated packages as error', () => {
    const mockOutdated: OutdatedReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { deprecated: 1, major: 0, minor: 0, patch: 0, total: 1 },
      packages: {
        oldDep: {
          packageName: 'oldDep',
          current: '1.0.0',
          latest: '2.0.0',
          wanted: '1.0.0',
          updateType: 'deprecated',
        },
      },
    };

    expect(getNodeDiagnosticLevel('oldDep', { outdatedReport: mockOutdated })).toBe('error');
  });

  it('detects major/minor/patch outdated packages as warning', () => {
    const mockOutdated: OutdatedReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { deprecated: 0, major: 1, minor: 0, patch: 0, total: 1 },
      packages: {
        majorPkg: {
          packageName: 'majorPkg',
          current: '1.0.0',
          latest: '2.0.0',
          wanted: '1.0.0',
          updateType: 'major',
        },
      },
    };

    expect(getNodeDiagnosticLevel('majorPkg', { outdatedReport: mockOutdated })).toBe('warning');
  });

  it('detects complexity over threshold as error', () => {
    const mockComplexity: ComplexityReport = {
      ok: true,
      durationMs: 10,
      timestamp: Date.now(),
      threshold: 15,
      summary: { filesCount: 1, functionsCount: 1, overThresholdCount: 1, avgCognitive: 20, p90Cognitive: 20 },
      files: {
        'src/heavy.ts': {
          ok: true,
          filename: 'src/heavy.ts',
          cognitiveMax: 22,
          cognitiveSum: 22,
          cyclomaticMax: 5,
          cyclomaticSum: 5,
          sloc: 100,
          functionsCount: 1,
          churn: 1,
          hotspot: 5,
          functions: [],
        },
      },
    };

    expect(getNodeDiagnosticLevel('src/heavy.ts', { complexityReport: mockComplexity })).toBe('error');
  });

  it('downgrades high complexity to warning when treatHighComplexityAsError is false', () => {
    const mockComplexity: ComplexityReport = {
      ok: true,
      durationMs: 10,
      timestamp: Date.now(),
      threshold: 15,
      summary: { filesCount: 1, functionsCount: 1, overThresholdCount: 1, avgCognitive: 20, p90Cognitive: 20 },
      files: {
        'src/heavy.ts': {
          ok: true,
          filename: 'src/heavy.ts',
          cognitiveMax: 22,
          cognitiveSum: 22,
          cyclomaticMax: 5,
          cyclomaticSum: 5,
          sloc: 100,
          functionsCount: 1,
          churn: 1,
          hotspot: 5,
          functions: [],
        },
      },
    };

    expect(
      getNodeDiagnosticLevel('src/heavy.ts', {
        complexityReport: mockComplexity,
        treatHighComplexityAsError: false,
      }),
    ).toBe('warning');
  });

  it('detects complexity medium as warning', () => {
    const mockComplexity: ComplexityReport = {
      ok: true,
      durationMs: 10,
      timestamp: Date.now(),
      threshold: 15,
      summary: { filesCount: 1, functionsCount: 1, overThresholdCount: 0, avgCognitive: 10, p90Cognitive: 10 },
      files: {
        'src/medium.ts': {
          ok: true,
          filename: 'src/medium.ts',
          cognitiveMax: 10,
          cognitiveSum: 10,
          cyclomaticMax: 3,
          cyclomaticSum: 3,
          sloc: 100,
          functionsCount: 1,
          churn: 1,
          hotspot: 2,
          functions: [],
        },
      },
    };

    expect(getNodeDiagnosticLevel('src/medium.ts', { complexityReport: mockComplexity })).toBe('warning');
  });

  it('returns none for high cognitive complexity and hotspot when threshold is Infinity (0% strictness)', () => {
    const disabledReport: ComplexityReport = {
      ok: true,
      durationMs: 10,
      timestamp: Date.now(),
      threshold: Infinity,
      summary: { filesCount: 1, functionsCount: 1, overThresholdCount: 0, avgCognitive: 40, p90Cognitive: 40 },
      files: {
        'src/heavy.ts': {
          ok: true,
          filename: 'src/heavy.ts',
          cognitiveMax: 80,
          cognitiveSum: 80,
          cyclomaticMax: 12,
          cyclomaticSum: 12,
          sloc: 200,
          functionsCount: 1,
          churn: 10,
          hotspot: 50,
          functions: [],
        },
      },
    };

    expect(getNodeDiagnosticLevel('src/heavy.ts', { complexityReport: disabledReport })).toBe('none');
  });

  it('detects removed in diff as error and modified as warning', () => {
    expect(getNodeDiagnosticLevel('removedNode', { removedIds: new Set(['removedNode']) })).toBe('error');
    expect(getNodeDiagnosticLevel('modNode', { modifiedIds: new Set(['modNode']) })).toBe('warning');
  });

  it('returns none for clean nodes', () => {
    expect(getNodeDiagnosticLevel('cleanNode', {})).toBe('none');
  });
});
