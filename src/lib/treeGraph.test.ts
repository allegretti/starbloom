import { describe, expect, it } from 'vitest';
import { buildLinks, buildParentMap, resolveEffectiveIcons } from './treeGraph';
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
});
