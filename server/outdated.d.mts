export type UpdateType = 'major' | 'minor' | 'patch';

export interface OutdatedPackageInfo {
  packageName: string;
  current: string;
  wanted: string;
  latest: string;
  updateType: UpdateType;
  dependent?: string;
  location?: string;
}

export interface OutdatedSummary {
  major: number;
  minor: number;
  patch: number;
  total: number;
}

export interface OutdatedReport {
  ok: boolean;
  error?: string;
  summary: OutdatedSummary;
  packages: Record<string, OutdatedPackageInfo>;
  timestamp: number;
}

export function classifyUpdate(current: string, latest: string): UpdateType;
export function parseOutdatedOutput(rawOutput: string): OutdatedReport;
export function runOutdated(options?: {
  projectPath?: string;
  fresh?: boolean;
  timeoutMs?: number;
}): Promise<OutdatedReport>;
export function clearOutdatedCache(): void;

