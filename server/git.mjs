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

/**
 * Turns a remote URL into what the header renders: a display label and a link.
 *
 * Every form git accepts is covered: scp-like (git@host:org/repo.git), ssh://
 * (with an optional port), http(s):// and a local path. Credentials are dropped
 * because the link is rebuilt from host + path, never from the original string.
 */
function toRemoteInfo(name, url) {
  const value = String(url).trim();
  let host = '';
  let path = '';
  let webUrl = null;

  const scheme = value.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (scheme) {
    const protocol = (scheme[1] ?? '').toLowerCase();
    if (protocol === 'http' || protocol === 'https' || protocol === 'ssh') {
      try {
        const parsed = new URL(value);
        host = parsed.hostname;
        path = parsed.pathname.replace(/^\/+/, '').replace(/\.git$/, '');
        const authority = protocol === 'ssh' ? parsed.hostname : parsed.host;
        webUrl = `https://${authority}/${path}`.replace(/\/+$/, '');
      } catch {
        return { name, label: name, webUrl: null };
      }
    } else {
      // file:// and git:// have no browsable page and no host worth showing.
      return { name, label: name, webUrl: null };
    }
  } else {
    const scp = value.match(/^(?:[^@/]+@)?([^/:]+):(.+)$/);
    if (!scp) return { name, label: name, webUrl: null };
    host = scp[1] ?? '';
    path = (scp[2] ?? '').replace(/\.git$/, '');
    webUrl = `https://${host}/${path}`.replace(/\/+$/, '');
  }

  return { name, label: path ? `${host}/${path}` : host, webUrl: host ? webUrl : null };
}

/** Picks the remote that describes the branch being looked at, or null. */
export async function readRemote(repoPath) {
  const names = (await gitOrNull(repoPath, ['remote']))?.split('\n').filter(Boolean) ?? [];
  if (names.length === 0) return null;

  const branch = (await gitOrNull(repoPath, ['symbolic-ref', '--short', '-q', 'HEAD']))?.trim() || null;
  const configured = branch
    ? (await gitOrNull(repoPath, ['config', '--get', `branch.${branch}.remote`]))?.trim() || null
    : null;

  const name =
    (configured && configured !== '.' && names.includes(configured) ? configured : null) ??
    (names.includes('origin') ? 'origin' : null) ??
    (names.length === 1 ? names[0] : null);
  if (!name) return null;

  const url = (await gitOrNull(repoPath, ['remote', 'get-url', name]))?.trim();
  return url ? toRemoteInfo(name, url) : null;
}

/**
 * Ahead/behind against the current branch's upstream.
 *
 * git prints `--left-right --count <upstream>...HEAD` as "behind<TAB>ahead":
 * the left side is what only the upstream has.
 */
export async function readAheadBehind(repoPath) {
  const upstream = (await gitOrNull(repoPath, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']))?.trim();
  if (!upstream) return { ahead: 0, behind: 0, available: false };

  // shortcut: a shallow clone reports counts over a truncated history, so they
  // can be wrong. Add --is-shallow-repository if that ever misleads someone.
  const counts = await gitOrNull(repoPath, ['rev-list', '--left-right', '--count', `${upstream}...HEAD`]);
  const [behind = '0', ahead = '0'] = (counts ?? '').trim().split(/\s+/);
  return { ahead: Number(ahead) || 0, behind: Number(behind) || 0, available: counts !== null };
}

export async function readStatus(repoPath) {
  const remote = await readRemote(repoPath);
  const { ahead, behind, available } = await readAheadBehind(repoPath);
  return { remote, ahead, behind, available };
}
