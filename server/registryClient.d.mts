export interface RegistryResolution {
  registryUrl: string;
  authToken?: string;
  isPrivate: boolean;
}

export function resolveRegistryForPackage(
  packageName: string,
  projectPath?: string,
): RegistryResolution;

export function fetchPackageMetadata(
  packageName: string,
  options?: {
    projectPath?: string;
    fresh?: boolean;
    timeoutMs?: number;
  },
): Promise<{ ok: boolean; data?: any; error?: string }>;

export function clearPackumentCache(): void;
