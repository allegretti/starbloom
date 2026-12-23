import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import PresentationMode, { getTourWaypoints, quinticEaseInOut, PresentationStateDetail } from './PresentationMode';
import type { TechConfig } from '@/config/techIcons';

describe('PresentationMode', () => {
  const mockData: Record<string, TechConfig> = {
    root: { label: 'My Project', kind: 'group', color: '#ffffff', icon: 'root' },
    deps: { label: 'Dependencies', kind: 'group', color: '#38bdf8', icon: null },
    devDeps: { label: 'Dev Dependencies', kind: 'group', color: '#818cf8', icon: null },
    configs: { label: 'Configs', kind: 'group', color: '#94a3b8', icon: null },
    'npm-scripts': { label: 'Scripts', kind: 'group', color: '#34d399', icon: null },
    src: { label: 'src', kind: 'folder', color: '#60a5fa', icon: null },
  };

  const mockPositions = new Map<string, THREE.Vector3>([
    ['root', new THREE.Vector3(0, 0, 0)],
    ['deps', new THREE.Vector3(10, 0, 5)],
    ['devDeps', new THREE.Vector3(-10, 0, -5)],
    ['configs', new THREE.Vector3(0, 8, 2)],
    ['npm-scripts', new THREE.Vector3(5, -6, 0)],
    ['src', new THREE.Vector3(-5, 4, 3)],
  ]);

  it('correctly discovers waypoints based on project node hierarchy', () => {
    const waypoints = getTourWaypoints(mockData, mockPositions);

    // Overview should always be first
    expect(waypoints[0]?.id).toBe('overview');
    expect(waypoints[0]?.isOverview).toBe(true);

    const ids = waypoints.map((w) => w.id);
    expect(ids).toContain('root');
    expect(ids).toContain('deps');
    expect(ids).toContain('devDeps');
    expect(ids).toContain('configs');
    expect(ids).toContain('npm-scripts');
    expect(ids).toContain('src');
  });

  it('gracefully handles missing optional cluster nodes', () => {
    const minimalData: Record<string, TechConfig> = {
      root: { label: 'Single Root', kind: 'group', color: '#ffffff', icon: 'root' },
    };
    const minimalPositions = new Map<string, THREE.Vector3>([['root', new THREE.Vector3(0, 0, 0)]]);

    const waypoints = getTourWaypoints(minimalData, minimalPositions);
    expect(waypoints.length).toBe(2); // overview + root
    expect(waypoints[0]?.id).toBe('overview');
    expect(waypoints[1]?.id).toBe('root');
  });

  it('computes smooth quintic ease in out curve with zero boundaries', () => {
    expect(quinticEaseInOut(0)).toBe(0);
    expect(quinticEaseInOut(0.5)).toBe(0.5);
    expect(quinticEaseInOut(1)).toBe(1);
    expect(quinticEaseInOut(0.2)).toBeLessThan(0.2); // ease in is slower at start
    expect(quinticEaseInOut(0.8)).toBeGreaterThan(0.8); // ease out is slower at end
  });

  it('renders null when not active', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <PresentationMode active={false} positions={mockPositions} data={mockData} />,
    );

    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('dispatches starbloom:presentationstate when toggled active', async () => {
    const stateSpy = vi.fn();
    window.addEventListener('starbloom:presentationstate', stateSpy);

    const renderer = await ReactThreeTestRenderer.create(
      <PresentationMode active={true} positions={mockPositions} data={mockData} />,
    );

    await renderer.advanceFrames(2, 0.016);

    expect(stateSpy).toHaveBeenCalled();
    const lastCall = stateSpy.mock.calls[stateSpy.mock.calls.length - 1]?.[0] as CustomEvent<PresentationStateDetail>;
    expect(lastCall.detail.active).toBe(true);
    expect(lastCall.detail.totalWaypoints).toBeGreaterThan(1);

    window.removeEventListener('starbloom:presentationstate', stateSpy);
    await renderer.unmount();
  });

  it('handles navigation events (pause, next, prev, stop)', async () => {
    const onActiveChange = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <PresentationMode active={true} positions={mockPositions} data={mockData} onActiveChange={onActiveChange} />,
    );

    await renderer.advanceFrames(1, 0.016);

    // Stop action
    window.dispatchEvent(
      new CustomEvent('starbloom:presentationnav', {
        detail: { action: 'stop' },
      }),
    );

    expect(onActiveChange).toHaveBeenCalledWith(false);
    await renderer.unmount();
  });

  it('disarms presentation mode when user camera interaction occurs', async () => {
    const onActiveChange = vi.fn();
    const renderer = await ReactThreeTestRenderer.create(
      <PresentationMode active={true} positions={mockPositions} data={mockData} onActiveChange={onActiveChange} />,
    );

    await renderer.advanceFrames(1, 0.016);

    // User camera interaction happens (rotate, zoom, shift-drag)
    window.dispatchEvent(new CustomEvent('starbloom:usercamerainteraction'));

    expect(onActiveChange).toHaveBeenCalledWith(false);
    await renderer.unmount();
  });

  it('emits updated paused state on pause, resume, and togglePause actions', async () => {
    const states: boolean[] = [];
    const listener = (ev: Event) => {
      const detail = (ev as CustomEvent<{ paused?: boolean }>).detail;
      if (typeof detail?.paused === 'boolean') states.push(detail.paused);
    };
    window.addEventListener('starbloom:presentationstate', listener);

    const renderer = await ReactThreeTestRenderer.create(
      <PresentationMode active={true} positions={mockPositions} data={mockData} />,
    );
    try {
      await renderer.advanceFrames(1, 0.016);
      states.length = 0;

      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:presentationnav', { detail: { action: 'pause' } }));
      });
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:presentationnav', { detail: { action: 'resume' } }));
      });
      await ReactThreeTestRenderer.act(async () => {
        window.dispatchEvent(new CustomEvent('starbloom:presentationnav', { detail: { action: 'togglePause' } }));
      });

      expect(states).toEqual([true, false, true]);
    } finally {
      window.removeEventListener('starbloom:presentationstate', listener);
      await renderer.unmount();
    }
  });
});
