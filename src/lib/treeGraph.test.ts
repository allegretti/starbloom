import { describe, expect, it } from 'vitest';
import {
  buildLinks,
  buildParentMap,
  resolveEffectiveIcons,
  getDiffKeptIds,
  getFolderDescendantIds,
  getCollapsedFolderState,
} from './treeGraph';
import type { TechConfig } from '@/config/techIcons';

const node = (kind: TechConfig['kind'], icon: string | null = null, scale?: number): TechConfig => ({
  icon,
  color: '#fff',
  label: 'x',
  kind,
  ...(scale !== undefined ? { scale } : {}),
});

const base: Record<string, TechConfig> = {
  root: node('group', 'root'),
  'package.json': node('group', 'pkg'),
  deps: node('group', 'deps'),
  devDeps: node('group', 'devdeps'),
  'npm-scripts': node('group', 'scripts'),
  configs: node('group', 'configs'),
};

const parents = (map: Record<string, TechConfig>) => buildParentMap(buildLinks(map));

describe('buildLinks', () => {
  it('attaches configs to root as a sibling of package.json', () => {
    const p = parents(base);
    expect(p.get('configs')).toBe('root');
    expect(p.get('package.json')).toBe('root');
    expect(p.get('deps')).toBe('package.json');
    expect(p.get('devDeps')).toBe('package.json');
    expect(p.get('npm-scripts')).toBe('package.json');
  });

  it('puts @types/* under typescript', () => {
    const p = parents({
      ...base,
      typescript: node('devDep', 'ts'),
      '@types/node': node('devDep'),
    });
    expect(p.get('@types/node')).toBe('typescript');
    expect(p.get('typescript')).toBe('devDeps');
  });

  it('groups same-kind prefix names under the shorter one', () => {
    const p = parents({ ...base, react: node('dep', 'react'), 'react-dom': node('dep') });
    expect(p.get('react-dom')).toBe('react');
    expect(p.get('react')).toBe('deps');
  });

  it('does not group across kinds or config nodes', () => {
    const p = parents({
      ...base,
      react: node('dep'),
      'react-x': node('devDep'),
      tsconfig: node('config'),
      'tsconfig.build': node('config'),
    });
    expect(p.get('react-x')).toBe('devDeps');
    expect(p.get('tsconfig.build')).toBe('configs');
  });

  it('routes scripts, folders and files to their parents', () => {
    const p = parents({
      ...base,
      'script:dev': node('dep'),
      lint: node('dep'),
      src: node('folder'),
      'src/components': node('folder'),
      'README.md': node('file'),
    });
    expect(p.get('script:dev')).toBe('npm-scripts');
    expect(p.get('lint')).toBe('npm-scripts');
    expect(p.get('src')).toBe('root');
    expect(p.get('src/components')).toBe('src');
    expect(p.get('README.md')).toBe('root');
  });

  it('routes nested folders and files in folder clusters', () => {
    const p = parents({
      ...base,
      src: node('folder'),
      'src/components': node('folder'),
      'src/components/canvas': node('folder'),
      'src/components/canvas/Tree.tsx': node('file'),
      'src/lib': node('folder'),
      'src/lib/treeGraph.ts': node('file'),
      'src/deep/orphan/file.ts': node('file'),
    });
    expect(p.get('src')).toBe('root');
    expect(p.get('src/components')).toBe('src');
    expect(p.get('src/components/canvas')).toBe('src/components');
    expect(p.get('src/components/canvas/Tree.tsx')).toBe('src/components/canvas');
    expect(p.get('src/lib')).toBe('src');
    expect(p.get('src/lib/treeGraph.ts')).toBe('src/lib');
    expect(p.get('src/deep/orphan/file.ts')).toBe('src');
  });

  it('routes lockfiles directly to package.json and version configs to configs', () => {
    const p = parents({
      ...base,
      'yarn.lock': node('file'),
      'package-lock.json': node('file'),
      'pnpm-lock.yaml': node('file'),
      'bun.lockb': node('file'),
      '.nvmrc': node('config'),
      '.node-version': node('config'),
      '.tool-versions': node('config'),
      'next-env.d.ts': node('config'),
      '.next-env.d.ts': node('config'),
      'README.md': node('file'),
      LICENSE: node('file'),
    });
    expect(p.get('yarn.lock')).toBe('package.json');
    expect(p.get('package-lock.json')).toBe('package.json');
    expect(p.get('pnpm-lock.yaml')).toBe('package.json');
    expect(p.get('bun.lockb')).toBe('package.json');
    expect(p.get('.nvmrc')).toBe('configs');
    expect(p.get('.node-version')).toBe('configs');
    expect(p.get('.tool-versions')).toBe('configs');
    expect(p.get('next-env.d.ts')).toBe('configs');
    expect(p.get('.next-env.d.ts')).toBe('configs');
    expect(p.get('README.md')).toBe('root');
    expect(p.get('LICENSE')).toBe('root');
  });
});

