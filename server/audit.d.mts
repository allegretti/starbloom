import type {
  AuditSeverity,
  AuditSummary,
  AuditAdvisory,
  PackageAuditSummary,
  DirectDependencyAudit,
  AuditReport,
} from '../src/lib/auditTypes';

export type {
  AuditSeverity,
  AuditSummary,
  AuditAdvisory,
  PackageAuditSummary,
  DirectDependencyAudit,
  AuditReport,
};

export function maxSeverity(a: string, b: string): string;

export function parseAuditOutput(rawOutput: string): AuditReport;

export function runAudit(options?: {
  projectPath?: string;
  fresh?: boolean;
  engine?: 'auto' | 'npm' | 'yarn' | 'pnpm' | 'bun' | 'osv' | 'builtin';
  timeoutMs?: number;
}): Promise<AuditReport>;

export function clearAuditCache(): void;
