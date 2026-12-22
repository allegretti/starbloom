import { describe, expect, it, vi } from 'vitest';
import {
  isGitUrl,
  isGitHubShorthand,
  normalizeGitUrl,
  extractRepoName,
  cloneRemoteRepo,
  isGitAvailable,
} from '../../server/remoteRepo.mjs';
import * as fs from 'node:fs';

describe('remoteRepo', () => {
  describe('isGitUrl', () => {
    it('detects HTTPS git URLs', () => {
      expect(isGitUrl('https://github.com/openclaw/openclaw.git')).toBe(true);
      expect(isGitUrl('https://github.com/openclaw/openclaw')).toBe(true);
      expect(isGitUrl('https://gitlab.com/group/subgroup/project.git')).toBe(true);
    });

    it('detects HTTP git URLs', () => {
      expect(isGitUrl('http://github.com/openclaw/openclaw.git')).toBe(true);
    });

    it('detects SSH and SCP git URLs', () => {
      expect(isGitUrl('git@github.com:openclaw/openclaw.git')).toBe(true);
      expect(isGitUrl('git@github.com:openclaw/openclaw')).toBe(true);
      expect(isGitUrl('ssh://git@github.com/openclaw/openclaw.git')).toBe(true);
      expect(isGitUrl('user@gitlab.custom.org:team/repo.git')).toBe(true);
    });

    it('detects git:// protocol', () => {
      expect(isGitUrl('git://github.com/openclaw/openclaw.git')).toBe(true);
    });

    it('detects domain shorthands and GitHub shorthand', () => {
      expect(isGitUrl('github.com/openclaw/openclaw')).toBe(true);
      expect(isGitUrl('github.com/openclaw/openclaw.git')).toBe(true);
      expect(isGitUrl('gitlab.com/group/repo')).toBe(true);
      expect(isGitUrl('bitbucket.org/group/repo')).toBe(true);
      expect(isGitUrl('gh:openclaw/openclaw')).toBe(true);
    });

    it('rejects local paths and invalid targets', () => {
      expect(isGitUrl('.')).toBe(false);
      expect(isGitUrl('./src')).toBe(false);
      expect(isGitUrl('../my-project')).toBe(false);
      expect(isGitUrl('/home/user/project')).toBe(false);
      expect(isGitUrl('C:\\Projects\\repo')).toBe(false);
      expect(isGitUrl('C:/Projects/repo')).toBe(false);
      expect(isGitUrl('my-package')).toBe(false);
      expect(isGitUrl('')).toBe(false);
      expect(isGitUrl(null)).toBe(false);
      expect(isGitUrl(undefined)).toBe(false);
      expect(isGitUrl(123)).toBe(false);
    });
  });

  describe('isGitHubShorthand', () => {
    it('accepts valid owner/repo shorthands', () => {
      expect(isGitHubShorthand('allegretti/starbloom')).toBe(true);
      expect(isGitHubShorthand('facebook/react')).toBe(true);
      expect(isGitHubShorthand('org-name/my_repo.js')).toBe(true);
    });

    it('rejects relative paths, absolute paths, multi-segment paths, and invalid values', () => {
      expect(isGitHubShorthand('./src')).toBe(false);
      expect(isGitHubShorthand('../repo')).toBe(false);
      expect(isGitHubShorthand('/abs/path')).toBe(false);
      expect(isGitHubShorthand('foo/bar/baz')).toBe(false);
      expect(isGitHubShorthand('single-word')).toBe(false);
      expect(isGitHubShorthand('. /..')).toBe(false);
      expect(isGitHubShorthand('')).toBe(false);
      expect(isGitHubShorthand(null)).toBe(false);
    });
  });

  describe('normalizeGitUrl', () => {
    it('prepends https:// to domain shorthands', () => {
      expect(normalizeGitUrl('github.com/openclaw/openclaw')).toBe('https://github.com/openclaw/openclaw');
      expect(normalizeGitUrl('gitlab.com/org/repo.git')).toBe('https://gitlab.com/org/repo.git');
      expect(normalizeGitUrl('bitbucket.org/team/repo')).toBe('https://bitbucket.org/team/repo');
    });

    it('expands gh: and bare owner/repo shorthands to GitHub https URL', () => {
      expect(normalizeGitUrl('gh:openclaw/openclaw')).toBe('https://github.com/openclaw/openclaw.git');
      expect(normalizeGitUrl('allegretti/starbloom')).toBe('https://github.com/allegretti/starbloom.git');
    });

    it('leaves standard URLs unchanged', () => {
      expect(normalizeGitUrl('https://github.com/openclaw/openclaw.git')).toBe(
        'https://github.com/openclaw/openclaw.git',
      );
      expect(normalizeGitUrl('git@github.com:openclaw/openclaw.git')).toBe('git@github.com:openclaw/openclaw.git');
    });
  });

  describe('extractRepoName', () => {
    it('extracts repository name from various URL shapes', () => {
      expect(extractRepoName('https://github.com/openclaw/openclaw.git')).toBe('openclaw');
      expect(extractRepoName('https://github.com/openclaw/openclaw')).toBe('openclaw');
      expect(extractRepoName('git@github.com:allegretti/starbloom.git')).toBe('starbloom');
      expect(extractRepoName('https://gitlab.com/group/subgroup/my-cool-app.git/')).toBe('my-cool-app');
    });

    it('returns "repo" as fallback if parsing fails', () => {
      expect(extractRepoName('///')).toBe('repo');
    });
  });

  describe('isGitAvailable', () => {
    it('returns a boolean indicating if git binary exists', async () => {
      const available = await isGitAvailable();
      expect(typeof available).toBe('boolean');
    });

    it('uses provided execFileFn when passed', async () => {
      const execFileFn = vi.fn((cmd, args, cb) => cb(new Error('ENOENT'), '', ''));
      const available = await isGitAvailable({ execFileFn: execFileFn as any });
      expect(available).toBe(false);
    });
  });

  describe('cloneRemoteRepo', () => {
    it('throws if git is not available', async () => {
      const execFileFn = vi.fn((cmd, args, cb) => cb(new Error('ENOENT'), '', ''));

      await expect(
        cloneRemoteRepo('https://github.com/openclaw/openclaw.git', {
          execFileFn: execFileFn as any,
        }),
      ).rejects.toThrow(/git command not found/);
    });

    it('cleans up directory and throws when git clone exits with non-zero code', async () => {
      const execFileFn = vi.fn((cmd, args, cb) => cb(null, 'git version 2.40.0', ''));

      const mockChild: { on: any } = {
        on: vi.fn((event: string, callback: Function) => {
          if (event === 'close') {
            setTimeout(() => callback(128), 5);
          }
          return mockChild;
        }),
      };
      const spawnFn = vi.fn().mockReturnValue(mockChild);

      await expect(
        cloneRemoteRepo('https://github.com/openclaw/nonexistent.git', {
          execFileFn: execFileFn as any,
          spawnFn: spawnFn as any,
          silent: true,
        }),
      ).rejects.toThrow(/git clone exited with code 128/);
    });

    it('spawns git clone with depth and branch options on success', async () => {
      const execFileFn = vi.fn((cmd, args, cb) => cb(null, 'git version 2.40.0', ''));

      let spawnedArgs: string[] = [];
      let spawnedStdio: unknown;
      const mockChild: { on: any } = {
        on: vi.fn((event: string, callback: Function) => {
          if (event === 'close') {
            setTimeout(() => callback(0), 5);
          }
          return mockChild;
        }),
      };

      const spawnFn = vi.fn((cmd, args, opts) => {
        spawnedArgs = args as string[];
        spawnedStdio = opts?.stdio;
        return mockChild;
      });

      const result = await cloneRemoteRepo('gh:openclaw/openclaw', {
        branch: 'develop',
        depth: 25,
        silent: true,
        execFileFn: execFileFn as any,
        spawnFn: spawnFn as any,
      });

      expect(spawnedStdio).toBe('ignore');
      expect(spawnedArgs).toContain('--depth');
      expect(spawnedArgs).toContain('25');
      expect(spawnedArgs).toContain('--branch');
      expect(spawnedArgs).toContain('develop');
      expect(spawnedArgs.indexOf('--')).toBeGreaterThan(-1);
      expect(spawnedArgs.indexOf('--')).toBeLessThan(spawnedArgs.indexOf('https://github.com/openclaw/openclaw.git'));
      expect(spawnedArgs).toContain('https://github.com/openclaw/openclaw.git');
      expect(result.repoName).toBe('openclaw');
      expect(typeof result.projectPath).toBe('string');
      expect(typeof result.cleanup).toBe('function');
      expect(fs.existsSync(result.projectPath)).toBe(true);

      // Test cleanup
      result.cleanup();
      expect(fs.existsSync(result.projectPath)).toBe(false);
    });
  });
});
