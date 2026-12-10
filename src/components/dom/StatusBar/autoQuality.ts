import { useEffect, useState } from 'react';
import type { StarBloomSettings } from '@/context/SettingsContext';
import type { MessageKey } from '@/i18n';

/** FPS targets offered by the Auto-quality selector. */
export const FPS_TARGET_OPTIONS = [20, 30, 60, 120] as const;

/** How often the live frame rate is sampled. */
export const FPS_SAMPLE_INTERVAL_MS = 500;

/** Maximum age of a sample kept in the rolling history buffer. */
export const FPS_HISTORY_WINDOW_MS = 60_000;

/** Short window used to decide whether quality must be reduced. */
export const AUTO_QUALITY_DEGRADATION_WINDOW_MS = 2_000;

/** Minimum time between two consecutive quality changes. */
export const AUTO_QUALITY_ACTION_COOLDOWN_MS = 4_000;

export const DEGRADATION_TOLERANCE_RANGE = { min: 40, max: 100 } as const;
export const RESTORATION_TOLERANCE_RANGE = { min: 100, max: 300 } as const;
export const OBSERVATION_SECONDS_RANGE = { min: 1, max: 60 } as const;

/** localStorage key that keeps restoration records across reloads. */
export const AUTO_QUALITY_STACK_STORAGE_KEY = 'starbloom:auto-quality:stack:v1';

export type FpsState = 'idle' | 'green' | 'yellow' | 'red';

export interface FpsSample {
  /** Wall-clock timestamp (`Date.now()`) of the measurement. */
  at: number;
  fps: number;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** Tolerance (as a percentage of the target) applied before relaxing a feature. */
export function clampDegradationTolerance(value: number): number {
  return clampNumber(value, DEGRADATION_TOLERANCE_RANGE.min, DEGRADATION_TOLERANCE_RANGE.max, 80);
}

/** Tolerance (as a percentage of the target) required before restoring a feature. */
export function clampRestorationTolerance(value: number): number {
  return clampNumber(value, RESTORATION_TOLERANCE_RANGE.min, RESTORATION_TOLERANCE_RANGE.max, 110);
}

/** Observation window (in seconds) that must stay stable before restoring. */
export function clampObservationSeconds(value: number): number {
  return clampNumber(
    value,
    OBSERVATION_SECONDS_RANGE.min,
    OBSERVATION_SECONDS_RANGE.max,
    OBSERVATION_SECONDS_RANGE.min,
  );
}

/**
 * Colour bucket for the live FPS reading.
 *
 * `green` means the scene meets the target, `yellow` means it is at or above the
 * degradation tolerance (in percent of the target), and `red` means it dropped
 * below it, so Auto-quality kicks in.
 */
export function getFpsState(fps: number, targetFps: number, degradationTolerance = 80): FpsState {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(targetFps) || targetFps <= 0) return 'idle';
  if (fps >= targetFps) return 'green';
  if (fps >= (targetFps * clampDegradationTolerance(degradationTolerance)) / 100) return 'yellow';
  return 'red';
}

/** Frame rate below which one feature is relaxed. */
export function getDegradationThreshold(targetFps: number, tolerance: number): number {
  if (!Number.isFinite(targetFps) || targetFps <= 0) return 0;
  return (targetFps * clampDegradationTolerance(tolerance)) / 100;
}

/** Frame rate above which one feature may be restored. */
export function getRestorationThreshold(targetFps: number, tolerance: number): number {
  if (!Number.isFinite(targetFps) || targetFps <= 0) return 0;
  return (targetFps * clampRestorationTolerance(tolerance)) / 100;
}

export interface AutoQualityStep {
  /** Stable identifier for tests and debugging. */
  id: string;
  /** i18n key naming the feature that was relaxed. */
  featureKey: MessageKey;
  /** True when the setting is already in its cheaper state. */
  isRelaxed: (settings: StarBloomSettings) => boolean;
  /** Partial settings that move the feature to its cheaper state. */
  relax: (settings: StarBloomSettings) => Partial<StarBloomSettings>;
}

