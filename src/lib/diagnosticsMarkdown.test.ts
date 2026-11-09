import { describe, expect, it } from 'vitest';
import type { AuditReport } from './auditTypes';
import type { ComplexityReport } from './complexityTypes';
import type { OutdatedReport } from './outdatedTypes';
import { formatDiagnosticsReportMarkdown } from './diagnosticsMarkdown';

const auditReport: AuditReport = {
  ok: true,
  timestamp: Date.UTC(2026, 0, 2),
  summary: { critical: 1, high: 0, moderate: 0, low: 0, info: 0, total: 1 },
  packages: {
    'sample|package': {
      packageName: 'sample|package',
      highestSeverity: 'critical',
      topLevelParents: ['project'],
      advisories: [
        {
          id: 'GHSA-test',
          title: 'Sample advisory',
          severity: 'critical',
          cves: ['CVE-2026-0001'],
          url: 'https://example.test/advisory',
          recommendation: 'Upgrade now',
          vulnerableVersions: '<1.0',
          patchedVersions: '>=1.0',
          overview: 'A sample vulnerability.',
          paths: ['project > sample'],
        },
      ],
    },
  },
  directDependencies: {
    'sample|package': {
      highestSeverity: 'critical',
      count: 1,
      vulnerablePackages: ['sample'],
    },
  },
  engine: { name: 'test-engine', version: '1.2.3', reason: 'available' },
  skippedEngines: [{ name: 'other-engine', reason: 'not installed' }],
};

const complexityReport: ComplexityReport = {
  ok: true,
  threshold: 15,
  summary: { filesCount: 1, functionsCount: 1, overThresholdCount: 1, avgCognitive: 18, p90Cognitive: 18 },
  files: {
    'src/sample.ts': {
      ok: true,
      filename: 'src/sample.ts',
      sloc: 20,
      functionsCount: 1,
      cognitiveSum: 18,
      cognitiveMax: 18,
      cyclomaticSum: 4,
      cyclomaticMax: 4,
      churn: 3,
      hotspot: 20,
      functions: [
        {
          name: 'calculate',
          cognitive: 18,
          cyclomatic: 4,
          maxNesting: 2,
          sloc: 20,
          paramsCount: 1,
          start: { line: 2, column: 0 },
          end: { line: 10, column: 1 },
        },
      ],
    },
  },
  durationMs: 42,
  timestamp: Date.UTC(2026, 0, 2),
};

const outdatedReport: OutdatedReport = {
  ok: true,
  timestamp: Date.UTC(2026, 0, 2),
  summary: { major: 1, minor: 0, patch: 0, deprecated: 1, stale: 0, total: 1 },
  packages: {
    sample: {
      packageName: 'sample',
      current: '1.0.0',
      wanted: '1.0.1',
      latest: '2.0.0',
      updateType: 'deprecated',
      isDeprecated: true,
      deprecationReason: 'Use replacement',
      isStale: false,
      dependent: 'project',
      location: 'node_modules/sample',
    },
  },
};

describe('formatDiagnosticsReportMarkdown', () => {
  it('includes complete audit, code quality, and outdated package data', () => {
    const markdown = formatDiagnosticsReportMarkdown({
      auditReport,
      complexityReport,
      outdatedReport,
      generatedAt: Date.UTC(2026, 0, 3),
    });

    expect(markdown).toContain('# Node Grove Diagnostics Report');
    expect(markdown).toContain('Generated: 2026-01-03T00:00:00.000Z');
    expect(markdown).toContain('CVE-2026-0001');
    expect(markdown).toContain('A sample vulnerability.');
    expect(markdown).toContain('GHSA-test');
    expect(markdown).toContain('sample\\|package');
    expect(markdown).toContain('### Direct dependency summary');
    expect(markdown).toContain('Skipped audit engines');
    expect(markdown).toContain('Cognitive max');
    expect(markdown).toContain('calculate');
    expect(markdown).toContain('Use replacement');
    expect(markdown).toContain('node_modules/sample');
  });

  it('marks unavailable reports instead of silently omitting categories', () => {
    const markdown = formatDiagnosticsReportMarkdown({
      auditReport: null,
      complexityReport: null,
      outdatedReport: null,
      generatedAt: Date.UTC(2026, 0, 3),
    });

    expect(markdown).toContain('## Security CVEs\n\n_No security CVE report available._');
    expect(markdown).toContain('## Code Quality\n\n_No code quality report available._');
    expect(markdown).toContain('## Outdated Packages\n\n_No outdated packages report available._');
  });
});
