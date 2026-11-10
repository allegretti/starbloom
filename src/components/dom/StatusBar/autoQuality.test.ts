import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, GroveSettings } from '@/context/SettingsContext';
import { findNextRelaxation, getFpsState, useFpsSampler } from './autoQuality';

/** Every feature already in its cheapest state. */
const RELAXED: Partial<GroveSettings> = {
  showArchitectureMesh: false,
  showDiffHalos: false,
  showSparkles: false,
  rotateOrbitals: false,
  highQualityMaterials: false,
  lodMode: 'balanced',
  virtualizeLabels: true,
  fastPhysics: true,
  showLines: false,
  starCount: 250,
};

function settingsWith(overrides: Partial<GroveSettings>): GroveSettings {
  return { ...DEFAULT_SETTINGS, ...RELAXED, ...overrides };
}

describe('getFpsState', () => {
  it('marks frames at or above the target as green', () => {
    expect(getFpsState(60, 60)).toBe('green');
    expect(getFpsState(120, 60)).toBe('green');
  });

  it('marks 80–100% of the target as yellow', () => {
    expect(getFpsState(80, 100)).toBe('yellow');
    expect(getFpsState(99, 100)).toBe('yellow');
  });

  it('marks anything below 80% as red', () => {
    expect(getFpsState(79, 100)).toBe('red');
    expect(getFpsState(23, 30)).toBe('red');
  });

  it('returns idle until a sample exists', () => {
    expect(getFpsState(0, 30)).toBe('idle');
    expect(getFpsState(Number.NaN, 30)).toBe('idle');
    expect(getFpsState(60, 0)).toBe('idle');
  });
});

describe('useFpsSampler', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns 0 while inactive', () => {
    const { result } = renderHook(() => useFpsSampler(false));
    expect(result.current).toBe(0);
  });

  it('measures the frame rate while active', () => {
    let nextFrame: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      nextFrame = callback;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);

    const { result } = renderHook(() => useFpsSampler(true));

    act(() => {
      let timestamp = 0;
      for (let frame = 0; frame < 40; frame++) {
        const callback = nextFrame;
        if (!callback) break;
        nextFrame = null;
        callback(timestamp);
        timestamp += 1000 / 60;
      }
    });

    expect(result.current).toBeGreaterThan(50);
    expect(result.current).toBeLessThan(70);
  });
});

describe('findNextRelaxation', () => {
  it('relaxes architecture mesh first', () => {
    const next = findNextRelaxation(settingsWith({ showArchitectureMesh: true }));
    expect(next?.step.id).toBe('architecture-mesh');
    expect(next?.changes.showArchitectureMesh).toBe(false);
  });

  it('then diff halos, sparkles, orbitals and materials', () => {
    expect(findNextRelaxation(settingsWith({ showDiffHalos: true }))?.step.id).toBe('diff-halos');
    expect(findNextRelaxation(settingsWith({ showDiffHalos: true }))?.changes.showDiffHalos).toBe(false);

    expect(findNextRelaxation(settingsWith({ showSparkles: true }))?.step.id).toBe('sparkles');
    expect(findNextRelaxation(settingsWith({ showSparkles: true }))?.changes.showSparkles).toBe(false);

    expect(findNextRelaxation(settingsWith({ rotateOrbitals: true }))?.step.id).toBe('orbitals');
    expect(findNextRelaxation(settingsWith({ rotateOrbitals: true }))?.changes.rotateOrbitals).toBe(false);

    expect(findNextRelaxation(settingsWith({ highQualityMaterials: true }))?.step.id).toBe('materials');
    expect(findNextRelaxation(settingsWith({ highQualityMaterials: true }))?.changes.highQualityMaterials).toBe(false);
  });

  it('moves LOD to balanced before virtualizing labels', () => {
    const lod = findNextRelaxation(settingsWith({ lodMode: 'off' }));
    expect(lod?.step.id).toBe('lod');
    expect(lod?.changes.lodMode).toBe('balanced');

    const labels = findNextRelaxation(settingsWith({ virtualizeLabels: false }));
    expect(labels?.step.id).toBe('labels');
    expect(labels?.changes.virtualizeLabels).toBe(true);
  });

  it('enables fast physics before dropping lines and stars', () => {
    const physics = findNextRelaxation(settingsWith({ fastPhysics: false }));
    expect(physics?.step.id).toBe('physics');
    expect(physics?.changes.fastPhysics).toBe(true);

    const lines = findNextRelaxation(settingsWith({ showLines: true }));
    expect(lines?.step.id).toBe('lines');
    expect(lines?.changes.showLines).toBe(false);

    const stars = findNextRelaxation(settingsWith({ starCount: 1000 }));
    expect(stars?.step.id).toBe('stars');
    expect(stars?.changes.starCount).toBe(500);
  });

  it('halves the star count but never drops below 250', () => {
    expect(findNextRelaxation(settingsWith({ starCount: 300 }))?.changes.starCount).toBe(250);
    expect(findNextRelaxation(settingsWith({ starCount: 251 }))?.changes.starCount).toBe(250);
  });

  it('returns null once every feature is already cheap', () => {
    expect(findNextRelaxation(settingsWith({}))).toBeNull();
  });
});
