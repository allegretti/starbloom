export type GitErrorCode =
  | 'INVALID_REF'
  | 'INVALID_REMOTE'
  | 'NO_REMOTE'
  | 'NO_GIT'
  | 'TIMEOUT'
  | 'NOT_A_REPO'
  | 'AUTH'
  | 'NETWORK'
  | 'BUSY'
  | 'GIT';

export declare class GitError extends Error {
  readonly code: GitErrorCode;
  /** Raw git stderr. May contain credentials; never send it to a client. */
  readonly stderr: string;
  constructor(code: GitErrorCode, stderr?: string);
}

export interface RunGitOptions {
  timeout?: number;
  maxBuffer?: number;
  env?: Record<string, string>;
}

export interface BranchLists {
  isGit?: boolean;
  local: string[];
  remote: string[];
}

export interface RemoteInfo {
  name: string;
  /** Display label: host/path for a network remote, the remote name otherwise. */
  label: string;
  webUrl: string | null;
}

export interface AheadBehind {
  ahead: number;
  behind: number;
  available: boolean;
}

export interface GitUser {
  name: string | null;
  email: string | null;
  username: string | null;
}

export interface GitStatus extends AheadBehind {
  isGit?: boolean;
  remote: RemoteInfo | null;
  user?: GitUser | null;
}

export declare const DEFAULT_TIMEOUT_MS: number;

export declare function isSafeRef(ref: unknown): boolean;
export declare function assertSafeRef(ref: unknown): void;
export declare function isSafePath(path: unknown): boolean;
export declare function isSafeTimelineDate(value: unknown): boolean;
export declare function runGit(repoPath: string, args: string[], options?: RunGitOptions): Promise<string>;
export declare function runGitBuffer(repoPath: string, args: string[], options?: RunGitOptions): Promise<Buffer>;
export declare function gitOrNull(repoPath: string, args: string[], options?: RunGitOptions): Promise<string | null>;
export declare function isGitRepo(repoPath: string): Promise<boolean>;
export declare function listBranches(repoPath: string): Promise<BranchLists>;
export declare function readRemote(repoPath: string): Promise<RemoteInfo | null>;
export declare function toRemoteInfo(name: string, url: string): RemoteInfo;
export declare function readAheadBehind(repoPath: string): Promise<AheadBehind>;
export declare function readStatus(repoPath: string): Promise<GitStatus>;

export interface TimelineCommit {
  sha: string;
  shortSha: string;
  authorName: string;
  authorEmail: string;
  /** Strict ISO 8601 author date (`%aI`). */
  date: string;
  parents: string[];
  /** Subject line only. */
  message: string;
}

export interface Timeline {
  isGit?: boolean;
  /** Oldest first. */
  commits: TimelineCommit[];
  /** History was cut at `limit`; the newest commits are kept. */
  hasMore: boolean;
}

export declare const TIMELINE_MAX_LIMIT: number;
export declare function readTimeline(
  repoPath: string,
  options?: { ref?: string; limit?: number; since?: string; until?: string },
): Promise<Timeline>;

export interface FetchResult {
  remote: string;
  durationMs: number;
}

export declare function fetchRemote(repoPath: string, options?: { remote?: string }): Promise<FetchResult>;
export declare function fetchRemoteOnce(repoPath: string, options?: { remote?: string }): Promise<FetchResult>;

export declare const FETCH_MESSAGES: Record<string, string>;

export declare function readBlobsBatch(
  repoPath: string,
  list: Array<{ path: string; sha: string }>,
): Promise<Map<string, string>>;
