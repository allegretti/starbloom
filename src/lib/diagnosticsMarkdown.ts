import type { AuditReport } from './auditTypes';
import type { ComplexityReport } from './complexityTypes';
import type { OutdatedReport } from './outdatedTypes';

export interface DiagnosticsMarkdownInput {
  auditReport: AuditReport | null;
  complexityReport: ComplexityReport | null;
  outdatedReport: OutdatedReport | null;
  generatedAt?: number;
}

function markdownCell(value: string | number | boolean | null | undefined): string {
  return String(value ?? '—')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br>');
}

function markdownText(value: string | null | undefined): string {
  return (value || '—').replace(/\r?\n/g, '\n\n');
}

function formatAuditReport(report: AuditReport | null): string[] {
  if (!report) return ['_No security CVE report available._'];

  const lines = [
    `- Status: ${report.ok ? 'complete' : 'failed'}`,
    `- Timestamp: ${new Date(report.timestamp).toISOString()}`,
  ];
  if (report.error) lines.push(`- Error: ${markdownText(report.error)}`);

  lines.push(
    '',
    '| Severity | Count |',
    '| --- | ---: |',
    `| Critical | ${report.summary.critical} |`,
    `| High | ${report.summary.high} |`,
    `| Moderate | ${report.summary.moderate} |`,
    `| Low | ${report.summary.low} |`,
    `| Info | ${report.summary.info} |`,
    `| Total | ${report.summary.total} |`,
    '',
    '### Vulnerable packages',
    '',
  );

  const packages = Object.values(report.packages).sort((a, b) => a.packageName.localeCompare(b.packageName));
  if (packages.length === 0) {
    lines.push('_No vulnerable packages._');
  } else {
    for (const pkg of packages) {
      lines.push(
        `#### ${markdownText(pkg.packageName)}`,
        '',
        `- Highest severity: ${pkg.highestSeverity}`,
        `- Top-level parents: ${pkg.topLevelParents.map(markdownCell).join(', ') || '—'}`,
        '',
      );
      for (const advisory of pkg.advisories) {
        lines.push(
          `##### ${markdownText(advisory.title)}`,
          '',
          `- Advisory ID: ${markdownCell(advisory.id)}`,
          `- Severity: ${advisory.severity}`,
          `- CVEs: ${advisory.cves.map(markdownCell).join(', ') || '—'}`,
          `- URL: ${advisory.url || '—'}`,
          `- Vulnerable versions: ${markdownCell(advisory.vulnerableVersions)}`,
          `- Patched versions: ${markdownCell(advisory.patchedVersions)}`,
          `- Recommendation: ${markdownText(advisory.recommendation)}`,
          `- Overview: ${markdownText(advisory.overview)}`,
          `- Dependency paths: ${advisory.paths.map(markdownCell).join(', ') || '—'}`,
          '',
        );
      }
    }
  }

  lines.push('### Direct dependency summary', '');
  const directDependencies = Object.entries(report.directDependencies).sort(([a], [b]) => a.localeCompare(b));
  if (directDependencies.length === 0) {
    lines.push('_No direct dependency advisories._');
  } else {
    lines.push('| Package | Highest severity | Advisory count | Vulnerable packages |', '| --- | --- | ---: | --- |');
    for (const [name, dependency] of directDependencies) {
      lines.push(
        `| ${markdownCell(name)} | ${dependency.highestSeverity} | ${dependency.count} | ${dependency.vulnerablePackages.map(markdownCell).join(', ')} |`,
      );
    }
  }

  if (report.engine) {
    lines.push(
      '',
      '### Audit engine',
      '',
      `- Name: ${markdownCell(report.engine.name)}`,
      `- Version: ${markdownCell(report.engine.version)}`,
      `- Reason: ${markdownText(report.engine.reason)}`,
    );
  }
  if (report.skippedEngines?.length) {
    lines.push('', '### Skipped audit engines', '');
    for (const engine of report.skippedEngines) {
      lines.push(`- ${markdownCell(engine.name)}: ${markdownText(engine.reason)}`);
    }
  }

  return lines;
}

