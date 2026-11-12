import { describe, expect, it } from 'vitest';
import { createScanDeltaTracker, diffNodeMaps } from '../../scripts/scanDelta.mjs';
import { mergeScanDelta } from '@/lib/scanDeltaMerge';
import type { TechConfig } from '@/config/techIcons';

const node = (label: string, extra: Partial<TechConfig> = {}): TechConfig => ({
  icon: null,
  color: '#111111',
  label,
  kind: 'file',
  ...extra,
});

describe('diffNodeMaps', () => {
  it('returns only added and modified nodes plus removed ids', () => {
    const unchanged = node('README.md');
    const edited = node('src/index.ts', { color: '#222222' });

    const base: Record<string, TechConfig> = {
      'README.md': unchanged,
      'src/index.ts': node('src/index.ts'),
      'src/old.ts': node('old.ts'),
    };
    const next: Record<string, TechConfig> = {
      'README.md': node('README.md'),
      'src/index.ts': edited,
      'src/new.ts': node('new.ts'),
    };

    const delta = diffNodeMaps(base, next) as {
      nodes: Record<string, TechConfig>;
      removed: string[];
    };

    expect(Object.keys(delta.nodes).sort()).toEqual(['src/index.ts', 'src/new.ts']);
    expect(delta.nodes['src/index.ts']).toBe(edited);
    expect(delta.removed).toEqual(['src/old.ts']);
  });

  it('returns an empty delta when nothing changed', () => {
    const scan = { a: node('a'), b: node('b') };
    const delta = diffNodeMaps(scan, { a: node('a'), b: node('b') }) as {
      nodes: Record<string, TechConfig>;
      removed: string[];
    };
    expect(delta.nodes).toEqual({});
    expect(delta.removed).toEqual([]);
  });
});

describe('createScanDeltaTracker', () => {
  it('answers with a full scan until the base ref has been seen', () => {
    const tracker = createScanDeltaTracker(4);
    const first = { a: node('a') };

    expect(tracker.delta('base', 'one', first)).toEqual({ full: true });

    // `one` is remembered by the first call, so it can now act as a base.
    const second = { a: node('a'), b: node('b') };
    const delta = tracker.delta('one', 'two', second) as {
      full: false;
      nodes: Record<string, TechConfig>;
      removed: string[];
    };
    expect(delta.full).toBe(false);
    expect(Object.keys(delta.nodes)).toEqual(['b']);
    expect(delta.removed).toEqual([]);
  });

  it('reports removals and evicts old refs beyond the limit', () => {
    const tracker = createScanDeltaTracker(2);
    tracker.remember('a', { x: node('x') });
    tracker.remember('b', { x: node('x'), y: node('y') });
    tracker.remember('c', { z: node('z') });

    const delta = tracker.delta('b', 'c', { x: node('x') }) as {
      full: false;
      nodes: Record<string, TechConfig>;
      removed: string[];
    };
    expect(delta.full).toBe(false);
    expect(delta.removed).toEqual(['y']);

    // 'a' fell out of the 2-entry cache.
    expect(tracker.delta('a', 'd', { x: node('x') })).toEqual({ full: true });
  });
});

describe('mergeScanDelta', () => {
  it('keeps untouched node identities and applies nodes/removals', () => {
    const untouched = node('README.md');
    const replaced = node('src/index.ts', { color: '#333333' });
    const base: Record<string, TechConfig> = {
      'README.md': untouched,
      'src/index.ts': node('src/index.ts'),
      'src/old.ts': node('old.ts'),
    };

    const next = mergeScanDelta(base, { 'src/index.ts': replaced, 'src/new.ts': node('new.ts') }, ['src/old.ts']);

    expect(next['README.md']).toBe(untouched);
    expect(next['src/index.ts']).toBe(replaced);
    expect(next['src/new.ts']).toBeDefined();
    expect(next['src/old.ts']).toBeUndefined();
    // The base map must not be mutated.
    expect(base['src/old.ts']).toBeDefined();
  });
});
