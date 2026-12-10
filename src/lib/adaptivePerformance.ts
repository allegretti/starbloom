import { emit } from '@/lib/starbloomEvents';

export type PerformanceTier = 0 | 1 | 2;

export interface AdaptivePerfMetrics {
  fps: number;
  avgDeltaMs: number;
  tier: PerformanceTier;
  isAdaptiveActive: boolean;
  droppedFramesCount: number;
}

export interface AdaptivePerformanceOptions {
  targetFps?: number;
  windowSize?: number;
  downgradeTier1DeltaMs?: number;
  downgradeTier2DeltaMs?: number;
  upgradeTier1DeltaMs?: number;
  upgradeTier0DeltaMs?: number;
  minFramesForDowngrade?: number;
  minFramesForUpgrade?: number;
  emitIntervalMs?: number;
}

export class AdaptivePerformanceTracker {
  private enabled: boolean = false;
  private tier: PerformanceTier = 0;
  private droppedFramesCount: number = 0;

  // Rolling frame window
  private readonly windowSize: number;
  private readonly deltas: Float32Array;
  private head: number = 0;
  private count: number = 0;
  private runningSum: number = 0;

  // Tuning thresholds (milliseconds)
  private readonly downgradeTier1DeltaMs: number;
  private readonly downgradeTier2DeltaMs: number;
  private readonly upgradeTier1DeltaMs: number;
  private readonly upgradeTier0DeltaMs: number;
  private readonly minFramesForDowngrade: number;
  private readonly minFramesForUpgrade: number;
  private readonly emitIntervalMs: number;

  // Hysteresis counters
  private consecutiveDowngrades: number = 0;
  private consecutiveUpgrades: number = 0;
  private lastEmitTime: number = 0;