function formatComplexityReport(report: ComplexityReport | null): string[] {
  if (!report) return ['_No code quality report available._'];

  const lines = [
    `- Status: ${report.ok ? 'complete' : 'failed'}`,
    `- Timestamp: ${new Date(report.timestamp).toISOString()}`,
    `- Threshold: ${Number.isFinite(report.threshold) ? report.threshold : 'Disabled (0% strictness)'}`,
    `- Analysis duration: ${report.durationMs} ms`,
  ];
  if (report.error) lines.push(`- Error: ${markdownText(report.error)}`);
  lines.push(
    '',
    '| Files | Functions | Over threshold | Average cognitive complexity | P90 cognitive complexity |',
    '| ---: | ---: | ---: | ---: | ---: |',
    `| ${report.summary.filesCount} | ${report.summary.functionsCount} | ${report.summary.overThresholdCount} | ${report.summary.avgCognitive} | ${report.summary.p90Cognitive} |`,
    '',
    '### Files',
    '',
  );

  const files = Object.values(report.files).sort((a, b) => a.filename.localeCompare(b.filename));
  if (files.length === 0) {
    lines.push('_No files analyzed._');
  } else {
    lines.push(
      '| File | Status | SLOC | Functions | Cognitive sum | Cognitive max | Cyclomatic sum | Cyclomatic max | Churn | Hotspot |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    );
    for (const file of files) {
      lines.push(
        `| ${markdownCell(file.filename)} | ${file.ok ? 'complete' : 'failed'} | ${file.sloc} | ${file.functionsCount} | ${file.cognitiveSum} | ${file.cognitiveMax} | ${file.cyclomaticSum} | ${file.cyclomaticMax} | ${file.churn} | ${file.hotspot} |`,
      );
    }

    for (const file of files) {
      lines.push('', `#### ${markdownText(file.filename)} — functions`, '');
      if (file.functions.length === 0) {
        lines.push('_No function declarations._');
        continue;
      }
      lines.push(
        '| Function | Cognitive | Cyclomatic | Max nesting | SLOC | Parameters | Start | End |',
        '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |',
      );
      for (const fn of file.functions) {
        lines.push(
          `| ${markdownCell(fn.name)} | ${fn.cognitive} | ${fn.cyclomatic} | ${fn.maxNesting} | ${fn.sloc} | ${fn.paramsCount} | ${fn.start.line}:${fn.start.column} | ${fn.end.line}:${fn.end.column} |`,
        );
      }
    }
  }

  return lines;
}

function formatOutdatedReport(report: OutdatedReport | null): string[] {
  if (!report) return ['_No outdated packages report available._'];

  const lines = [
    `- Status: ${report.ok ? 'complete' : 'failed'}`,
    `- Timestamp: ${new Date(report.timestamp).toISOString()}`,
  ];
  if (report.error) lines.push(`- Error: ${markdownText(report.error)}`);
  lines.push(
    '',
    '| Major | Minor | Patch | Deprecated | Stale | Total |',
    '| ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${report.summary.major} | ${report.summary.minor} | ${report.summary.patch} | ${report.summary.deprecated} | ${report.summary.stale ?? 0} | ${report.summary.total} |`,
    '',
    '### Packages',
    '',
  );

  const packages = Object.values(report.packages).sort((a, b) => a.packageName.localeCompare(b.packageName));
  if (packages.length === 0) {
    lines.push('_No outdated packages._');
  } else {
    lines.push(
      '| Package | Update type | Current | Wanted | Latest | Deprecated | Deprecation reason | Stale | Dependent | Location |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const pkg of packages) {
      lines.push(
        `| ${markdownCell(pkg.packageName)} | ${pkg.updateType} | ${markdownCell(pkg.current)} | ${markdownCell(pkg.wanted)} | ${markdownCell(pkg.latest)} | ${pkg.isDeprecated ?? false} | ${markdownCell(pkg.deprecationReason)} | ${pkg.isStale ?? false} | ${markdownCell(pkg.dependent)} | ${markdownCell(pkg.location)} |`,
      );
    }
  }

  return lines;
}

export function formatDiagnosticsReportMarkdown({
  auditReport,
  complexityReport,
  outdatedReport,
  generatedAt = Date.now(),
}: DiagnosticsMarkdownInput): string {
  return [
    '# Node Grove Diagnostics Report',
    '',
    `Generated: ${new Date(generatedAt).toISOString()}`,
    '',
    '## Security CVEs',
    '',
    ...formatAuditReport(auditReport),
    '',
    '## Code Quality',
    '',
    ...formatComplexityReport(complexityReport),
    '',
    '## Outdated Packages',
    '',
    ...formatOutdatedReport(outdatedReport),
    '',
  ].join('\n');
}
