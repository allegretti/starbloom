// Helpers to detect, validate, clone, and clean up remote git repositories
// for instant visualization in StarBloom (e.g. npx starbloom https://github.com/...)

import { spawn, execFile } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Checks whether the input string represents a remote Git URL or shorthand.
 *
 * Supported formats:
 * - https://github.com/owner/repo[.git]
 * - http://gitlab.com/owner/repo[.git]
 * - git@github.com:owner/repo[.git]
 * - ssh://git@host/path/repo[.git]
 * - git://host/path/repo[.git]
 * - github.com/owner/repo[.git]
 * - gitlab.com/owner/repo[.git]
 * - bitbucket.org/owner/repo[.git]
 * - gh:owner/repo
 *
 * @param {unknown} target
 * @returns {boolean}
 */
export function isGitUrl(target) {
  if (typeof target !== 'string') return false;
  const trimmed = target.trim();
  if (!trimmed) return false;

  // URLs with explicit protocol
  if (/^(?:https?|git|ssh):\/\//i.test(trimmed)) {
    return true;
  }

  // SCP syntax: git@host:path/repo[.git]
  if (/^(?:[a-zA-Z0-9._-]+@)[a-zA-Z0-9.-]+:[a-zA-Z0-9._~/-]+(?:\.git)?\/?$/.test(trimmed)) {
    // Avoid false positives with Windows drive letters like C:\path or C:/path
    if (/^[a-zA-Z]:[\\/]/.test(trimmed)) {
      return false;
    }
    return true;
  }

  // Shorthands: github.com/... or gitlab.com/... or bitbucket.org/...
  if (/^(?:github\.com|gitlab\.com|bitbucket\.org)\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+(?:\.git)?\/?$/i.test(trimmed)) {
    return true;
  }

  // GitHub shorthand: gh:owner/repo
  if (/^gh:[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/i.test(trimmed)) {
    return true;
  }

  return false;
}

/**
 * Checks whether a target looks like a bare GitHub `owner/repo` shorthand
 * (e.g. `allegretti/starbloom`), excluding relative/dot path segments.
 *
 * @param {unknown} target
 * @returns {boolean}
 */
export function isGitHubShorthand(target) {
  if (typeof target !== 'string') return false;
  const trimmed = target.trim();
  if (!trimmed) return false;
  const match = trimmed.match(/^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?)\/([a-zA-Z0-9._-]+)$/);
  if (!match || !match[1] || !match[2]) return false;
  if (match[1] === '.' || match[1] === '..' || match[2] === '.' || match[2] === '..') {
    return false;
  }
  return true;
}

/**
 * Normalizes user-provided git URLs or shorthands to standard cloneable URLs.
 *
 * @param {string} target
 * @returns {string}
 */
export function normalizeGitUrl(target) {
  const trimmed = target.trim();
  if (/^(?:github\.com|gitlab\.com|bitbucket\.org)\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  const ghMatch = trimmed.match(/^gh:([a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+)$/i);
  if (ghMatch && ghMatch[1]) {
    return `https://github.com/${ghMatch[1]}.git`;
  }
  if (isGitHubShorthand(trimmed)) {
    return `https://github.com/${trimmed.replace(/\.git$/i, '')}.git`;
  }
  return trimmed;
}

/**
 * Extracts a readable repository name from a git URL for temporary folder naming.
 *
 * @param {string} url
 * @returns {string}
 */
export function extractRepoName(url) {
  try {
    const cleaned = url.replace(/\.git\/?$/, '').replace(/\/+$/, '');
    const parts = cleaned.split(/[/:]/);
    const last = parts[parts.length - 1];
    if (last && /^[a-zA-Z0-9._-]+$/.test(last)) {
      return last;
    }
  } catch {
    // fallback
  }
  return 'repo';
}

/**
 * Checks if git CLI binary is available.
 *
 * @param {{ execFileFn?: typeof execFile }} [options]
 * @returns {Promise<boolean>}
 */
export function isGitAvailable({ execFileFn = execFile } = {}) {
  return new Promise((resolve) => {
    execFileFn('git', ['--version'], (err) => {
      resolve(!err);
    });
  });
}

/**
 * Clones a remote repository into a temporary directory.
 *
 * @param {string} rawUrl
 * @param {{
 *   branch?: string,
 *   depth?: number | string,
 *   silent?: boolean,
 *   tempDirPrefix?: string,
 *   spawnFn?: typeof spawn,
 *   execFileFn?: typeof execFile
 * }} [options]
 * @returns {Promise<{ projectPath: string, url: string, repoName: string, cleanup: () => void }>}
 */
export async function cloneRemoteRepo(rawUrl, options = {}) {
  const { spawnFn = spawn, execFileFn = execFile } = options;

  const hasGit = await isGitAvailable({ execFileFn });
  if (!hasGit) {
    throw new Error('git command not found. Please install git or make sure it is in your PATH.');
  }

  const url = normalizeGitUrl(rawUrl);
  const repoName = extractRepoName(url);
  const tempPrefix = join(tmpdir(), options.tempDirPrefix || `starbloom-${repoName}-`);
  const cloneDir = mkdtempSync(tempPrefix);

  const cleanup = () => {
    if (existsSync(cloneDir)) {
      try {
        rmSync(cloneDir, { recursive: true, force: true });
      } catch {
        // ignore errors during cleanup
      }
    }
  };

  const args = ['clone'];
  if (options.depth && Number(options.depth) > 0) {
    args.push('--depth', String(Number(options.depth)));
  }
  if (options.branch) {
    args.push('--branch', String(options.branch));
  }
  args.push('--', url, cloneDir);

  try {
    await new Promise((resolve, reject) => {
      const child = spawnFn('git', args, {
        stdio: options.silent ? 'ignore' : 'inherit',
        env: {
          ...process.env,
          LC_ALL: 'C',
        },
      });

      child.on('error', (err) => {
        reject(new Error(`Failed to execute git: ${err.message}`));
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve(undefined);
        } else {
          reject(new Error(`git clone exited with code ${code}`));
        }
      });
    });

    return {
      projectPath: cloneDir,
      url,
      repoName,
      cleanup,
    };
  } catch (err) {
    cleanup();
    throw err;
  }
}
