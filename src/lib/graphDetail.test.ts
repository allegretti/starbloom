import { describe, expect, it } from 'vitest';
import { LARGE_GRAPH_NODE_THRESHOLD, resolveGraphDetail } from './graphDetail';

const base = { lodMode: 'off' as const, virtualizeLabels: false, largeGraphMode: true };

describe('resolveGraphDetail', () => {
  it('keeps small graphs fully detailed', () => {
    expect(resolveGraphDetail(base, LARGE_GRAPH_NODE_THRESHOLD - 1)).toEqual({
      lodMode: 'off',
      virtualizeLabels: false,
      largeGraphActive: false,
    });
  });

  it('switches to distance LOD and lazy labels from the threshold onwards', () => {
    expect(resolveGraphDetail(base, LARGE_GRAPH_NODE_THRESHOLD)).toEqual({
      lodMode: 'balanced',
      virtualizeLabels: true,
      largeGraphActive: true,
    });
  });

  it('does nothing when large graph mode is disabled', () => {
    expect(resolveGraphDetail({ ...base, largeGraphMode: false }, 5000)).toEqual({
      lodMode: 'off',
      virtualizeLabels: false,
      largeGraphActive: false,
    });
  });

  it('never downgrades an explicit user choice', () => {
    expect(resolveGraphDetail({ ...base, lodMode: 'aggressive', virtualizeLabels: true }, 5000)).toEqual({
      lodMode: 'aggressive',
      virtualizeLabels: true,
      largeGraphActive: true,
    });
  });

  it('keeps an explicit lod mode on small graphs', () => {
    expect(resolveGraphDetail({ ...base, lodMode: 'balanced' }, 10)).toEqual({
      lodMode: 'balanced',
      virtualizeLabels: false,
      largeGraphActive: false,
    });
  });
});