/**
 * Best-cost/benefit relaxation order used by Auto-quality.
 *
 * The first entry still in its "expensive" state is the one disabled when the
 * scene drops below the degradation threshold. Restoration walks the same list
 * backwards.
 */
export const AUTO_QUALITY_CASCADE: readonly AutoQualityStep[] = [
  {
    id: 'architecture-mesh',
    featureKey: 'status.autoQualityFeatureMesh',
    isRelaxed: (settings) => !settings.showArchitectureMesh,
    relax: () => ({ showArchitectureMesh: false }),
  },
  {
    id: 'diff-halos',
    featureKey: 'status.autoQualityFeatureDiffHalos',
    isRelaxed: (settings) => !settings.showDiffHalos,
    relax: () => ({ showDiffHalos: false }),
  },
  {
    id: 'sparkles',
    featureKey: 'status.autoQualityFeatureSparkles',
    isRelaxed: (settings) => !settings.showSparkles,
    relax: () => ({ showSparkles: false }),
  },
  {
    id: 'orbitals',
    featureKey: 'status.autoQualityFeatureOrbitals',
    isRelaxed: (settings) => !settings.rotateOrbitals,
    relax: () => ({ rotateOrbitals: false }),
  },
  {
    id: 'materials',
    featureKey: 'status.autoQualityFeatureMaterials',
    isRelaxed: (settings) => !settings.highQualityMaterials,
    relax: () => ({ highQualityMaterials: false }),
  },
  {
    id: 'lod',
    featureKey: 'status.autoQualityFeatureLod',
    isRelaxed: (settings) => settings.lodMode !== 'off',
    relax: (settings) => ({ lodMode: settings.lodMode === 'off' ? 'balanced' : settings.lodMode }),
  },
  {
    id: 'labels',
    featureKey: 'status.autoQualityFeatureLabels',
    isRelaxed: (settings) => settings.virtualizeLabels,
    relax: () => ({ virtualizeLabels: true }),
  },
  {
    id: 'physics',
    featureKey: 'status.autoQualityFeaturePhysics',
    isRelaxed: (settings) => settings.fastPhysics,
    relax: () => ({ fastPhysics: true }),
  },
  {
    id: 'lines',
    featureKey: 'status.autoQualityFeatureLines',
    isRelaxed: (settings) => !settings.showLines,
    relax: () => ({ showLines: false }),
  },
  {
    id: 'stars',
    featureKey: 'status.autoQualityFeatureStars',
    isRelaxed: (settings) => settings.starCount <= 250,
    relax: (settings) => ({ starCount: Math.max(250, Math.round(settings.starCount / 2)) }),
  },
];

export interface AutoQualityRelaxation {
  step: AutoQualityStep;
  changes: Partial<StarBloomSettings>;
}

/**
 * Picks the next feature to relax, or `null` when every step is already cheap.
 */
export function findNextRelaxation(settings: StarBloomSettings): AutoQualityRelaxation | null {
  for (const step of AUTO_QUALITY_CASCADE) {
    if (!step.isRelaxed(settings)) {
      return { step, changes: step.relax(settings) };
    }
  }
  return null;
}

export function findStepById(stepId: string): AutoQualityStep | undefined {
  return AUTO_QUALITY_CASCADE.find((step) => step.id === stepId);
}

/**
 * One applied relaxation, remembering the values it replaced so the feature can
 * be restored later (star counts and LOD cannot be inferred from the settings).
 */
export interface RelaxationRecord {
  stepId: string;
  applied: Partial<StarBloomSettings>;
  previous: Partial<StarBloomSettings>;
}

export function createRelaxationRecord(
  step: AutoQualityStep,
  settings: StarBloomSettings,
  changes: Partial<StarBloomSettings>,
): RelaxationRecord {
  const previous: Partial<StarBloomSettings> = {};
  for (const key of Object.keys(changes) as (keyof StarBloomSettings)[]) {
    Object.assign(previous, { [key]: settings[key] });
  }
  return { stepId: step.id, applied: changes, previous };
}

