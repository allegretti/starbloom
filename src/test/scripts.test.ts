import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isSameOriginRequest, isJsonRequest, isVideoUploadRequest } from '../../server/requestGuard.mjs';
import { isIgnoredPath, parseGitignore, toRegex } from '../../scripts/gitignore.mjs';
import {
  CONFIG_FILE_PATTERNS,
  LOCKFILE_PATTERNS,
  CONFIG_TECH_ICONS,
  colorsFor,
  techIconFor,
  matchKnownTech,
  isConfigFile,
  detectFolderTech,
} from '../../scripts/configFilePatterns.mjs';
import { buildRootTreeFromGitFiles, getScanDiagnostics, scanProject } from '../../scripts/scanProject.mjs';
import { readBlobsBatch } from '../../server/git.mjs';

describe('requestGuard', () => {
  it('accepts JSON content types only', () => {
    expect(isJsonRequest({ 'content-type': 'application/json' })).toBe(true);
    expect(isJsonRequest({ 'content-type': 'Application/JSON; charset=utf-8' })).toBe(true);
    expect(isJsonRequest({ 'content-type': 'text/plain' })).toBe(false);
    expect(isJsonRequest({ 'content-type': 'application/x-www-form-urlencoded' })).toBe(false);
    expect(isJsonRequest({})).toBe(false);
  });

  it('rejects cross-site fetch metadata', () => {
    expect(isSameOriginRequest({ 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(isSameOriginRequest({ 'sec-fetch-site': 'same-site' })).toBe(false);
    expect(isSameOriginRequest({ 'sec-fetch-site': 'same-origin' })).toBe(true);
    expect(isSameOriginRequest({ 'sec-fetch-site': 'none' })).toBe(true);
  });

  it('checks Origin against Host when present', () => {
    expect(isSameOriginRequest({})).toBe(true);
    expect(isSameOriginRequest({ origin: 'http://localhost:3000', host: 'localhost:3000' })).toBe(true);
    expect(isSameOriginRequest({ origin: 'https://evil.example', host: 'localhost:3000' })).toBe(false);
    expect(isSameOriginRequest({ origin: 'not a url', host: 'localhost:3000' })).toBe(false);
  });

  it('accepts video uploads and raw binary bodies only', () => {
    expect(isVideoUploadRequest({ 'content-type': 'video/webm' })).toBe(true);
    expect(isVideoUploadRequest({ 'content-type': 'video/webm;codecs=vp9' })).toBe(true);
    expect(isVideoUploadRequest({ 'content-type': 'application/octet-stream' })).toBe(true);
    expect(isVideoUploadRequest({})).toBe(true);
    expect(isVideoUploadRequest({ 'content-type': 'text/plain' })).toBe(false);
    expect(isVideoUploadRequest({ 'content-type': 'application/x-www-form-urlencoded' })).toBe(false);
  });
});

describe('gitignore', () => {
  it('parseGitignore drops comments and blanks', () => {
    expect(parseGitignore('# c\n\nnode_modules\n  .next  \n')).toEqual(['node_modules', '.next']);
  });

  it('toRegex escapes dots and expands *', () => {
    expect(toRegex('*.log').test('a.log')).toBe(true);
    expect(toRegex('*.log').test('a-log')).toBe(false);
  });

  it('matches basenames and ancestor segments', () => {
    const p = ['node_modules', '*.log'];
    expect(isIgnoredPath('node_modules', p)).toBe(true);
    expect(isIgnoredPath('src/node_modules/x.js', p)).toBe(true);
    expect(isIgnoredPath('logs/app.log', p)).toBe(true);
    expect(isIgnoredPath('src/index.ts', p)).toBe(false);
  });

  it('matches patterns with a slash against the root-relative path', () => {
    expect(isIgnoredPath('docs/build', ['/docs/build/'])).toBe(true);
    expect(isIgnoredPath('other/docs/build', ['docs/build'])).toBe(false);
  });

  it('ignores negations', () => {
    expect(isIgnoredPath('keep.log', ['!keep.log'])).toBe(false);
  });
});

describe('configFilePatterns', () => {
  it('has unique patterns', () => {
    expect(new Set(CONFIG_FILE_PATTERNS).size).toBe(CONFIG_FILE_PATTERNS.length);
  });

  it('every dedicated tech icon belongs to a known pattern', () => {
    for (const pattern of Object.keys(CONFIG_TECH_ICONS)) {
      expect(CONFIG_FILE_PATTERNS).toContain(pattern);
    }
  });

  it('techIconFor returns the icon or null', () => {
    expect(techIconFor('jest.config.js')).toBe('jest');
    expect(techIconFor('.npmrc')).toBeNull();
  });

  it('colorsFor returns a pair, with a fallback', () => {
    expect(colorsFor('tsconfig.json')).toEqual({ color: '#3178C6', textBgColor: '#245A94' });
    expect(colorsFor('yarn.lock')).toEqual({ color: '#2C8EBB', textBgColor: '#1F6A8A' });
    expect(colorsFor('.nvmrc')).toEqual({ color: '#388E3C', textBgColor: '#2E7D32' });
    expect(colorsFor('unknown.cfg')).toEqual({ color: '#9AA7B8', textBgColor: '#6E7A8A' });
  });

  it('LOCKFILE_PATTERNS are isolated and excluded from CONFIG_FILE_PATTERNS', () => {
    expect(LOCKFILE_PATTERNS).toContain('yarn.lock');
    expect(LOCKFILE_PATTERNS).toContain('package-lock.json');
    expect(LOCKFILE_PATTERNS).toContain('pnpm-lock.yaml');
    expect(LOCKFILE_PATTERNS).toContain('bun.lockb');
    expect(LOCKFILE_PATTERNS).toContain('uv.lock');
    for (const lockfile of LOCKFILE_PATTERNS) {
      expect(CONFIG_FILE_PATTERNS).not.toContain(lockfile);
    }
  });

  it('includes runtime and version manager configs in CONFIG_FILE_PATTERNS', () => {
    expect(CONFIG_FILE_PATTERNS).toContain('.nvmrc');
    expect(CONFIG_FILE_PATTERNS).toContain('.node-version');
    expect(CONFIG_FILE_PATTERNS).toContain('.tool-versions');
  });

  it('identifies next-env.d.ts as config with Next.js styling', () => {
    expect(isConfigFile('next-env.d.ts')).toBe(true);
    expect(isConfigFile('.next-env.d.ts')).toBe(true);
    expect(techIconFor('next-env.d.ts')).toBe('next');
    expect(colorsFor('next-env.d.ts')).toEqual({ color: '#FFFFFF', textBgColor: '#333333' });
  });

  it('matchKnownTech matches technologies from filename tokens and prefixes', () => {
    expect(matchKnownTech('next-env.d.ts')?.icon).toBe('next');
    expect(matchKnownTech('.next-env.d.ts')?.icon).toBe('next');
    expect(matchKnownTech('.eslintrc')?.icon).toBe('eslint');
    expect(matchKnownTech('tsconfig.json')?.icon).toBe('typescript');
    expect(matchKnownTech('tailwind.config.js')?.color).toBe('#38B2AC');
    expect(matchKnownTech('.something_unknown')).toBeNull();
    expect(matchKnownTech('README.md')).toBeNull();
  });
});

describe('detectFolderTech', () => {
  it('detects Next.js for pages and app folders', () => {
    expect(detectFolderTech('pages', ['index.tsx']).icon).toBe('next');
    expect(detectFolderTech('src/pages/api', ['scan.ts']).icon).toBe('next');
    expect(detectFolderTech('app', ['layout.tsx']).icon).toBe('next');
  });

  it('detects scripts for scripts and bin folders', () => {
    expect(detectFolderTech('scripts', ['build.mjs']).icon).toBe('scripts');
    expect(detectFolderTech('bin', ['cli.mjs']).icon).toBe('scripts');
  });

  it('detects jest for testing folders or test files', () => {
    expect(detectFolderTech('test', ['app.test.ts']).icon).toBe('jest');
    expect(detectFolderTech('__tests__', ['index.ts']).icon).toBe('jest');
  });

  it('detects styled for styles folders', () => {
    expect(detectFolderTech('styles', ['theme.ts']).icon).toBe('styled');
    expect(detectFolderTech('src/css', ['global.css']).icon).toBe('styled');
  });

  it('detects react for folders containing .tsx or .jsx files', () => {
    expect(detectFolderTech('src/components', ['Button.tsx', 'index.ts']).icon).toBe('react');
    expect(detectFolderTech('src/components/canvas', ['Scene.tsx']).icon).toBe('react');
  });

  it('detects typescript for folders containing pure .ts files', () => {
    expect(detectFolderTech('src/lib', ['treeGraph.ts', 'gitDiff.ts']).icon).toBe('typescript');
  });

  it('detects javascript for folders containing .js or .mjs files', () => {
    expect(detectFolderTech('server', ['git.mjs', 'index.mjs']).icon).toBe('javascript');
  });

  it('falls back to folder icon for generic folders', () => {
    expect(detectFolderTech('docs', ['README.md', 'SPEC.md']).icon).toBe('folder');
    expect(detectFolderTech('public', ['favicon.ico']).icon).toBe('folder');
  });
});

describe('buildRootTreeFromGitFiles', () => {
  it('builds folders, nested folders and files', () => {
    const tree = buildRootTreeFromGitFiles(['README.md', 'src/index.ts', 'src/lib/a.ts']);
    expect(tree['README.md']).toMatchObject({ kind: 'file', label: 'README.md' });
    expect(tree['src']).toMatchObject({ kind: 'folder', scale: 0.8 });
    expect(tree['src/lib']).toMatchObject({ kind: 'folder', scale: 0.6, icon: 'typescript' });
    expect(tree['src/lib/a.ts']).toMatchObject({ kind: 'file', label: 'a.ts' });
  });

  it('hides unrecognized dotfiles at root level and within folders', () => {
    const tree = buildRootTreeFromGitFiles(['.hidden', '.cache', '.github/ci.yml', 'README.md']);
    expect(Object.keys(tree)).not.toContain('.hidden');
    expect(Object.keys(tree)).not.toContain('.cache');
    expect(Object.keys(tree)).not.toContain('.github');
    expect(Object.keys(tree)).not.toContain('.github/ci.yml');
    expect(Object.keys(tree)).toContain('README.md');
  });

  it('excludes package.json by basename at any depth', () => {
    const tree = buildRootTreeFromGitFiles([
      'package.json',
      'packages/a/package.json',
      'docs/PACKAGE_JSON_ICON_DESIGN.md',
      'docs/keep.md',
    ]);
    expect(Object.keys(tree)).not.toContain('package.json');
    expect(Object.keys(tree)).not.toContain('packages/a/package.json');
    expect(Object.keys(tree)).not.toContain('docs/PACKAGE_JSON_ICON_DESIGN.md');
    expect(Object.keys(tree)).toContain('docs/keep.md');
  });

  // Spawning this script via execFileSync from Vitest's worker thread makes
  // spawnSync wait for the stdout pipe's EOF and time out on macOS, even though
  // the audit itself printed "Security Audit Passed". The dedicated
  // `yarn verify:security` CI step already runs this exact script directly,
  // so skip the redundant child-process invocation on macOS.
  const isMacOs = process.platform === 'darwin';

  it.skipIf(isMacOs)('runs auditSecrets without detecting any secret leaks', async () => {
    const { execFileSync } = await import('node:child_process');
    const output = execFileSync('node', ['scripts/auditSecrets.mjs'], {
      encoding: 'utf8',
      // execFileSync has no timeout by default: on a stalled CI runner this
      // test would block forever. Fail fast instead.
      timeout: 60_000,
    });
    expect(output).toContain('Security Audit Passed');
  });
});

describe('readBlobsBatch', () => {
  it('reads multiple blobs from one cat-file batch', async () => {
    const { execFileSync } = await import('node:child_process');
    const root = mkdtempSync(join(tmpdir(), 'starbloom-blobs-'));
    const git = (args: string[]) =>
      execFileSync('git', ['-C', root, '-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });

    writeFileSync(join(root, 'a.txt'), 'hello\n');
    writeFileSync(join(root, 'b.txt'), 'world\n');
    git(['init', '--quiet']);
    git(['add', '-A']);
    git(['commit', '--quiet', '-m', 'first']);

    const list = git(['ls-tree', '-r', 'HEAD'])
      .trim()
      .split('\n')
      .map((line) => {
        const [meta, path] = line.split('\t');
        return { path: path ?? '', sha: meta?.split(/\s+/)[2] ?? '' };
      });

    const blobs = await readBlobsBatch(root, list);
    expect(blobs.get('a.txt')).toBe('hello\n');
    expect(blobs.get('b.txt')).toBe('world\n');

    rmSync(root, { recursive: true, force: true });
  });
});

describe('scanProject at a git ref', () => {
  it('recognizes uv.lock in the worktree and at a git ref', async () => {
    const { execFileSync } = await import('node:child_process');
    const root = mkdtempSync(join(tmpdir(), 'starbloom-uv-'));
    const git = (args: string[]) =>
      execFileSync('git', ['-C', root, '-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });
    try {
      writeFileSync(join(root, 'uv.lock'), 'version = 1\n');
      git(['init', '--quiet']);
      git(['add', 'uv.lock']);
      git(['commit', '--quiet', '-m', 'fixture']);
      for (const ref of [undefined, 'HEAD']) {
        const data = await scanProject(root, ref);
        expect(data['uv.lock']).toMatchObject({ icon: 'uv', label: 'uv.lock', kind: 'file' });
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('recognizes mise.toml, .mise.toml, and .zed/settings.json in the worktree and at a git ref', async () => {
    const { execFileSync } = await import('node:child_process');
    const root = mkdtempSync(join(tmpdir(), 'starbloom-mise-zed-'));
    const git = (args: string[]) =>
      execFileSync('git', ['-C', root, '-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });
    try {
      mkdirSync(join(root, '.zed'), { recursive: true });
      writeFileSync(join(root, 'mise.toml'), '[tools]\nnode = "22"\n');
      writeFileSync(join(root, '.mise.toml'), '[env]\nFOO = "bar"\n');
      writeFileSync(join(root, '.zed', 'settings.json'), '{}\n');
      git(['init', '--quiet']);
      git(['add', 'mise.toml', '.mise.toml', '.zed/settings.json']);
      git(['commit', '--quiet', '-m', 'fixture']);
      for (const ref of [undefined, 'HEAD']) {
        const data = await scanProject(root, ref);
        expect(data['mise.toml']).toMatchObject({ icon: 'mise', label: 'mise.toml', kind: 'config', badge: 'configs' });
        expect(data['.mise.toml']).toMatchObject({
          icon: 'mise',
          label: '.mise.toml',
          kind: 'config',
          badge: 'configs',
        });
        expect(data['.zed/settings.json']).toMatchObject({
          icon: 'zed',
          label: '.zed/settings.json',
          kind: 'config',
          badge: 'configs',
        });
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('reads every blob with one cat-file batch instead of one git show per file', async () => {
    const { execFileSync } = await import('node:child_process');
    const root = mkdtempSync(join(tmpdir(), 'starbloom-scan-ref-'));
    const git = (args: string[]) =>
      execFileSync('git', ['-C', root, '-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });

    mkdirSync(join(root, 'src'), { recursive: true });
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', dependencies: {} }));
    writeFileSync(join(root, 'src', 'index.ts'), "import { helper } from './helper';\nconsole.log(helper);\n");
    writeFileSync(join(root, 'src', 'helper.ts'), 'export const helper = 1;\n');

    git(['init', '--quiet']);
    git(['add', '-A']);
    git(['commit', '--quiet', '-m', 'first']);

    const traceFile = join(root, 'git-trace.json');
    const data = await (async () => {
      process.env['GIT_TRACE2_EVENT'] = traceFile;
      try {
        return await scanProject(root, 'HEAD');
      } finally {
        delete process.env['GIT_TRACE2_EVENT'];
      }
    })();

    expect(data['src/index.ts']?.imports).toEqual(['src/helper.ts']);

    const argv = Array.from(readFileSync(traceFile, 'utf8').matchAll(/"argv":\[([^\]]*)\]/g), (m) => m[1]);
    // simple-git strips ambient GIT_* vars, so the trace only records the
    // batches this module spawns itself: proof the blob read is batched.
    expect(argv.some((args) => args?.includes('"cat-file"') && args.includes('"--batch"'))).toBe(true);
    expect(argv.filter((args) => args?.includes('"show"'))).toHaveLength(0);

    rmSync(root, { recursive: true, force: true });
  });
});

describe('scanProject package labels', () => {
  it('preserves the real package name as label instead of catalog or prettified tech label', async () => {
    const root = mkdtempSync(join(tmpdir(), 'starbloom-scan-labels-'));
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        dependencies: {
          react: '^18.0.0',
          'react-dom': '^18.0.0',
        },
        devDependencies: {
          'eslint-config-next': '^13.0.0',
          '@types/node': '^20.0.0',
        },
      }),
    );
    const data = await scanProject(root);
    expect(data['eslint-config-next']?.label).toBe('eslint-config-next');
    expect(data['react']?.label).toBe('react');
    expect(data['react-dom']?.label).toBe('react-dom');
    expect(data['@types/node']?.label).toBe('@types/node');
    // Also verify icons/colors are still assigned properly
    expect(data['eslint-config-next']?.icon).toBe('eslint');
    expect(data['react']?.icon).toBe('react');
    rmSync(root, { recursive: true, force: true });
  });

  it('attaches scan diagnostics without turning them into a tree node', async () => {
    const root = mkdtempSync(join(tmpdir(), 'starbloom-scan-diagnostics-'));
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'diagnostics-fixture' }));

    const data = await scanProject(root);
    expect(getScanDiagnostics(data)).toEqual({
      unreadFiles: [],
      unreadFileCount: 0,
      error: null,
    });
    expect(Object.keys(data)).not.toContain('diagnostics');

    rmSync(root, { recursive: true, force: true });
  });

  it('scans non-Node projects without package.json and omits empty Node group nodes', async () => {
    const root = mkdtempSync(join(tmpdir(), 'starbloom-scan-non-node-'));
    writeFileSync(join(root, 'main.py'), 'print("hello")\n');
    writeFileSync(join(root, 'README.md'), '# Demo\n');

    const data = await scanProject(root);
    expect(data['root']).toBeDefined();
    expect(data['main.py']).toBeDefined();
    expect(data['README.md']).toBeDefined();
    expect(data['package.json']).toBeUndefined();
    expect(data['deps']).toBeUndefined();
    expect(data['devDeps']).toBeUndefined();
    expect(data['npm-scripts']).toBeUndefined();

    rmSync(root, { recursive: true, force: true });
  });
});
