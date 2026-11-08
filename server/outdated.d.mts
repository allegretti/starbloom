import type {
  UpdateType,
  OutdatedPackageInfo,
  OutdatedSummary,
  OutdatedReport,
} from '../src/lib/outdatedTypes';

export type { UpdateType, OutdatedPackageInfo, OutdatedSummary, OutdatedReport };

export function classifyUpdate(
  current: string,
  latest: string,
  isDeprecated?: boolean,
): UpdateType;

export function parseOutdatedOutput(rawOutput: string): OutdatedReport;

export function runOutdated(options?: {
  projectPath?: string;
  fresh?: boolean;
  concurrency?: number;
}): Promise<OutdatedReport>;

export function clearOutdatedCache(): void;