describe('resolveEffectiveIcons', () => {
  const icons = (map: Record<string, TechConfig>) => resolveEffectiveIcons(parents(map), map);

  it('keeps an own icon', () => {
    expect(icons({ ...base, react: node('dep', 'react') }).get('react')).toBe('react');
  });

  // Explicit parent chains: prefix grouping in buildLinks is flat, so depth is
  // exercised with a hand-built parent map.
  const chain = new Map([
    ['b', 'a'],
    ['c', 'b'],
    ['d', 'c'],
  ]);

  it('inherits from the owner for one generation only', () => {
    const map = { a: node('folder', 'x'), b: node('folder'), c: node('folder'), d: node('folder') };
    const out = resolveEffectiveIcons(chain, map);
    expect(out.get('a')).toBe('x');
    expect(out.get('b')).toBe('x');
    expect(out.get('c')).toBeNull();
    expect(out.get('d')).toBeNull();
  });

  it('resets the depth when a descendant has its own icon', () => {
    const map = { a: node('folder', 'x'), b: node('folder'), c: node('folder', 'y'), d: node('folder') };
    const out = resolveEffectiveIcons(chain, map);
    expect(out.get('c')).toBe('y');
    expect(out.get('d')).toBe('y');
  });

  it('never gives a file an inherited icon', () => {
    const map = { ...base, src: node('folder', 'folder'), 'src/a.ts': node('file', 'ts') };
    expect(icons(map).get('src/a.ts')).toBeNull();
  });

  it('never gives a lockfile an inherited icon even though its parent is package.json', () => {
    const map = { ...base, 'yarn.lock': node('file'), 'package-lock.json': node('file') };
    expect(icons(map).get('yarn.lock')).toBeNull();
    expect(icons(map).get('package-lock.json')).toBeNull();
  });

  it('breaks inheritance at deps/devDeps', () => {
    const map = { ...base, lodash: node('dep'), jest: node('devDep') };
    const out = icons(map);
    expect(out.get('lodash')).toBeNull();
    expect(out.get('jest')).toBeNull();
  });

  it('inherits a folder icon into its direct child folder', () => {
    const map = { ...base, src: node('folder', 'folder'), 'src/components': node('folder') };
    expect(icons(map).get('src/components')).toBe('folder');
  });

  it('inherits custom icon for grouped child packages (three-stdlib, next-pwa) but not for grandchildren or raw-loader', () => {
    const map = {
      ...base,
      three: node('devDep', 'three'),
      'three-stdlib': node('devDep', null),
      'three-stdlib-addon': node('devDep', null),
      next: node('devDep', 'next'),
      'next-pwa': node('devDep', null),
      'raw-loader': node('devDep', null),
    };
    const p = parents(map);
    // Prefix grouping verification
    expect(p.get('three-stdlib')).toBe('three');
    expect(p.get('three-stdlib-addon')).toBe('three-stdlib');
    expect(p.get('next-pwa')).toBe('next');
    expect(p.get('raw-loader')).toBe('devDeps');

    const effective = resolveEffectiveIcons(p, map);
    // Direct child inherits custom icon
    expect(effective.get('three-stdlib')).toBe('three');
    expect(effective.get('next-pwa')).toBe('next');

    // Grandchild (>= 2 generations away) falls back to default atom (null)
    expect(effective.get('three-stdlib-addon')).toBeNull();

    // Sibling under devDeps without parent cluster falls back to default atom (null)
    expect(effective.get('raw-loader')).toBeNull();
  });
});

