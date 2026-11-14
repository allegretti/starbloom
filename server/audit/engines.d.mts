import type { AuditReport } from '../../src/lib/auditTypes';

export function parseYarnClassicAudit(rawOutput: string): AuditReport;
export function parseNpmAudit(rawOutput: string): AuditReport;
export function parseYarnBerryAudit(rawOutput: string): AuditReport;
export function parsePnpmAudit(rawOutput: string): AuditReport;
export function parseBunAudit(rawOutput: string): AuditReport;
export function parseOsvAudit(
  rawOutput: string,
  options?: { topLevelParents?: Map<string, Set<string>> },
): AuditReport;
export function runBuiltinAudit(
  projectPath?: string,
  options?: { timeoutMs?: number },
): Promise<AuditReport>;
