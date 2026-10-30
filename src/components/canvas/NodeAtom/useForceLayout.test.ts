import { renderHook, act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useForceLayout, ForceNodeData, ForceLink } from './useForceLayout';

describe('useForceLayout blooming & sprouting', () => {
  it('spawns child node at parent position and pins until active', () => {
    const parentNode: ForceNodeData = { id: 'root', label: 'root' };
    const childNode: ForceNodeData = { id: 'child-1', label: 'child-1', parentId: 'root' };

    const nodes = new Map<string, ForceNodeData>([
      ['root', parentNode],
      ['child-1', childNode],
    ]);
    const links: ForceLink[] = [{ source: 'root', target: 'child-1' }];

    // Initially, only 'root' is active
    let activeIds = new Set<string>(['root']);

    const { result, rerender } = renderHook(
      ({ active }) =>
        useForceLayout(nodes, links, {
          activeIds: active,
        }),
      {
        initialProps: { active: activeIds },
      },
    );

    const rootPos = result.current.positions.get('root')!;
    const childPos = result.current.positions.get('child-1')!;

    expect(rootPos).toBeDefined();
    expect(childPos).toBeDefined();

    // Child is seeded right at the parent's position (within jitter 0.05)
    expect(Math.abs(childPos.x - rootPos.x)).toBeLessThanOrEqual(0.06);
    expect(Math.abs(childPos.y - rootPos.y)).toBeLessThanOrEqual(0.06);
    expect(Math.abs(childPos.z - rootPos.z)).toBeLessThanOrEqual(0.06);

    // Run layout updates while child is inactive
    act(() => {
      // Simulate parent moving
      rootPos.set(10, 5, 2);
      result.current.update(0.016);
    });

    // Unrevealed child remains pinned to parent's new position with 0 velocity
    const childVel = result.current.velocities.get('child-1')!;
    expect(childVel.length()).toBe(0);
    expect(Math.abs(childPos.x - 10)).toBeLessThanOrEqual(0.06);
    expect(Math.abs(childPos.y - 5)).toBeLessThanOrEqual(0.06);
    expect(Math.abs(childPos.z - 2)).toBeLessThanOrEqual(0.06);

    // Now reveal/activate the child node
    activeIds = new Set<string>(['root', 'child-1']);
    rerender({ active: activeIds });

    act(() => {
      result.current.update(0.016);
    });

    // Child has now sprouted with an outward burst velocity
    expect(childVel.length()).toBeGreaterThan(0);
  });

  it('respects calibrated sproutStrength for bloom impulse velocity', () => {
    const parentNode: ForceNodeData = { id: 'root', label: 'root' };
    const childNode: ForceNodeData = { id: 'child-1', label: 'child-1', parentId: 'root' };

    const nodes = new Map<string, ForceNodeData>([
      ['root', parentNode],
      ['child-1', childNode],
    ]);
    const links: ForceLink[] = [{ source: 'root', target: 'child-1' }];

    const { result, rerender } = renderHook(
      ({ active }) =>
        useForceLayout(nodes, links, {
          activeIds: active,
          sproutStrength: 2.5,
        }),
      {
        initialProps: { active: new Set<string>(['root']) },
      },
    );

    rerender({ active: new Set<string>(['root', 'child-1']) });
    act(() => {
      result.current.update(0.016);
    });

    const childVel = result.current.velocities.get('child-1')!;
    expect(childVel.length()).toBeGreaterThan(1.5);
  });

  it('scales explicit link restLength and stiffness proportionally when spring settings change', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root', fixed: true }],
      ['child', { id: 'child', label: 'child', parentId: 'root' }],
    ]);
    const links: ForceLink[] = [{ source: 'root', target: 'child', restLength: 8, stiffness: 0.3 }];

    const { result: shortResult } = renderHook(() =>
      useForceLayout(nodes, links, {
        repulsionStrength: 0,
        centerForce: 0,
        yCenterForce: 0,
        springRestLength: 2.5, // 0.5x multiplier => effective restLen = 4
        springStrength: 1.0, // 2.0x multiplier => effective stiff = 0.6
      }),
    );

    shortResult.current.positions.get('root')!.set(0, 0, 0);
    shortResult.current.positions.get('child')!.set(8, 0, 0);

    act(() => {
      shortResult.current.update(0.016);
    });

    // At x=8, with base restLength=8, previously force was 0! Now effective restLen=4 pulls child inward (< 8).
    expect(shortResult.current.positions.get('child')!.x).toBeLessThan(8);
  });
});