describe('getDiffKeptIds', () => {
  it('preserves target node and all structural ancestors up to root', () => {
    const parentOf = new Map<string, string>([
      ['src/components/canvas/Tree.tsx', 'src/components/canvas'],
      ['src/components/canvas', 'src/components'],
      ['src/components', 'src'],
      ['src', 'root'],
      ['src/lib/treeGraph.ts', 'src/lib'],
      ['src/lib', 'src'],
    ]);

    const kept = getDiffKeptIds(['src/components/canvas/Tree.tsx'], parentOf);
    expect(Array.from(kept)).toEqual([
      'src/components/canvas/Tree.tsx',
      'src/components/canvas',
      'src/components',
      'src',
      'root',
    ]);
  });

  it('preserves multiple changed branches and their common ancestors', () => {
    const parentOf = new Map<string, string>([
      ['src/components/canvas/Tree.tsx', 'src/components/canvas'],
      ['src/components/canvas', 'src/components'],
      ['src/components', 'src'],
      ['src', 'root'],
      ['react', 'deps'],
      ['deps', 'package.json'],
      ['package.json', 'root'],
    ]);

    const kept = getDiffKeptIds(['src/components/canvas/Tree.tsx', 'react'], parentOf);
    expect(kept.has('src/components/canvas/Tree.tsx')).toBe(true);
    expect(kept.has('src/components/canvas')).toBe(true);
    expect(kept.has('src/components')).toBe(true);
    expect(kept.has('src')).toBe(true);
    expect(kept.has('react')).toBe(true);
    expect(kept.has('deps')).toBe(true);
    expect(kept.has('package.json')).toBe(true);
    expect(kept.has('root')).toBe(true);
    expect(kept.size).toBe(8);
  });

  it('returns empty set when no changed IDs are provided', () => {
    const parentOf = new Map<string, string>([['src', 'root']]);
    const kept = getDiffKeptIds([], parentOf);
    expect(kept.size).toBe(0);
  });
});

describe('getFolderDescendantIds and getCollapsedFolderState', () => {
  const parentOf = new Map<string, string>([
    ['src/components/canvas/Tree.tsx', 'src/components/canvas'],
    ['src/components/canvas', 'src/components'],
    ['src/components', 'src'],
    ['src/index.ts', 'src'],
    ['src', 'root'],
    ['docs/guide.md', 'docs'],
    ['docs', 'root'],
  ]);
  const allIds = [
    'root',
    'src',
    'src/index.ts',
    'src/components',
    'src/components/canvas',
    'src/components/canvas/Tree.tsx',
    'docs',
    'docs/guide.md',
  ];

  it('calculates descendants of a folder', () => {
    const desc = getFolderDescendantIds('src/components', parentOf);
    expect(desc).toEqual(new Set(['src/components/canvas', 'src/components/canvas/Tree.tsx']));
  });

  it('calculates hidden nodes and count when a single folder is collapsed', () => {
    const collapsed = new Set(['src']);
    const { hiddenIds, folderCounts } = getCollapsedFolderState(collapsed, allIds, parentOf);
    expect(folderCounts.get('src')).toBe(4); // src/index.ts, src/components, src/components/canvas, src/components/canvas/Tree.tsx
    expect(hiddenIds.has('src')).toBe(false); // folder itself is visible
    expect(hiddenIds.has('src/index.ts')).toBe(true);
    expect(hiddenIds.has('src/components')).toBe(true);
    expect(hiddenIds.has('src/components/canvas')).toBe(true);
    expect(hiddenIds.has('src/components/canvas/Tree.tsx')).toBe(true);
    expect(hiddenIds.has('docs')).toBe(false);
    expect(hiddenIds.has('docs/guide.md')).toBe(false);
  });

  it('handles nested folder collapses correctly', () => {
    const collapsed = new Set(['src/components']);
    const { hiddenIds, folderCounts } = getCollapsedFolderState(collapsed, allIds, parentOf);
    expect(folderCounts.get('src/components')).toBe(2);
    expect(hiddenIds.has('src')).toBe(false);
    expect(hiddenIds.has('src/index.ts')).toBe(false);
    expect(hiddenIds.has('src/components')).toBe(false);
    expect(hiddenIds.has('src/components/canvas')).toBe(true);
    expect(hiddenIds.has('src/components/canvas/Tree.tsx')).toBe(true);
  });

  it('returns empty when no folders are collapsed', () => {
    const collapsed = new Set<string>();
    const { hiddenIds, folderCounts } = getCollapsedFolderState(collapsed, allIds, parentOf);
    expect(hiddenIds.size).toBe(0);
    expect(folderCounts.size).toBe(0);
  });
});
