import { StrictMode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

  it('does not clamp positions to box bounds when boxContained is false (default)', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root', fixed: true }],
      ['node-out', { id: 'node-out', label: 'node-out' }],
    ]);
    const links: ForceLink[] = [];

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        repulsionStrength: 0,
        centerForce: 0,
        yCenterForce: 0,
        boxContained: false,
      }),
    );

    // Place a node far outside standard bounds (e.g. x = 250)
    result.current.positions.get('node-out')!.set(250, 50, 200);

    act(() => {
      result.current.update(0.016);
    });

    // Node is free to remain in expansive space and is not clamped
    expect(result.current.positions.get('node-out')!.x).toBeGreaterThanOrEqual(240);
    expect(result.current.positions.get('node-out')!.z).toBeGreaterThanOrEqual(190);
  });

  it('confines positions to boxSize bounds when boxContained is true', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root', fixed: true }],
      ['node-clamped', { id: 'node-clamped', label: 'node-clamped' }],
    ]);
    const links: ForceLink[] = [];

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        repulsionStrength: 0,
        centerForce: 0,
        yCenterForce: 0,
        boxContained: true,
        boxSize: 80,
      }),
    );

    // Try placing a node beyond the box boundary of 80
    result.current.positions.get('node-clamped')!.set(150, 100, 150);

    act(() => {
      result.current.update(0.016);
    });

    // Node must be clamped within boxSize
    expect(result.current.positions.get('node-clamped')!.x).toBeLessThanOrEqual(80);
    expect(result.current.positions.get('node-clamped')!.z).toBeLessThanOrEqual(80);
    expect(result.current.positions.get('node-clamped')!.y).toBeLessThanOrEqual(80 * 0.75);
  });

  it('stabilizes high-degree parent nodes with virtual inertia to avoid violent twitching', () => {
    // 1 parent connected to 8 children
    const nodes = new Map<string, ForceNodeData>([['parent', { id: 'parent', label: 'parent' }]]);
    const links: ForceLink[] = [];
    for (let i = 1; i <= 8; i++) {
      nodes.set(`child-${i}`, { id: `child-${i}`, label: `child-${i}`, parentId: 'parent' });
      links.push({ source: 'parent', target: `child-${i}` });
    }

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        repulsionStrength: 10,
        springStrength: 0.5,
        springRestLength: 5,
      }),
    );

    // Run layout updates
    act(() => {
      for (let f = 0; f < 120; f++) {
        result.current.update(0.016);
      }
    });

    const parentVel = result.current.velocities.get('parent')!;
    // High-degree parent with virtual mass should stay stable and not oscillate violently
    expect(parentVel.length()).toBeLessThan(0.15);
  });

  it('locks settled velocities when children reach their equilibrium positions', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['parent', { id: 'parent', label: 'parent' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'parent' }],
      ['child-2', { id: 'child-2', label: 'child-2', parentId: 'parent' }],
    ]);
    const links: ForceLink[] = [
      { source: 'parent', target: 'child-1' },
      { source: 'parent', target: 'child-2' },
    ];

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        repulsionStrength: 5,
        springStrength: 0.3,
        damping: 0.85,
      }),
    );

    // Simulate 120 frames of settling
    act(() => {
      for (let f = 0; f < 120; f++) {
        result.current.update(0.016);
      }
    });

    const parentVel = result.current.velocities.get('parent')!;
    const c1Vel = result.current.velocities.get('child-1')!;
    const c2Vel = result.current.velocities.get('child-2')!;

    // Once children and parent settle, velocities lock to 0
    expect(parentVel.length()).toBeLessThan(0.02);
    expect(c1Vel.length()).toBeLessThan(0.02);
    expect(c2Vel.length()).toBeLessThan(0.02);
  });

  it('pre-warms positions off-screen and sleeps clusters early when fastPhysics is enabled', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'root' }],
      ['child-2', { id: 'child-2', label: 'child-2', parentId: 'root' }],
      ['child-3', { id: 'child-3', label: 'child-3', parentId: 'root' }],
    ]);
    const links: ForceLink[] = [
      { source: 'root', target: 'child-1' },
      { source: 'root', target: 'child-2' },
      { source: 'root', target: 'child-3' },
    ];

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        fastPhysics: true,
        repulsionStrength: 5,
        springStrength: 0.3,
        damping: 0.85,
      }),
    );

    const rootPos = result.current.positions.get('root')!;
    const c1Pos = result.current.positions.get('child-1')!;
    // Pre-warming separates child-1 from root before the very first frame
    expect(c1Pos.distanceTo(rootPos)).toBeGreaterThan(0.5);

    act(() => {
      for (let f = 0; f < 60; f++) {
        result.current.update(0.016);
      }
    });

    expect(result.current.velocities.get('child-1')!.length()).toBeLessThan(0.05);
  });

  it('pre-settles and freezes immediately when stableLayout and freezeInitialLayout are true', () => {
    const nodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'root' }],
      ['child-2', { id: 'child-2', label: 'child-2', parentId: 'root' }],
      ['child-3', { id: 'child-3', label: 'child-3', parentId: 'root' }],
    ]);
    const links: ForceLink[] = [
      { source: 'root', target: 'child-1' },
      { source: 'root', target: 'child-2' },
      { source: 'root', target: 'child-3' },
    ];

    const { result } = renderHook(() =>
      useForceLayout(nodes, links, {
        stableLayout: true,
        freezeInitialLayout: true,
      }),
    );

    expect(result.current.isFrozen()).toBe(true);
    const snap = result.current.positions.get('child-1')!.clone();
    expect(snap.distanceTo(result.current.positions.get('root')!)).toBeGreaterThan(0.5);
    expect(result.current.velocities.get('child-1')!.length()).toBe(0);

    act(() => {
      result.current.update(0.016);
    });
    expect(result.current.positions.get('child-1')!.distanceTo(snap)).toBe(0);
  });

  it('clears old positions and pre-settles off-screen when layoutResetKey increments with freezeInitialLayout', () => {
    const initialNodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'root' }],
    ]);
    const initialLinks: ForceLink[] = [{ source: 'root', target: 'child-1' }];

    const largerNodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'root' }],
      ['child-2', { id: 'child-2', label: 'child-2', parentId: 'root' }],
      ['child-3', { id: 'child-3', label: 'child-3', parentId: 'root' }],
      ['child-4', { id: 'child-4', label: 'child-4', parentId: 'root' }],
    ]);
    const largerLinks: ForceLink[] = [
      { source: 'root', target: 'child-1' },
      { source: 'root', target: 'child-2' },
      { source: 'root', target: 'child-3' },
      { source: 'root', target: 'child-4' },
    ];

    const { result, rerender } = renderHook(
      ({ nodes, links, freezeInitialLayout, layoutResetKey }) =>
        useForceLayout(nodes, links, {
          stableLayout: true,
          freezeInitialLayout,
          layoutResetKey,
        }),
      {
        initialProps: {
          nodes: initialNodes,
          links: initialLinks,
          freezeInitialLayout: false,
          layoutResetKey: 0,
        },
      },
    );

    const oldRootPos = result.current.positions.get('root')!;
    oldRootPos.set(99, 0, 0);

    // Switch to filtered mid-history window with layoutResetKey incremented
    rerender({
      nodes: largerNodes,
      links: largerLinks,
      freezeInitialLayout: true,
      layoutResetKey: 1,
    });

    expect(result.current.isFrozen()).toBe(true);
    // Old drifted position was reset and new nodes pre-warmed to equilibrium around centered root
    expect(result.current.positions.get('root')!.x).toBeLessThan(20);
    expect(result.current.positions.get('child-4')!.distanceTo(result.current.positions.get('root')!)).toBeGreaterThan(
      0.5,
    );
    expect(result.current.velocities.get('child-4')!.length()).toBe(0);

    // Even if OrbitControls interaction wakes physics (unfreeze), settled nodes stay put (no bloom)
    const beforeWake = new Map<string, THREE.Vector3>();
    result.current.positions.forEach((pos, id) => beforeWake.set(id, pos.clone()));
    act(() => {
      result.current.unfreeze();
      for (let f = 0; f < 10; f++) {
        result.current.update(0.016);
      }
    });
    let maxDrift = 0;
    result.current.positions.forEach((pos, id) => {
      const prev = beforeWake.get(id)!;
      maxDrift = Math.max(maxDrift, pos.distanceTo(prev));
    });
    expect(maxDrift).toBeLessThan(0.5);
  });

  it('completes asynchronous off-screen settling under React StrictMode for > 64 nodes', async () => {
    vi.useFakeTimers();
    try {
      const nodes = new Map<string, ForceNodeData>([['root', { id: 'root', label: 'root' }]]);
      const links: ForceLink[] = [];
      for (let i = 1; i <= 79; i++) {
        const id = `node-${i}`;
        nodes.set(id, { id, label: id, parentId: 'root' });
        links.push({ source: 'root', target: id });
      }

      const { result } = renderHook(
        () =>
          useForceLayout(nodes, links, {
            stableLayout: true,
            freezeInitialLayout: true,
            layoutResetKey: 1,
          }),
        { wrapper: StrictMode },
      );

      expect(result.current.isSettling).toBe(true);
      expect(result.current.isFrozen()).toBe(true);

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(result.current.isSettling).toBe(false);
      expect(result.current.isFrozen()).toBe(true);
      expect(result.current.settledVersion).toBeGreaterThanOrEqual(1);
      expect(result.current.settledResetKey).toBe(1);

      const rootPos = result.current.positions.get('root')!;
      let totalDist = 0;
      for (let i = 1; i <= 79; i++) {
        totalDist += result.current.positions.get(`node-${i}`)!.distanceTo(rootPos);
      }
      expect(totalDist / 79).toBeGreaterThan(8);
      expect(result.current.velocities.get('node-1')!.length()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps surviving settled positions and unfreezes when a subsequent commit adds nodes', () => {
    const baseNodes = new Map<string, ForceNodeData>([
      ['root', { id: 'root', label: 'root' }],
      ['child-1', { id: 'child-1', label: 'child-1', parentId: 'root' }],
      ['child-2', { id: 'child-2', label: 'child-2', parentId: 'root' }],
    ]);
    const baseLinks: ForceLink[] = [
      { source: 'root', target: 'child-1' },
      { source: 'root', target: 'child-2' },
    ];

    const nextNodes = new Map<string, ForceNodeData>(baseNodes);
    nextNodes.set('child-3', { id: 'child-3', label: 'child-3', parentId: 'root' });
    const nextLinks: ForceLink[] = [...baseLinks, { source: 'root', target: 'child-3' }];

    const { result, rerender } = renderHook(
      ({ nodes, links, freezeInitialLayout, layoutResetKey }) =>
        useForceLayout(nodes, links, {
          stableLayout: true,
          freezeInitialLayout,
          layoutResetKey,
        }),
      {
        initialProps: {
          nodes: baseNodes,
          links: baseLinks,
          freezeInitialLayout: true,
          layoutResetKey: 1,
        },
      },
    );

    expect(result.current.isFrozen()).toBe(true);
    const child1Snap = result.current.positions.get('child-1')!.clone();

    rerender({
      nodes: nextNodes,
      links: nextLinks,
      freezeInitialLayout: false,
      layoutResetKey: 1,
    });

    expect(result.current.isFrozen()).toBe(false);
    expect(result.current.positions.get('child-1')!.distanceTo(child1Snap)).toBe(0);
  });
});
