export type GitErrorCode = 'INVALID_REF' | 'NO_GIT' | 'TIMEOUT' | 'NOT_A_REPO' | 'GIT';

export declare class GitError extends Error {
  readonly code: GitErrorCode;
  /** Raw git stderr. May contain credentials; never send it to a client. */
  readonly stderr: string;
  constructor(code: GitErrorCode, stderr?: string);
}

export interface RunGitOptions {
  timeout?: number;
  env?: Record<string, string>;
}

export interface BranchLists {
  local: string[];
  remote: string[];
}

export declare const DEFAULT_TIMEOUT_MS: number;

export declare function isSafeRef(ref: unknown): boolean;
export declare function assertSafeRef(ref: unknown): void;
export declare function isSafePath(path: unknown): boolean;
export declare function runGit(repoPath: string, args: string[], options?: RunGitOptions): Promise<string>;
export declare function gitOrNull(
  repoPath: string,
  args: string[],
  options?: RunGitOptions,
): Promise<string | null>;
export declare function listBranches(repoPath: string): Promise<BranchLists>;
