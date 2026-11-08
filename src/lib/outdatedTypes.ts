export type UpdateType = 'major' | 'minor' | 'patch' | 'deprecated';

export interface OutdatedPackageInfo {
  packageName: string;
  current: string;
  wanted: string;
  latest: string;
  updateType: UpdateType;
  isDeprecated?: boolean;
  deprecationReason?: string;
  isStale?: boolean;
  dependent?: string;
  location?: string;
}

export interface OutdatedSummary {
  major: number;
  minor: number;
  patch: number;
  deprecated: number;
  stale?: number;
  total: number;
}

export interface OutdatedReport {
  ok: boolean;
  error?: string;
  summary: OutdatedSummary;
  packages: Record<string, OutdatedPackageInfo>;
  timestamp: number;
}
