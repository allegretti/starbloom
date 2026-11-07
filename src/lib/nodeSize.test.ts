import { describe, expect, it } from 'vitest';
import { formatByteSize, getNodeByteSize, calculateSizeBounds, calculateNodeScale } from './nodeSize';
import type { TechConfig } from '@/config/techIcons';

describe('nodeSize (Proportional Sizing & File Weight)', () => {
  it('formats byte counts into human-readable strings', () => {
    expect(formatByteSize(0)).toBe('0 B');
    expect(formatByteSize(450)).toBe('450 B');
    expect(formatByteSize(2048)).toBe('2.0 KB');
    expect(formatByteSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('resolves explicit node sizes and semantic kind fallbacks', () => {
    const customNode: TechConfig = {
      label: 'bundle.js',
      color: '#38bdf8',
      kind: 'file',
      icon: null,
      size: 154320,
    };
    expect(getNodeByteSize(customNode)).toBe(154320);

    const fallbackFolder: TechConfig = {
      label: 'src',
      color: '#34d399',
      kind: 'folder',
      icon: null,
    };
    expect(getNodeByteSize(fallbackFolder)).toBe(25000);

    const fallbackDep: TechConfig = {
      label: 'react',
      color: '#61dafb',
      kind: 'dep',
      icon: null,
    };
    expect(getNodeByteSize(fallbackDep)).toBe(15000);
  });

  it('calculates size bounds across a collection of nodes', () => {
    const data: Record<string, TechConfig> = {
      small: { label: 'small.ts', color: '#fff', kind: 'file', icon: null, size: 200 },
      large: { label: 'large.ts', color: '#fff', kind: 'file', icon: null, size: 800000 },
    };

    const bounds = calculateSizeBounds(data);
    expect(bounds.minBytes).toBe(200);
    expect(bounds.maxBytes).toBe(800000);
  });

  it('returns base scale when proportional sizing is disabled', () => {
    const config: TechConfig = {
      label: 'test.ts',
      color: '#fff',
      kind: 'file',
      icon: null,
      scale: 0.5,
      size: 50000,
    };
    const bounds = { minBytes: 100, maxBytes: 100000 };

    const scale = calculateNodeScale(config, bounds, 0.7, 2.2, false);
    expect(scale).toBe(0.5);
  });

  it('calculates normalized logarithmic scale between min and max bounds', () => {
    const bounds = { minBytes: 100, maxBytes: 100000 };

    const smallest: TechConfig = {
      label: 'tiny.ts',
      color: '#fff',
      kind: 'file',
      icon: null,
      scale: 1.0,
      size: 100,
    };
    const largest: TechConfig = {
      label: 'giant.ts',
      color: '#fff',
      kind: 'file',
      icon: null,
      scale: 1.0,
      size: 100000,
    };
    const mid: TechConfig = {
      label: 'mid.ts',
      color: '#fff',
      kind: 'file',
      icon: null,
      scale: 1.0,
      size: 3162, // sqrt(100 * 100000) ~ logarithmic midpoint
    };

    const scaleSmall = calculateNodeScale(smallest, bounds, 0.7, 2.2, true);
    const scaleLarge = calculateNodeScale(largest, bounds, 0.7, 2.2, true);
    const scaleMid = calculateNodeScale(mid, bounds, 0.7, 2.2, true);

    expect(scaleSmall).toBeCloseTo(0.7, 1);
    expect(scaleLarge).toBeCloseTo(2.2, 1);
    expect(scaleMid).toBeGreaterThan(scaleSmall);
    expect(scaleMid).toBeLessThan(scaleLarge);
  });
});