export interface AutoQualityRestoration {
  step: AutoQualityStep;
  record: RelaxationRecord;
  /** Index of the record in the stack; it and newer entries are consumed. */
  index: number;
  changes: Partial<StarBloomSettings>;
}

/**
 * Finds the most recent relaxation that can still be undone, walking the
 * cascade backwards. A record is skipped when the user manually overrode the
 * relaxed value in the meantime.
 */
export function findNextRestoration(
  stack: readonly RelaxationRecord[],
  settings: StarBloomSettings,
): AutoQualityRestoration | null {
  for (let index = stack.length - 1; index >= 0; index--) {
    const record = stack[index];
    if (!record) continue;
    const step = findStepById(record.stepId);
    if (!step) continue;

    const changes: Partial<StarBloomSettings> = {};
    let restorable = false;
    for (const key of Object.keys(record.applied) as (keyof StarBloomSettings)[]) {
      if (settings[key] !== record.applied[key]) continue;
      const previous = record.previous[key];
      if (previous === undefined) continue;
      Object.assign(changes, { [key]: previous });
      restorable = true;
    }
    if (restorable) return { step, record, index, changes };
  }
  return null;
}

/** Appends a sample and drops entries older than the history window. */
export function recordFpsSample(
  history: readonly FpsSample[],
  sample: FpsSample,
  maxAgeMs = FPS_HISTORY_WINDOW_MS,
): FpsSample[] {
  const cutoff = sample.at - maxAgeMs;
  return [...history.filter((entry) => entry.at >= cutoff), sample];
}

/**
 * Average frame rate over the samples newer than `windowMs` (and `since`).
 * Returns `null` until at least two samples are available.
 */
export function averageFps(
  history: readonly FpsSample[],
  windowMs: number,
  since = Number.NEGATIVE_INFINITY,
): number | null {
  if (history.length === 0 || !Number.isFinite(windowMs) || windowMs <= 0) return null;
  const newestSample = history[history.length - 1];
  if (!newestSample) return null;

  const cutoff = Math.max(newestSample.at - windowMs, since);
  const samples = history.filter((sample) => sample.at >= cutoff);
  if (samples.length < 2) return null;

  const total = samples.reduce((sum, sample) => sum + sample.fps, 0);
  return total / samples.length;
}

/**
 * Like {@link averageFps}, but only returns a value when the buffer actually
 * covers the whole window. Used for the cautious restoration decision.
 */
export function sustainedAverageFps(
  history: readonly FpsSample[],
  windowMs: number,
  since = Number.NEGATIVE_INFINITY,
): number | null {
  if (history.length === 0 || !Number.isFinite(windowMs) || windowMs <= 0) return null;
  const newestSample = history[history.length - 1];
  const oldestSample = history[0];
  if (!newestSample || !oldestSample) return null;

  // The window must lie entirely after the last quality change, otherwise the
  // scene has not been observed long enough since that change.
  const windowStart = newestSample.at - windowMs;
  if (since > windowStart) return null;
  if (oldestSample.at > windowStart) return null;
  return averageFps(history, windowMs, since);
}

export type AutoQualityAction =
  | { kind: 'degrade'; step: AutoQualityStep; record: RelaxationRecord; changes: Partial<StarBloomSettings> }
  | {
      kind: 'restore';
      step: AutoQualityStep;
      record: RelaxationRecord;
      index: number;
      changes: Partial<StarBloomSettings>;
    };

export interface EvaluateAutoQualityInput {
  /** Rolling FPS samples, oldest first. */
  history: readonly FpsSample[];
  settings: StarBloomSettings;
  /** Relaxations applied so far, oldest first. */
  stack: readonly RelaxationRecord[];
  now: number;
  /** Timestamp of the previous quality change (`0` when none yet). */
  lastActionAt: number;
}

/**
 * Decides whether Auto-quality should relax or restore one feature.
 *
 * - Relaxation uses a short moving average and the degradation tolerance.
 * - Restoration needs FPS to stay above the restoration tolerance through the
 *   whole observation window (measured from the last change), which prevents
 *   degrade/restore ping-pong.
 */
