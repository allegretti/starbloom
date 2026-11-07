export interface TechConfig {
  icon: string | null;
  color: string;
  label: string;
  kind: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  scale?: number;
  textBgColor?: string;
  yTarget?: number;
  /** Icon key rendered as a small badge over the main icon (e.g. gear on config nodes) */
  badge?: string;
  /** Dependency version string from package.json (used for diffing) */
  version?: string;
  /** Content blob SHA or dirty token (used for diffing) */
  hash?: string;
  /** Executable command string from package.json for script nodes */
  command?: string;
  /** Resolved target node IDs imported by this file (e.g. ['src/lib/gitDiff.ts', 'react']) */
  imports?: string[];
  /** File or aggregate folder size in bytes (used for proportional node sizing) */
  size?: number;
}
