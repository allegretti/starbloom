import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, StarBloomSettings } from '@/context/SettingsContext';
import {
  averageFps,
  createRelaxationRecord,
  evaluateAutoQuality,
  findNextRelaxation,
  findNextRestoration,
  getDegradationThreshold,
  getFpsState,
  getRestorationThreshold,
  parseRestorationStack,
  recordFpsSample,
  sustainedAverageFps,
  useFpsMonitor,
  useFpsSampler,
  type FpsSample,
  type RelaxationRecord,
} from './autoQuality';

/** Every feature already in its cheapest state. */
const RELAXED: Partial<StarBloomSettings> = {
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

function settingsWith(overrides: Partial<StarBloomSettings>): StarBloomSettings {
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

  it('follows the configured degradation tolerance', () => {
    expect(getFpsState(50, 60, 80)).toBe('yellow');
    expect(getFpsState(47, 60, 80)).toBe('red');
    expect(getFpsState(60, 100, 40)).toBe('yellow');
    expect(getFpsState(39, 100, 40)).toBe('red');
  });
});

describe('tolerance thresholds', () => {
  it('converts percentages of the target into frame rates', () => {
    expect(getDegradationThreshold(60, 80)).toBe(48);
    expect(getRestorationThreshold(30, 110)).toBeCloseTo(33);
  });

  it('clamps out-of-range tolerances', () => {
    expect(getDegradationThreshold(60, 10)).toBe(24);
    expect(getDegradationThreshold(60, 500)).toBe(60);
    expect(getRestorationThreshold(60, 10)).toBe(60);
    expect(getRestorationThreshold(60, 500)).toBe(180);
  });
});

function makeSamples(values: number[], intervalMs = 500, startAt = 1_000_000): FpsSample[] {
  return values.map((fps, index) => ({ at: startAt + index * intervalMs, fps }));
}

