export interface ScannedNode {
  icon: string | null;
  color: string;
  textBgColor?: string;
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  yTarget?: number;
  badge?: string;
  version?: string;
  size?: number;
  imports?: string[];
  [key: string]: unknown;
}

export declare function buildRootTreeFromGitFiles(
  trackedFiles: string[],
  fileSizes?: Map<string, number>,
  projectDeps?: Set<string>,
): Record<string, ScannedNode>;

export interface ScanDiagnostics {
  /** Code files whose imports could not be read (capped sample). */
  unreadFiles: string[];
  /** Total number of code files whose imports could not be read. */
  unreadFileCount: number;
  /** Unexpected failure that aborted the whole import pass, if any. */
  error: string | null;
}

export declare function scanProject(
  rootDir: string,
  ref?: string,
): Promise<Record<string, ScannedNode>>;

/** Reads the non-enumerable diagnostics attached to a scan result. */
export declare function getScanDiagnostics(
  scan: Record<string, ScannedNode>,
): ScanDiagnostics | null;
