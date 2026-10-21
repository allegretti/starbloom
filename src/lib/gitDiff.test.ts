import { describe, expect, it } from 'vitest';
import { diffScans } from './gitDiff';
import type { TechConfig } from '@/config/techIcons';

const n = (label: string): TechConfig => ({ icon: null, color: '#fff', label, kind: 'dep' });

describe('diffScans', () => {
  it('reports added and removed ids by presence', () => {
    const base = { a: n('a'), b: n('b') };
    const current = { b: n('b'), c: n('c') };
    const diff = diffScans(base, current, 'main');
    expect(diff.baseRef).toBe('main');
    expect(Array.from(diff.added)).toEqual(['c']);
    expect(Array.from(diff.removed)).toEqual(['a']);
  });

  it('is empty for identical scans', () => {
    const scan = { a: n('a') };
    const diff = diffScans(scan, { ...scan }, 'x');
    expect(diff.added.size).toBe(0);
    expect(diff.removed.size).toBe(0);
  });

  it('treats everything as added against an empty base', () => {
    const diff = diffScans({}, { a: n('a'), b: n('b') }, 'x');
    expect(Array.from(diff.added).sort()).toEqual(['a', 'b']);
    expect(diff.removed.size).toBe(0);
  });

  it('is not fooled by prototype keys', () => {
    const diff = diffScans({}, { toString: n('t') }, 'x');
    expect(Array.from(diff.added)).toEqual(['toString']);
  });

  it('reports modified nodes when hash or version differs', () => {
    const base: Record<string, TechConfig> = {
      pkg: { ...n('pkg'), version: '1.0.0' },
      file: { ...n('file'), hash: 'sha1' },
      same: { ...n('same'), version: '2.0.0', hash: 'shaX' },
    };
    const current: Record<string, TechConfig> = {
      pkg: { ...n('pkg'), version: '1.1.0' },
      file: { ...n('file'), hash: 'sha2' },
      same: { ...n('same'), version: '2.0.0', hash: 'shaX' },
    };
    const diff = diffScans(base, current, 'main');
    expect(Array.from(diff.modified).sort()).toEqual(['file', 'pkg']);
    expect(diff.added.size).toBe(0);
    expect(diff.removed.size).toBe(0);
  });
});
