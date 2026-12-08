import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useD3ForceTree, computeNodeRadius } from '@/components/d3/useD3ForceTree';
import type { TechConfig } from '@/config/techIcons';

const mockScan: Record<string, TechConfig> = {
  root: { label: 'my-app', kind: 'folder', color: '#38bdf8', icon: 'folder' },
  'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
  deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
  'react-dom': { label: 'react-dom', kind: 'dep', color: '#61dafb', icon: 'react' },
};

const mockBaseScan: Record<string, TechConfig> = {
  root: { label: 'my-app', kind: 'folder', color: '#38bdf8', icon: 'folder' },
  'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
  deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
  lodash: { label: 'lodash', kind: 'dep', color: '#ef4444', icon: null },
};

const mockDiff = { baseRef: 'v1.0.0', base: mockBaseScan };

describe('computeNodeRadius', () => {
  it('computes classic style radii according to node hierarchy', () => {
    expect(computeNodeRadius('root', 'folder', 5, 'classic')).toBe(16);
    expect(computeNodeRadius('react', 'dep', 0, 'classic')).toBe(8);
    expect(computeNodeRadius('index.ts', 'file', 0, 'classic')).toBe(5);
    const groupRadius = computeNodeRadius('deps', 'group', 9, 'classic');
    expect(groupRadius).toBeGreaterThan(12);
  });

  it('computes deluxe style radii with room for SVG tech icons and plates', () => {
    expect(computeNodeRadius('root', 'folder', 5, 'deluxe')).toBe(32);
    expect(computeNodeRadius('react', 'dep', 0, 'deluxe')).toBe(20);
    expect(computeNodeRadius('index.ts', 'file', 0, 'deluxe')).toBe(14);
    const deluxeGroupRadius = computeNodeRadius('deps', 'group', 4, 'deluxe');
    expect(deluxeGroupRadius).toBeGreaterThan(24);
  });
});

describe('useD3ForceTree', () => {
  it('creates simulation nodes and links from scan data', () => {
    const { result, unmount } = renderHook(() =>
      useD3ForceTree({
        data: mockScan,
        nodeStyle: 'deluxe',
      }),
    );

    expect(result.current.nodes.length).toBe(5);
    expect(result.current.links.length).toBeGreaterThan(0);
    expect(result.current.simulation).not.toBeNull();

    const rootNode = result.current.getNodeById('root');
    expect(rootNode).toBeDefined();
    expect(rootNode?.radius).toBeGreaterThanOrEqual(32);

    unmount();
  });

  it('enforces uniform small radius when proportional sizing is disabled', () => {
    const { result, unmount } = renderHook(() =>
      useD3ForceTree({
        data: mockScan,
        nodeStyle: 'classic',
        proportionalSizing: false,
      }),
    );

    expect(result.current.nodes.length).toBe(5);
    for (const node of result.current.nodes) {
      expect(node.radius).toBe(7);
    }

    unmount();
  });

  it('correctly maps diff states (added, removed, modified)', () => {
    const { result, unmount } = renderHook(() =>
      useD3ForceTree({
        data: mockScan,
        diff: mockDiff,
        nodeStyle: 'classic',
      }),
    );

    // react-dom was added in current scan
    const addedNode = result.current.getNodeById('react-dom');
    expect(addedNode?.diffState).toBe('added');

    // lodash was removed (present only in baseScan, included as ghost)
    const removedNode = result.current.getNodeById('lodash');
    expect(removedNode).toBeDefined();
    expect(removedNode?.diffState).toBe('removed');

    // react is untouched
    const normalNode = result.current.getNodeById('react');
    expect(normalNode?.diffState).toBe('normal');

    unmount();
  });

  it('reheats simulation when reheat() is called', () => {
    const { result, unmount } = renderHook(() =>
      useD3ForceTree({
        data: mockScan,
      }),
    );

    act(() => {
      result.current.reheat();
    });

    expect(result.current.simulation?.alpha()).toBeGreaterThan(0.1);

    unmount();
  });

  it('computes fixed coordinates without force simulation for radial layout', () => {
    const { result, unmount } = renderHook(() =>
      useD3ForceTree({
        data: mockScan,
        d3Layout: 'radial',
        width: 1200,
        height: 800,
      }),
    );

    expect(result.current.nodes.length).toBe(5);
    expect(result.current.links.length).toBeGreaterThan(0);
    expect(result.current.simulation).toBeNull();
    expect(result.current.isSettled).toBe(true);

    for (const node of result.current.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
    }

    // Calling reheat on static layout is a safe no-op
    expect(() => result.current.reheat()).not.toThrow();

    unmount();
  });
});
