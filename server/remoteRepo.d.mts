import type { spawn, execFile } from 'node:child_process';

export interface CloneOptions {
  branch?: string;
  depth?: number | string;
  silent?: boolean;
  tempDirPrefix?: string;
  spawnFn?: typeof spawn;
  execFileFn?: typeof execFile;
}

export interface ClonedRepo {
  projectPath: string;
  url: string;
  repoName: string;
  cleanup: () => void;
}

export function isGitUrl(target: unknown): boolean;
export function isGitHubShorthand(target: unknown): boolean;
export function normalizeGitUrl(target: string): string;
export function extractRepoName(url: string): string;
export function isGitAvailable(options?: { execFileFn?: typeof execFile }): Promise<boolean>;
export function cloneRemoteRepo(rawUrl: string, options?: CloneOptions): Promise<ClonedRepo>;
