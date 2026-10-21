// Shared git access for both backends: the Next API routes (dev) and the
// Express server that ships with the CLI. Every call goes through execFile with
// an argument array -- no shell, no string interpolation, no option injection.

import { execFile } from 'node:child_process';

export const DEFAULT_TIMEOUT_MS = 5000;

// A ref reaches git as a positional argument. Reject anything that could be read
// as an option (leading '-') or that carries control characters. Ranges ('..')
// are never what a caller here means.
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/@{}~^-]*$/;

export function isSafeRef(ref) {
  return (
    typeof ref === 'string' && ref.length > 0 && ref.length <= 255 && REF_PATTERN.test(ref) && !ref.includes('..')
  );
}

export function assertSafeRef(ref) {
  if (!isSafeRef(ref)) throw new GitError('INVALID_REF');
}

/** Rejects paths that could shift the `rev:path` split or look like an option. */
export function isSafePath(path) {
  return (
    typeof path === 'string' &&
    path.length > 0 &&
    path.length <= 512 &&
    !path.startsWith('-') &&
    !path.includes(':') &&
    !/[\u0000-\u001f]/.test(path)
  );
}

export class GitError extends Error {
  /**
   * @param {'INVALID_REF'|'NO_GIT'|'TIMEOUT'|'NOT_A_REPO'|'GIT'} code
   * @param {string} stderr may contain a remote URL with credentials: never
   *   serialize it into a response body or a log line
   */
  constructor(code, stderr = '') {
    super(code);
    this.name = 'GitError';
    this.code = code;
    this.stderr = stderr;
  }
}

const NOT_A_REPO = /not a git repository/i;

function toGitError(err, stderr) {
  // execFile shapes: missing binary -> string code 'ENOENT'; timeout -> killed
  // with a null code; git itself -> numeric exit code.
  if (err.code === 'ENOENT') return new GitError('NO_GIT');
  if (err.killed) return new GitError('TIMEOUT');
  if (NOT_A_REPO.test(stderr)) return new GitError('NOT_A_REPO', stderr);
  return new GitError('GIT', stderr);
}

/**
 * Runs `git -C <repoPath> <args...>` and resolves with stdout.
 *
 * @param {string} repoPath
 * @param {string[]} args
 * @param {{ timeout?: number, env?: Record<string, string> }} [options]
 * @returns {Promise<string>}
 */
export function runGit(repoPath, args, { timeout = DEFAULT_TIMEOUT_MS, env } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      ['-C', repoPath, ...args],
      {
        encoding: 'utf8',
        timeout,
        maxBuffer: 8 * 1024 * 1024,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          // Keeps error messages stable for classification.
          LC_ALL: 'C',
          ...env,
        },
      },
      (err, stdout, stderr) => {
        if (!err) return resolve(stdout);
        reject(toGitError(err, String(stderr ?? '')));
      },
    );
  });
}

/**
 * Like runGit, but returns null instead of throwing. Use for optional lookups
 * (a missing remote, a branch without upstream) where absence is not an error.
 */
export async function gitOrNull(repoPath, args, options) {
  try {
    return await runGit(repoPath, args, options);
  } catch {
    return null;
  }
}

const HEADS = 'refs/heads/';
const REMOTES = 'refs/remotes/';

/**
 * Lists local and remote-tracking branches.
 *
 * `git branch -a` indents its output by two spaces, which is why the old parser
 * matched only the current branch. for-each-ref also reports the object name, so
 * a symref (refs/remotes/origin/HEAD) can be dropped instead of leaking an
 * `origin` entry into the list.
 *
 * @returns {Promise<{ local: string[], remote: string[] }>}
 */
export async function listBranches(repoPath) {
  const output = await runGit(repoPath, [
    'for-each-ref',
    '--format=%(refname) %(symref)',
    'refs/heads',
    'refs/remotes',
  ]);

  const local = [];
  const remote = [];
  for (const line of output.split('\n')) {
    if (!line) continue;
    const [full = '', symref = ''] = line.split(' ');
    if (!full || symref) continue;
    if (full.startsWith(HEADS)) local.push(full.slice(HEADS.length));
    else if (full.startsWith(REMOTES)) remote.push(full.slice(REMOTES.length));
  }
  return { local, remote };
}
