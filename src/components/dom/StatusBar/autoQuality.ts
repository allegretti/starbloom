import { useEffect, useState } from 'react';
import type { GroveSettings } from '@/context/SettingsContext';
import type { MessageKey } from '@/i18n';

/** FPS targets offered by the Auto-quality selector. */
export const FPS_TARGET_OPTIONS = [20, 30, 60, 120] as const;

export type FpsState = 'idle' | 'green' | 'yellow' | 'red';

/**
 * Colour bucket for the live FPS reading.
 *
 * `green` means the scene meets the target, `yellow` means it is within 80–100%
 * of it, and `red` means it dropped below 80% (auto-quality kicks in).
 */
export function getFpsState(fps: number, targetFps: number): FpsState {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(targetFps) || targetFps <= 0) return 'idle';
  if (fps >= targetFps) return 'green';
  if (fps >= targetFps * 0.8) return 'yellow';
  return 'red';
}

export interface AutoQualityStep {
  /** Stable identifier for tests and debugging. */
  id: string;
  /** i18n key naming the feature that was relaxed. */
  featureKey: MessageKey;
  /** True when the setting is already in its cheaper state. */
  isRelaxed: (settings: GroveSettings) => boolean;
  /** Partial settings that move the feature to its cheaper state. */
  relax: (settings: GroveSettings) => Partial<GroveSettings>;
}

/**
 * Best-cost/benefit relaxation order used by Auto-quality.
 *
 * The first entry still in its "expensive" state is the one disabled when the
 * scene drops below 80% of the target FPS.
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
  changes: Partial<GroveSettings>;
}

/**
 * Picks the next feature to relax, or `null` when every step is already cheap.
 */
export function findNextRelaxation(settings: GroveSettings): AutoQualityRelaxation | null {
  for (const step of AUTO_QUALITY_CASCADE) {
    if (!step.isRelaxed(settings)) {
      return { step, changes: step.relax(settings) };
    }
  }
  return null;
}

/**
 * Samples the browser frame rate every 500 ms. Returns `0` while inactive.
 *
 * Sampling with `requestAnimationFrame` measured rendering of the actual 3D
 * scene, unlike a timer-based estimate.
 */
export function useFpsSampler(active: boolean): number {
  const [fps, setFps] = useState(0);

  useEffect(() => {
    if (!active) {
      setFps(0);
      return;
    }

    let frameCount = 0;
    let lastSample = 0;
    let animationFrame = 0;

    const sampleFrameRate = (timestamp: number) => {
      frameCount += 1;
      if (lastSample === 0) lastSample = timestamp;
      const elapsed = timestamp - lastSample;
      if (elapsed >= 500) {
        setFps(Math.round((frameCount * 1000) / elapsed));
        frameCount = 0;
        lastSample = timestamp;
      }
      animationFrame = window.requestAnimationFrame(sampleFrameRate);
    };

    animationFrame = window.requestAnimationFrame(sampleFrameRate);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [active]);

  return fps;
}
