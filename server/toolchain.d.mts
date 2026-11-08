export interface BinaryInfo {
  available: boolean;
  version: string | null;
}

export interface ProjectPackageManager {
  name: 'npm' | 'yarn' | 'pnpm' | 'bun' | 'unknown';
  version: string | null;
  isBerry: boolean;
  lockfile: string | null;
  source: 'packageManager' | 'lockfile' | 'fallback';
}

export interface ToolchainReport {
  project: ProjectPackageManager;
  binaries: Record<string, BinaryInfo>;
  timestamp: number;
}

export function probeBinary(
  binaryName: string,
  options?: { timeoutMs?: number; fresh?: boolean },
): Promise<BinaryInfo>;

export function detectProjectPackageManager(
  projectPath?: string,
): ProjectPackageManager;

export function detectToolchain(
  projectPath?: string,
  options?: { fresh?: boolean },
): Promise<ToolchainReport>;

export function clearBinaryCache(): void;
