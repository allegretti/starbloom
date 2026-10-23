import { describe, expect, it } from 'vitest';
import {
  hexToHsl,
  hslToHex,
  computeTextBgColor,
  generateHarmonicChildColor,
  resolveHarmonicColors,
  GOLDEN_ANGLE,
} from './colorHarmony';
import type { TechConfig } from '@/config/techIcons';
import type { ForceLink } from '@/components/canvas/NodeAtom/useForceLayout';

describe('colorHarmony', () => {
  describe('constants', () => {
    it('defines the golden angle constant (~137.5 degrees)', () => {
      expect(GOLDEN_ANGLE).toBeCloseTo(137.508, 2);
    });
  });

  describe('hexToHsl & hslToHex', () => {
    it('accurately converts primary red', () => {
      const hsl = hexToHsl('#ff0000');
      expect(hsl.h).toBe(0);
      expect(hsl.s).toBe(100);
      expect(hsl.l).toBe(50);

      const hex = hslToHex(hsl.h, hsl.s, hsl.l);
      expect(hex.toLowerCase()).toBe('#ff0000');
    });

    it('accurately converts primary green and blue', () => {
      const greenHsl = hexToHsl('#00ff00');
      expect(greenHsl.h).toBe(120);

      const blueHsl = hexToHsl('#0000ff');
      expect(blueHsl.h).toBe(240);
    });

    it('handles 3-digit hex codes', () => {
      const hsl = hexToHsl('#fff');
      expect(hsl.l).toBe(100);
    });

    it('handles invalid hex gracefully', () => {
      const hsl = hexToHsl('invalid');
      expect(hsl).toEqual({ h: 200, s: 60, l: 50 });
    });
  });

  describe('computeTextBgColor', () => {
    it('produces high-contrast, darker plate background', () => {
      const bg = computeTextBgColor('#38bdf8');
      const origHsl = hexToHsl('#38bdf8');
      const bgHsl = hexToHsl(bg);

      // Same hue family
      expect(Math.abs(origHsl.h - bgHsl.h)).toBeLessThanOrEqual(2);
      // Significantly darker for white label contrast
      expect(bgHsl.l).toBeLessThan(origHsl.l);
      expect(bgHsl.l).toBeLessThanOrEqual(36);
    });
  });

  describe('generateHarmonicChildColor', () => {
    it('is deterministic for the same inputs', () => {
      const c1 = generateHarmonicChildColor('#8b5cf6', 0, 5, 2, 'module-a');
      const c2 = generateHarmonicChildColor('#8b5cf6', 0, 5, 2, 'module-a');
      expect(c1).toEqual(c2);
    });

    it('disperses sibling hues evenly using golden angle', () => {
      const s0 = generateHarmonicChildColor('#10b981', 0, 4, 2, 'sib-0');
      const s1 = generateHarmonicChildColor('#10b981', 1, 4, 2, 'sib-1');
      const s2 = generateHarmonicChildColor('#10b981', 2, 4, 2, 'sib-2');

      const h0 = hexToHsl(s0.color).h;
      const h1 = hexToHsl(s1.color).h;
      const h2 = hexToHsl(s2.color).h;

      // Hues should be distinct
      expect(h0).not.toBe(h1);
      expect(h1).not.toBe(h2);
      expect(h0).not.toBe(h2);
    });

    it('increases lightness slightly with depth for leaf illumination', () => {
      const shallow = generateHarmonicChildColor('#38bdf8', 1, 3, 2, 'leaf');
      const deep = generateHarmonicChildColor('#38bdf8', 1, 3, 4, 'leaf');

      const lShallow = hexToHsl(shallow.color).l;
      const lDeep = hexToHsl(deep.color).l;

      expect(lDeep).toBeGreaterThanOrEqual(lShallow);
    });
  });

  describe('resolveHarmonicColors', () => {
    const mockTechMap: Record<string, TechConfig> = {
      root: { label: 'root', kind: 'folder', color: '#fbbf24', icon: null },
      deps: { label: 'Deps', kind: 'group', color: '#10b981', icon: null },
      react: { label: 'React', kind: 'dep', color: '#1b84c4', icon: 'react' },
      'react-dom': { label: 'React DOM', kind: 'dep', color: '#8b7355', icon: null },
      lodash: { label: 'lodash', kind: 'dep', color: '#8b7355', icon: null },
      axios: { label: 'axios', kind: 'dep', color: '#8b7355', icon: null },
      zustand: { label: 'zustand', kind: 'dep', color: '#8b7355', icon: null },
    };

    const mockLinks: ForceLink[] = [
      { source: 'root', target: 'deps', stiffness: 0.3, restLength: 10 },
      { source: 'deps', target: 'react', stiffness: 0.3, restLength: 5 },
      { source: 'react', target: 'react-dom', stiffness: 0.3, restLength: 3 },
      { source: 'deps', target: 'lodash', stiffness: 0.3, restLength: 5 },
      { source: 'deps', target: 'axios', stiffness: 0.3, restLength: 5 },
      { source: 'deps', target: 'zustand', stiffness: 0.3, restLength: 5 },
    ];

    it('preserves recognized brand anchors like React', () => {
      const resolved = resolveHarmonicColors(mockTechMap, mockLinks);
      expect(resolved['react']?.color.toLowerCase()).toBe('#1b84c4');
    });

    it('replaces unstyled brown colors with harmonic palette for unknown deps', () => {
      const resolved = resolveHarmonicColors(mockTechMap, mockLinks);

      const lodashColor = resolved['lodash']?.color;
      const axiosColor = resolved['axios']?.color;
      const zustandColor = resolved['zustand']?.color;

      expect(lodashColor).not.toBe('#8b7355');
      expect(axiosColor).not.toBe('#8b7355');
      expect(zustandColor).not.toBe('#8b7355');

      // Sibling dependencies get distinct colors
      expect(lodashColor).not.toBe(axiosColor);
      expect(axiosColor).not.toBe(zustandColor);
    });

    it('tints child leaves harmoniously based on parent module', () => {
      const resolved = resolveHarmonicColors(mockTechMap, mockLinks);
      const reactDomColor = resolved['react-dom']?.color;

      expect(reactDomColor).toBeDefined();
      expect(reactDomColor).not.toBe('#8b7355');
    });
  });
});
