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

export declare function scanProject(rootDir: string, ref?: string): Promise<Record<string, ScannedNode>>;
