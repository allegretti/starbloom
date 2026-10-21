import { GitError, isSafePath } from '../../server/git.mjs';

export { isSafePath };

export interface ApiError {
  error: string;
  code: string;
}

/**
 * Maps a thrown error to an HTTP status and a safe body.
 *
 * The git stderr is deliberately never used: it can contain a remote URL with
 * embedded credentials.
 */
export function toApiError(err: unknown, message: string): { status: number; body: ApiError } {
  const code = err instanceof GitError ? err.code : 'GIT';
  const status = code === 'INVALID_REF' ? 400 : code === 'NO_GIT' ? 503 : code === 'NOT_A_REPO' ? 409 : 500;
  return { status, body: { error: message, code } };
}

/** Reads a query value that must be a single string. */
export function queryString(value: string | string[] | undefined, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}