describe('FPS history', () => {
  it('appends samples and drops entries older than the history window', () => {
    const history = recordFpsSample([], { at: 1_000, fps: 60 });
    const extended = recordFpsSample(history, { at: 62_500, fps: 30 });
    expect(extended.map((sample) => sample.fps)).toEqual([30]);
  });

  it('averages only the samples inside the window and after `since`', () => {
    const history = makeSamples([10, 10, 60, 60]);
    expect(averageFps(history, 500)).toBe(60);
    expect(averageFps(history, 10_000, 1_001_000)).toBe(60);
    expect(averageFps(history.slice(0, 2), 500)).toBe(10);
  });

  it('returns null until at least two samples exist', () => {
    expect(averageFps([], 2_000)).toBeNull();
    expect(averageFps(makeSamples([60]), 2_000)).toBeNull();
  });

  it('only reports a sustained average when the buffer covers the window', () => {
    const shortHistory = makeSamples([60, 60]);
    expect(sustainedAverageFps(shortHistory, 2_000)).toBeNull();

    const longHistory = makeSamples([60, 60, 60, 60, 60]);
    expect(sustainedAverageFps(longHistory, 2_000)).toBe(60);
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

  it('keeps a rolling history while the monitor is active', () => {
    let nextFrame: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      nextFrame = callback;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);

    const { result } = renderHook(() => useFpsMonitor(true));

    act(() => {
      let timestamp = 0;
      for (let frame = 0; frame < 80; frame++) {
        const callback = nextFrame;
        if (!callback) break;
        nextFrame = null;
        callback(timestamp);
        timestamp += 1000 / 60;
      }
    });

    expect(result.current.history.length).toBeGreaterThanOrEqual(2);
    expect(result.current.history.every((sample) => sample.fps > 0)).toBe(true);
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

describe('restoration records', () => {
  const LINES_RECORD: RelaxationRecord = {
    stepId: 'lines',
    applied: { showLines: false },
    previous: { showLines: true },
  };
  const SPARKLES_RECORD: RelaxationRecord = {
    stepId: 'sparkles',
    applied: { showSparkles: false },
    previous: { showSparkles: true },
  };

  it('remembers the values replaced by a relaxation', () => {
    const settings = settingsWith({ showLines: true });
    const record = createRelaxationRecord(
      { id: 'lines', featureKey: 'status.autoQualityFeatureLines', isRelaxed: () => false, relax: () => ({}) },
      settings,
      { showLines: false },
    );

    expect(record).toEqual({ stepId: 'lines', applied: { showLines: false }, previous: { showLines: true } });
  });

  it('restores the most recent relaxation first (reverse cascade)', () => {
    const settings = settingsWith({});
    const newestFirst = findNextRestoration([SPARKLES_RECORD, LINES_RECORD], settings);
    expect(newestFirst?.step.id).toBe('lines');
    expect(newestFirst?.index).toBe(1);
    expect(newestFirst?.changes).toEqual({ showLines: true });

    const onlySparkles = findNextRestoration([SPARKLES_RECORD], settings);
    expect(onlySparkles?.changes).toEqual({ showSparkles: true });
  });

  it('skips relaxations the user manually overrode', () => {
    const settings = settingsWith({ showLines: true });
    const restoration = findNextRestoration([SPARKLES_RECORD, LINES_RECORD], settings);
    expect(restoration?.step.id).toBe('sparkles');
  });

  it('returns null without a matching, restorable record', () => {
    expect(findNextRestoration([], settingsWith({}))).toBeNull();
    expect(findNextRestoration([{ ...LINES_RECORD, stepId: 'removed-step' }], settingsWith({}))).toBeNull();
  });

  it('validates persisted stacks', () => {
    expect(parseRestorationStack(null)).toEqual([]);
    expect(parseRestorationStack([LINES_RECORD])).toEqual([LINES_RECORD]);
    expect(
      parseRestorationStack([
        LINES_RECORD,
        { stepId: '', applied: {}, previous: {} },
        { stepId: 'lines' },
        { stepId: 'lines', applied: null, previous: {} },
        'nope',
      ]),
    ).toEqual([LINES_RECORD]);
  });
});

describe('evaluateAutoQuality', () => {
  function degradeInput(overrides: Partial<StarBloomSettings> = {}) {
    const history = makeSamples([40, 40, 40, 40, 40]);
    return {
      history,
      settings: settingsWith({
        autoQuality: true,
        autoQualityTargetFps: 60,
        showArchitectureMesh: true,
        ...overrides,
      }),
      stack: [] as RelaxationRecord[],
      now: history[history.length - 1]!.at + 10_000,
      lastActionAt: 0,
    };
  }

  it('relaxes the next feature when the average is below the degradation tolerance', () => {
    const action = evaluateAutoQuality(degradeInput());
    expect(action?.kind).toBe('degrade');
    if (action?.kind !== 'degrade') return;
    expect(action.step.id).toBe('architecture-mesh');
    expect(action.changes.showArchitectureMesh).toBe(false);
    expect(action.record.previous.showArchitectureMesh).toBe(true);
  });

  it('does nothing while auto-quality is disabled', () => {
    expect(evaluateAutoQuality(degradeInput({ autoQuality: false }))).toBeNull();
  });

  it('does nothing during the cooldown after a change', () => {
    const input = degradeInput();
    const action = evaluateAutoQuality({
      ...input,
      now: input.history[input.history.length - 1]!.at + 1_000,
      lastActionAt: input.history[input.history.length - 1]!.at,
    });
    expect(action).toBeNull();
  });

  it('does nothing when every feature is already relaxed', () => {
    const input = degradeInput({
      autoQualityTargetFps: 30,
      showArchitectureMesh: false,
    });
    const history = makeSamples([20, 20, 20, 20, 20]);
    const action = evaluateAutoQuality({ ...input, history, now: history[history.length - 1]!.at + 10_000 });
    expect(action).toBeNull();
  });

  function restoreInput() {
    const history = makeSamples([60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60]);
    return {
      history,
      settings: settingsWith({
        autoQuality: true,
        autoQualityTargetFps: 30,
        autoQualityRestorationTolerance: 110,
        autoQualityObservationSeconds: 5,
      }),
      stack: [
        { stepId: 'sparkles', applied: { showSparkles: false }, previous: { showSparkles: true } },
        { stepId: 'lines', applied: { showLines: false }, previous: { showLines: true } },
      ] as RelaxationRecord[],
      now: history[history.length - 1]!.at + 10_000,
      lastActionAt: 0,
    };
  }

  it('restores the last relaxed feature when FPS stays above the restoration tolerance', () => {
    const action = evaluateAutoQuality(restoreInput());
    expect(action?.kind).toBe('restore');
    if (action?.kind !== 'restore') return;
    expect(action.step.id).toBe('lines');
    expect(action.index).toBe(1);
    expect(action.changes).toEqual({ showLines: true });
  });

  it('waits for the full observation window before restoring', () => {
    const input = restoreInput();
    const shortHistory = makeSamples([60, 60, 60, 60, 60]);
    expect(evaluateAutoQuality({ ...input, history: shortHistory })).toBeNull();
  });

  it('waits for a fresh observation window after the last change', () => {
    const input = restoreInput();
    const newest = input.history[input.history.length - 1]!;
    expect(evaluateAutoQuality({ ...input, now: newest.at + 10_000, lastActionAt: newest.at - 1_000 })).toBeNull();
  });

  it('does not restore while FPS is below the restoration tolerance', () => {
    const input = restoreInput();
    const history = makeSamples([30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]);
    expect(evaluateAutoQuality({ ...input, history, now: history[history.length - 1]!.at + 10_000 })).toBeNull();
  });
});