  constructor(options: AdaptivePerformanceOptions = {}) {
    this.windowSize = options.windowSize ?? 30;
    this.deltas = new Float32Array(this.windowSize);

    this.downgradeTier1DeltaMs = options.downgradeTier1DeltaMs ?? 19.5; // ~51 FPS or below
    this.downgradeTier2DeltaMs = options.downgradeTier2DeltaMs ?? 24.0; // ~41 FPS or below
    this.upgradeTier1DeltaMs = options.upgradeTier1DeltaMs ?? 18.0; // ~55 FPS or above
    this.upgradeTier0DeltaMs = options.upgradeTier0DeltaMs ?? 16.0; // ~62.5 FPS or headroom
    this.minFramesForDowngrade = options.minFramesForDowngrade ?? 15;
    this.minFramesForUpgrade = options.minFramesForUpgrade ?? 45;
    this.emitIntervalMs = options.emitIntervalMs ?? 250;
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled !== enabled) {
      this.enabled = enabled;
      if (!enabled) {
        this.tier = 0;
        this.consecutiveDowngrades = 0;
        this.consecutiveUpgrades = 0;
      }
      this.emitMetrics(true);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getTier(): PerformanceTier {
    return this.enabled ? this.tier : 0;
  }

  public setTier(tier: PerformanceTier): void {
    this.tier = tier;
    this.emitMetrics(true);
  }

  public reset(): void {
    this.head = 0;
    this.count = 0;
    this.runningSum = 0;
    this.tier = 0;
    this.droppedFramesCount = 0;
    this.consecutiveDowngrades = 0;
    this.consecutiveUpgrades = 0;
    this.lastEmitTime = 0;
    this.deltas.fill(0);
    this.emitMetrics(true);
  }

  public recordDelta(deltaSec: number): AdaptivePerfMetrics {
    // Clamp delta between 1ms and 250ms to ignore huge pauses (e.g. background tab or devtools breakpoint)
    const clampedDelta = Math.max(0.001, Math.min(0.25, deltaSec));

    // Detect dropped frame (>24ms while aiming for 60 FPS / 16.6ms)
    if (clampedDelta > 0.024) {
      this.droppedFramesCount++;
    }

    // Update circular buffer and running sum
    const oldVal = this.deltas[this.head] ?? 0;
    this.runningSum -= oldVal;
    this.deltas[this.head] = clampedDelta;
    this.runningSum += clampedDelta;

    this.head = (this.head + 1) % this.windowSize;
    if (this.count < this.windowSize) {
      this.count++;
    }

    const avgDeltaMs = (this.runningSum / this.count) * 1000;
    const fps = Math.max(1, Math.min(120, Math.round(1000 / (avgDeltaMs || 16.667))));

    let tierChanged = false;

    if (this.enabled) {
      // Evaluate Downgrades
      if (this.tier === 0 && avgDeltaMs >= this.downgradeTier1DeltaMs) {
        this.consecutiveDowngrades++;
        this.consecutiveUpgrades = 0;
        if (this.consecutiveDowngrades >= this.minFramesForDowngrade) {
          this.tier = 1;
          this.consecutiveDowngrades = 0;
          tierChanged = true;
        }
      } else if (this.tier === 1 && avgDeltaMs >= this.downgradeTier2DeltaMs) {
        this.consecutiveDowngrades++;
        this.consecutiveUpgrades = 0;
        if (this.consecutiveDowngrades >= this.minFramesForDowngrade) {
          this.tier = 2;
          this.consecutiveDowngrades = 0;
          tierChanged = true;
        }
      }
      // Evaluate Upgrades (Recovery)
      else if (this.tier === 2 && avgDeltaMs <= this.upgradeTier1DeltaMs) {
        this.consecutiveUpgrades++;
        this.consecutiveDowngrades = 0;
        if (this.consecutiveUpgrades >= this.minFramesForUpgrade) {
          this.tier = 1;
          this.consecutiveUpgrades = 0;
          tierChanged = true;
        }
      } else if (this.tier === 1 && avgDeltaMs <= this.upgradeTier0DeltaMs) {
        this.consecutiveUpgrades++;
        this.consecutiveDowngrades = 0;
        if (this.consecutiveUpgrades >= this.minFramesForUpgrade) {
          this.tier = 0;
          this.consecutiveUpgrades = 0;
          tierChanged = true;
        }
      } else {
        // In stable zone: decay counters gently
        this.consecutiveDowngrades = Math.max(0, this.consecutiveDowngrades - 1);
        this.consecutiveUpgrades = Math.max(0, this.consecutiveUpgrades - 1);
      }
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (tierChanged || now - this.lastEmitTime >= this.emitIntervalMs) {
      this.lastEmitTime = now;
      this.emitMetrics(false, fps, avgDeltaMs);
    }

    return {
      fps,
      avgDeltaMs,
      tier: this.enabled ? this.tier : 0,
      isAdaptiveActive: this.enabled,
      droppedFramesCount: this.droppedFramesCount,
    };
  }

  public getMetrics(): AdaptivePerfMetrics {
    const avgDeltaMs = this.count > 0 ? (this.runningSum / this.count) * 1000 : 16.667;
    const fps = Math.max(1, Math.min(120, Math.round(1000 / (avgDeltaMs || 16.667))));
    return {
      fps,
      avgDeltaMs,
      tier: this.enabled ? this.tier : 0,
      isAdaptiveActive: this.enabled,
      droppedFramesCount: this.droppedFramesCount,
    };
  }

  private emitMetrics(force = false, fpsOverride?: number, avgDeltaMsOverride?: number): void {
    const metrics = this.getMetrics();
    const payload: AdaptivePerfMetrics = {
      ...metrics,
      fps: fpsOverride ?? metrics.fps,
      avgDeltaMs: avgDeltaMsOverride ?? metrics.avgDeltaMs,
    };
    emit<AdaptivePerfMetrics>('starbloom:adaptiveperf', payload);
  }
}

// Global Singleton Instance
export const globalAdaptiveTracker = new AdaptivePerformanceTracker();

export function getAdaptiveTier(): PerformanceTier {
  return globalAdaptiveTracker.getTier();
}

export function isAdaptiveActive(): boolean {
  return globalAdaptiveTracker.isEnabled();
}

export function setAdaptiveActive(active: boolean): void {
  globalAdaptiveTracker.setEnabled(active);
}

export function recordAdaptiveFrame(deltaSec: number): AdaptivePerfMetrics {
  return globalAdaptiveTracker.recordDelta(deltaSec);
}

export function resetAdaptivePerformance(): void {
  globalAdaptiveTracker.reset();
}
