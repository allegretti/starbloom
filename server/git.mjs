// Shared git access for both backends: the Next API routes (dev) and the
// Express server that ships with the CLI. Every call goes through execFile with
// an argument array -- no shell, no string interpolation, no option injection.

import { execFile, spawn } from 'node:child_process';

export const DEFAULT_TIMEOUT_MS = 5000;

// A ref reaches git as a positional argument. Reject anything that could be read
// as an option (leading '-') or that carries control characters. Ranges ('..')
// are never what a caller here means.
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/@{}~^-]*$/;

export function isSafeRef(ref) {
  return typeof ref === 'string' && ref.length > 0 && ref.length <= 255 && REF_PATTERN.test(ref) && !ref.includes('..');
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

const TIMELINE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** Validates ISO-8601 date/datetime filters passed to `--since` / `--until`. */
export function isSafeTimelineDate(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 40 &&
    !value.startsWith('-') &&
    TIMELINE_DATE_PATTERN.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

export class GitError extends Error {
  /**
   * @param {'INVALID_REF'|'INVALID_REMOTE'|'NO_GIT'|'TIMEOUT'|'NOT_A_REPO'|'NO_REMOTE'|'AUTH'|'NETWORK'|'BUSY'|'GIT'} code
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
 * @param {{ timeout?: number, maxBuffer?: number, env?: Record<string, string> }} [options]
 * @returns {Promise<string>}
 */
export function runGit(repoPath, args, { timeout = DEFAULT_TIMEOUT_MS, maxBuffer = 8 * 1024 * 1024, env } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      ['-C', repoPath, ...args],
      {
        encoding: 'utf8',
        timeout,
        maxBuffer,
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
 * Runs `git -C <repoPath> <args...>` and resolves with stdout as a Buffer (for binary assets).
 *
 * @param {string} repoPath
 * @param {string[]} args
 * @param {{ timeout?: number, env?: Record<string, string> }} [options]
 * @returns {Promise<Buffer>}
 */
export function runGitBuffer(repoPath, args, { timeout = DEFAULT_TIMEOUT_MS, env } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      ['-C', repoPath, ...args],
      {
        encoding: 'buffer',
        timeout,
        maxBuffer: 16 * 1024 * 1024,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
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

/**
 * Checks whether `repoPath` is inside a git working tree.
 *
 * @param {string} repoPath
 * @returns {Promise<boolean>}
 */
export async function isGitRepo(repoPath) {
  const result = await gitOrNull(repoPath, ['rev-parse', '--is-inside-work-tree']);
  return result?.trim() === 'true';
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
 * @returns {Promise<{ isGit: boolean, local: string[], remote: string[] }>}
 */
export async function listBranches(repoPath) {
  if (!(await isGitRepo(repoPath))) {
    return { isGit: false, local: [], remote: [] };
  }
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
  return { isGit: true, local, remote };
}

/**
 * Turns a remote URL into what the header renders: a display label and a link.
 *
 * Every form git accepts is covered: scp-like (git@host:org/repo.git), ssh://
 * (with an optional port), http(s):// and a local path. Credentials are dropped
 * because the link is rebuilt from host + path, never from the original string.
 */
export function toRemoteInfo(name, url) {
  const value = String(url).trim();
  if (/^[a-zA-Z]:[\\/]/.test(value) || /^[\\/]/.test(value)) {
    return { name, label: name, webUrl: null };
  }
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

/**
 * User information configured in git (name, email, github username).
 */
export async function readUser(repoPath) {
  const name = (await gitOrNull(repoPath, ['config', '--get', 'user.name']))?.trim() || null;
  const email = (await gitOrNull(repoPath, ['config', '--get', 'user.email']))?.trim() || null;
  const username = (await gitOrNull(repoPath, ['config', '--get', 'github.user']))?.trim() || name || null;
  return { name, email, username };
}

export async function readStatus(repoPath) {
  if (!(await isGitRepo(repoPath))) {
    return { isGit: false, remote: null, ahead: 0, behind: 0, available: false, user: null };
  }
  const remote = await readRemote(repoPath);
  const { ahead, behind, available } = await readAheadBehind(repoPath);
  const user = await readUser(repoPath);
  return { isGit: true, remote, ahead, behind, available, user };
}

export const TIMELINE_MAX_LIMIT = 50000;

// Unit (0x1f) and record (0x1e) separators cannot appear in a subject line, so
// the parse never depends on how many lines a commit body has.
// Uppercase author fields honor Git's mailmap; lowercase fields return raw identities.
const TIMELINE_FORMAT = '%H%x1f%aN%x1f%aE%x1f%aI%x1f%P%x1f%s%x1e';

/**
 * Commits reachable from `ref`, **oldest first** (the order a timeline plays).
 * Follows first parents only, so a merged feature branch shows up as the one
 * merge commit instead of interleaving its commits into the main line.
 *
 * `limit <= 0` reads the full history (up to `TIMELINE_MAX_LIMIT`).
 * `hasMore` is true when history was cut at the effective limit; the newest
 * commits are always kept.
 *
 * @param {string} repoPath
 * @param {{ ref?: string, limit?: number, since?: string, until?: string }} [options]
 * @returns {Promise<{ isGit: boolean, commits: Array<{ sha: string, shortSha: string, authorName: string, authorEmail: string, date: string, parents: string[], message: string }>, hasMore: boolean }>}
 */
export async function readTimeline(repoPath, { ref = 'HEAD', limit = 0, since, until } = {}) {
  if (!(await isGitRepo(repoPath))) {
    return { isGit: false, commits: [], hasMore: false };
  }
  assertSafeRef(ref);
  if (since !== undefined && since !== '' && !isSafeTimelineDate(since)) {
    throw new GitError('INVALID_REF');
  }
  if (until !== undefined && until !== '' && !isSafeTimelineDate(until)) {
    throw new GitError('INVALID_REF');
  }

  const parsedLimit = Number(limit);
  const max =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(Math.trunc(parsedLimit), TIMELINE_MAX_LIMIT)
      : TIMELINE_MAX_LIMIT;

  let out = '';
  try {
    // One extra commit tells us whether history was truncated.
    const args = ['log', '--use-mailmap', '--date-order', `--max-count=${max + 1}`];
    if (since) args.push(`--since=${since}`);
    if (until) args.push(`--until=${until}`);
    args.push(`--format=${TIMELINE_FORMAT}`, ref, '--');

    out = await runGit(repoPath, args, {
      timeout: 30000,
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch (err) {
    if (
      err instanceof GitError &&
      /does not have any commits yet|bad default revision|unknown revision|fatal: your current branch/i.test(err.stderr)
    ) {
      return { isGit: true, commits: [], hasMore: false };
    }
    throw err;
  }

  const commits = out
    .split('\x1e')
    .map((record) => record.replace(/^\n+/, ''))
    .filter(Boolean)
    .map((record) => {
      const [sha = '', authorName = '', authorEmail = '', date = '', parents = '', message = ''] = record.split('\x1f');
      return {
        sha,
        shortSha: sha.slice(0, 7),
        authorName,
        authorEmail,
        date,
        parents: parents.split(' ').filter(Boolean),
        message: message.trim(),
      };
    });

  const hasMore = commits.length > max;
  return { isGit: true, commits: commits.slice(0, max).reverse(), hasMore };
}

// git writes normal progress to stderr, so only the exit status decides success.
// These patterns refine a failed fetch; the text never reaches a client.
const AUTH_STDERR =
  /permission denied|publickey|could not read (username|password)|authentication failed|terminal prompts disabled|access denied/i;
const NETWORK_STDERR =
  /could not resolve host|failed to connect|couldn't connect|connection (refused|timed out|reset)|network is unreachable|no route to host|unable to access|operation timed out|ssl|tls/i;

/** Fixed, user-facing text per failure code. Both backends read this table. */
export const FETCH_MESSAGES = {
  AUTH: 'git could not authenticate with the remote',
  NETWORK: 'the remote could not be reached',
  TIMEOUT: 'the fetch timed out',
  NO_REMOTE: 'this repository has no remote',
  INVALID_REMOTE: 'unknown remote',
  BUSY: 'a fetch is already running',
  NO_GIT: 'git is not installed',
  NOT_A_REPO: 'not a git repository',
  GIT: 'git failed to fetch',
  FORBIDDEN: 'cross-site requests are blocked',
  METHOD: 'method not allowed',
};

// Batch jobs and credential helpers have nothing to do during a fetch, and a
// prompt would hang the request. GIT_SSH_COMMAND is only set when the user has
// not configured their own, so their ssh options and keys keep working.
function fetchEnv() {
  const env = { ...process.env };
  delete env.GIT_ASKPASS;
  delete env.SSH_ASKPASS;
  env.GIT_TERMINAL_PROMPT = '0';
  env.SSH_ASKPASS_REQUIRE = 'never';
  if (!env.GIT_SSH_COMMAND) env.GIT_SSH_COMMAND = 'ssh -oBatchMode=yes';
  return env;
}

export async function fetchRemote(repoPath, { remote } = {}) {
  if (!(await isGitRepo(repoPath))) throw new GitError('NOT_A_REPO');
  const names = (await gitOrNull(repoPath, ['remote']))?.split('\n').filter(Boolean) ?? [];
  if (names.length === 0) throw new GitError('NO_REMOTE');

  const target = remote || (await readRemote(repoPath))?.name || null;
  if (!target || !names.includes(target)) throw new GitError('INVALID_REMOTE');

  const started = Date.now();
  try {
    await runGit(repoPath, ['-c', 'gc.auto=0', '-c', 'credential.interactive=false', 'fetch', target], {
      timeout: 15000,
      env: fetchEnv(),
    });
  } catch (err) {
    if (err instanceof GitError && err.code === 'GIT') {
      const code = AUTH_STDERR.test(err.stderr) ? 'AUTH' : NETWORK_STDERR.test(err.stderr) ? 'NETWORK' : 'GIT';
      throw new GitError(code, err.stderr);
    }
    throw err;
  }
  return { remote: target, durationMs: Date.now() - started };
}

// One fetch per project at a time. Kept on globalThis because a route module
// can be re-evaluated (Next HMR) between two clicks.
const INFLIGHT = Symbol.for('starbloom.fetch.inflight');

export function fetchRemoteOnce(repoPath, options) {
  const inflight = (globalThis[INFLIGHT] ??= new Map());
  if (inflight.has(repoPath)) throw new GitError('BUSY');
  const task = fetchRemote(repoPath, options).finally(() => inflight.delete(repoPath));
  inflight.set(repoPath, task);
  return task;
}

/**
 * Batched reader for git blob objects via `git cat-file --batch`.
 * Reads multiple files in a single streaming child process.
 *
 * @param {string} repoPath
 * @param {Array<{ path: string, sha: string }>} list
 * @returns {Promise<Map<string, string>>}
 */
export function readBlobsBatch(repoPath, list) {
  return new Promise((resolve, reject) => {
    if (!list || list.length === 0) return resolve(new Map());

    const cp = spawn('git', ['-C', repoPath, 'cat-file', '--batch'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const results = new Map();
    let settled = false;
    let itemIndex = 0;

    // `git cat-file --batch` emits `<sha> <type> <size>\n<content>\n` per object.
    // Parse it as a small state machine instead of concatenating the whole
    // stdout buffer on every chunk (which was O(n²) for large blobs).
    /** @type {'header' | 'body' | 'trailer'} */
    let phase = 'header';
    /** @type {Buffer[]} */
    let headerChunks = [];
    /** @type {Buffer[]} */
    let bodyChunks = [];
    let remaining = 0;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    cp.stdout.on('data', (chunk) => {
      let offset = 0;

      while (offset < chunk.length) {
        if (phase === 'header') {
          // The last object's trailer is consumed before this check; extra
          // output after the requested blobs is ignored.
          if (itemIndex >= list.length) break;
          const newline = chunk.indexOf(0x0a, offset);
          if (newline === -1) {
            headerChunks.push(chunk.subarray(offset));
            return;
          }
          headerChunks.push(chunk.subarray(offset, newline));
          const header = Buffer.concat(headerChunks).toString('utf8');
          headerChunks = [];
          offset = newline + 1;

          const parts = header.split(' ');
          const size = parts[1] === 'missing' ? 0 : parseInt(parts[2] ?? '', 10);
          if (parts[1] === 'missing' || Number.isNaN(size)) {
            // Missing object or malformed header: skip this item, keep reading.
            itemIndex += 1;
            continue;
          }

          remaining = size;
          bodyChunks = [];
          phase = 'body';
          continue;
        }

        if (phase === 'body') {
          const take = Math.min(remaining, chunk.length - offset);
          bodyChunks.push(chunk.subarray(offset, offset + take));
          remaining -= take;
          offset += take;
          if (remaining > 0) return;

          const item = list[itemIndex];
          if (item) results.set(item.path, Buffer.concat(bodyChunks).toString('utf8'));
          bodyChunks = [];
          itemIndex += 1;
          phase = 'trailer';
          continue;
        }

        // Consume the single '\n' that terminates the object body.
        offset += 1;
        phase = 'header';
      }
    });

    cp.on('close', (code) => {
      if (settled) return;
      if (code !== 0) {
        fail(new GitError('GIT', `git cat-file exited with code ${code}`));
        return;
      }
      if (itemIndex !== list.length || phase !== 'header') {
        fail(new GitError('GIT', 'git cat-file closed before all blobs were read'));
        return;
      }
      settled = true;
      resolve(results);
    });

    cp.on('error', (err) => fail(toGitError(err, '')));
    cp.stdin.on('error', (err) => fail(toGitError(err, '')));

    for (const item of list) {
      cp.stdin.write(item.sha + '\n');
    }
    cp.stdin.end();
  });
}
