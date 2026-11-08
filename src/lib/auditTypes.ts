export type AuditSeverity = 'critical' | 'high' | 'moderate' | 'low' | 'info';

export interface AuditSummary {
  info: number;
  low: number;
  moderate: number;
  high: number;
  critical: number;
  total: number;
}

export interface AuditAdvisory {
  id: number | string;
  title: string;
  severity: AuditSeverity;
  cves: string[];
  url: string;
  recommendation: string;
  vulnerableVersions: string;
  patchedVersions: string;
  overview: string;
  paths: string[];
}

export interface PackageAuditSummary {
  packageName: string;
  highestSeverity: AuditSeverity;
  advisories: AuditAdvisory[];
  topLevelParents: string[];
}

export interface DirectDependencyAudit {
  highestSeverity: AuditSeverity;
  count: number;
  vulnerablePackages: string[];
}

export interface AuditEngineInfo {
  name: string;
  version?: string | null;
  reason?: string;
}

export interface AuditReport {
  ok: boolean;
  error?: string;
  summary: AuditSummary;
  packages: Record<string, PackageAuditSummary>;
  directDependencies: Record<string, DirectDependencyAudit>;
  engine?: AuditEngineInfo;
  skippedEngines?: Array<{ name: string; reason: string }>;
  timestamp: number;
}