export function evaluateAutoQuality({
  history,
  settings,
  stack,
  now,
  lastActionAt,
}: EvaluateAutoQualityInput): AutoQualityAction | null {
  if (!settings.autoQuality) return null;
  if (now - lastActionAt < AUTO_QUALITY_ACTION_COOLDOWN_MS) return null;

  const targetFps = settings.autoQualityTargetFps;
  const degradationThreshold = getDegradationThreshold(targetFps, settings.autoQualityDegradationTolerance);
  const degradationAverage = averageFps(history, AUTO_QUALITY_DEGRADATION_WINDOW_MS);
  if (degradationAverage !== null && degradationThreshold > 0 && degradationAverage < degradationThreshold) {
    const relaxation = findNextRelaxation(settings);
    if (relaxation) {
      return {
        kind: 'degrade',
        step: relaxation.step,
        record: createRelaxationRecord(relaxation.step, settings, relaxation.changes),
        changes: relaxation.changes,
      };
    }
  }

  const observationMs = clampObservationSeconds(settings.autoQualityObservationSeconds) * 1000;
  const stableAverage = sustainedAverageFps(history, observationMs, lastActionAt);
  if (stableAverage === null) return null;

  const restorationThreshold = getRestorationThreshold(targetFps, settings.autoQualityRestorationTolerance);
  if (restorationThreshold <= 0 || stableAverage <= restorationThreshold) return null;

  const restoration = findNextRestoration(stack, settings);
  if (!restoration) return null;
  return { kind: 'restore', ...restoration };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates a persisted restoration stack, dropping malformed entries. */
export function parseRestorationStack(value: unknown): RelaxationRecord[] {
  if (!Array.isArray(value)) return [];

  const records: RelaxationRecord[] = [];
  for (const entry of value) {
    if (!isPlainObject(entry)) continue;
    const stepId = entry['stepId'];
    const applied = entry['applied'];
    const previous = entry['previous'];
    if (typeof stepId !== 'string' || stepId.length === 0) continue;
    if (!isPlainObject(applied) || !isPlainObject(previous)) continue;
    records.push({
      stepId,
      applied: applied as Partial<StarBloomSettings>,
      previous: previous as Partial<StarBloomSettings>,
    });
  }
  return records;
}

export interface FpsMonitor {
  fps: number;
  /** Rolling history used by the Auto-quality decision, oldest first. */
  history: readonly FpsSample[];
}

/**
 * Samples the browser frame rate every 500 ms and keeps a rolling history.
 * Returns `0` / an empty history while inactive.
 *
 * Sampling with `requestAnimationFrame` measured rendering of the actual 3D
 * scene, unlike a timer-based estimate.
 */
export function useFpsMonitor(active: boolean): FpsMonitor {
  const [fps, setFps] = useState(0);
  const [history, setHistory] = useState<readonly FpsSample[]>([]);

  useEffect(() => {
    if (!active) {
      setFps(0);
      setHistory([]);
      return;
    }

    let frameCount = 0;
    let lastSample = 0;
    let animationFrame = 0;

    const sampleFrameRate = (timestamp: number) => {
      frameCount += 1;
      if (lastSample === 0) lastSample = timestamp;
      const elapsed = timestamp - lastSample;
      if (elapsed >= FPS_SAMPLE_INTERVAL_MS) {
        const sample: FpsSample = { at: Date.now(), fps: Math.round((frameCount * 1000) / elapsed) };
        setFps(sample.fps);
        setHistory((prev) => recordFpsSample(prev, sample));
        frameCount = 0;
        lastSample = timestamp;
      }
      animationFrame = window.requestAnimationFrame(sampleFrameRate);
    };

    animationFrame = window.requestAnimationFrame(sampleFrameRate);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [active]);

  return { fps, history };
}

/** Convenience wrapper for callers that only need the latest reading. */
export function useFpsSampler(active: boolean): number {
  return useFpsMonitor(active).fps;
}
