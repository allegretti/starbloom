import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  AdaptivePerformanceTracker,
  getAdaptiveTier,
  setAdaptiveActive,
  recordAdaptiveFrame,
  resetAdaptivePerformance,
  AdaptivePerfMetrics,
} from '@/lib/adaptivePerformance';

describe('AdaptivePerformanceTracker', () => {
  let tracker: AdaptivePerformanceTracker;

  beforeEach(() => {
    vi.clearAllMocks();
    resetAdaptivePerformance();
    tracker = new AdaptivePerformanceTracker({
      windowSize: 10,
      minFramesForDowngrade: 5,
      minFramesForUpgrade: 10,
      downgradeTier1DeltaMs: 20, // 50 FPS
      downgradeTier2DeltaMs: 25, // 40 FPS
      upgradeTier1DeltaMs: 18, // 55 FPS
      upgradeTier0DeltaMs: 16, // 62.5 FPS
      emitIntervalMs: 100,
    });
  });

  it('starts disabled with Tier 0 and default 60 FPS', () => {
    expect(tracker.isEnabled()).toBe(false);
    expect(tracker.getTier()).toBe(0);
    const metrics = tracker.getMetrics();
    expect(metrics.fps).toBe(60);
    expect(metrics.tier).toBe(0);
    expect(metrics.isAdaptiveActive).toBe(false);
    expect(metrics.droppedFramesCount).toBe(0);
  });

  it('remains in Tier 0 while disabled even under heavy frame times', () => {
    tracker.setEnabled(false);
    for (let i = 0; i < 30; i++) {
      tracker.recordDelta(0.04); // 40ms = 25 FPS
    }
    expect(tracker.getTier()).toBe(0);
  });

  it('transitions to Tier 1 under sustained moderate load when enabled', () => {
    tracker.setEnabled(true);

    // 4 frames at 22ms (under threshold of 5 consecutive frames)
    for (let i = 0; i < 4; i++) {
      tracker.recordDelta(0.022);
      expect(tracker.getTier()).toBe(0);
    }

    // 5th frame reaches minFramesForDowngrade
    const metrics = tracker.recordDelta(0.022);
    expect(metrics.tier).toBe(1);
    expect(tracker.getTier()).toBe(1);
  });

  it('transitions to Tier 2 under severe load and recovers with hysteresis', () => {
    tracker.setEnabled(true);

    // Downgrade to Tier 1
    for (let i = 0; i < 5; i++) {
      tracker.recordDelta(0.022);
    }
    expect(tracker.getTier()).toBe(1);

    // Severe load: 28ms (> 25ms threshold)
    // Feeds frames until moving average surpasses 25ms and triggers Tier 2
    let severeFrames = 0;
    while (tracker.getTier() < 2 && severeFrames < 30) {
      tracker.recordDelta(0.028);
      severeFrames++;
    }
    expect(tracker.getTier()).toBe(2);

    // Recovery to Tier 1: feeds 16ms frames until recovery triggers
    let recoverFramesT1 = 0;
    while (tracker.getTier() > 1 && recoverFramesT1 < 50) {
      tracker.recordDelta(0.016);
      recoverFramesT1++;
    }
    expect(tracker.getTier()).toBe(1);

    // Recovery to Tier 0: feeds 15ms frames until full fidelity recovers
    let recoverFramesT0 = 0;
    while (tracker.getTier() > 0 && recoverFramesT0 < 50) {
      tracker.recordDelta(0.015);
      recoverFramesT0++;
    }
    expect(tracker.getTier()).toBe(0);
  });

  it('tracks dropped frames count when delta exceeds 24ms', () => {
    tracker.setEnabled(true);
    tracker.recordDelta(0.016); // Normal
    expect(tracker.getMetrics().droppedFramesCount).toBe(0);

    tracker.recordDelta(0.026); // Dropped
    tracker.recordDelta(0.03); // Dropped
    expect(tracker.getMetrics().droppedFramesCount).toBe(2);
  });

  it('resets all metrics and counters when reset() is called', () => {
    tracker.setEnabled(true);
    for (let i = 0; i < 5; i++) {
      tracker.recordDelta(0.028);
    }
    expect(tracker.getTier()).toBe(1);
    expect(tracker.getMetrics().droppedFramesCount).toBeGreaterThan(0);

    tracker.reset();
    expect(tracker.getTier()).toBe(0);
    expect(tracker.getMetrics().droppedFramesCount).toBe(0);
  });

  it('dispatches starbloom:adaptiveperf event on tier change', () => {
    const listener = vi.fn();
    window.addEventListener('starbloom:adaptiveperf', listener);

    tracker.setEnabled(true);
    expect(listener).toHaveBeenCalled();

    for (let i = 0; i < 5; i++) {
      tracker.recordDelta(0.022);
    }
    const lastCall = listener.mock.calls[listener.mock.calls.length - 1];
    const detail = (lastCall[0] as CustomEvent<AdaptivePerfMetrics>).detail;
    expect(detail.tier).toBe(1);

    window.removeEventListener('starbloom:adaptiveperf', listener);
  });

  it('global singleton functions work correctly', () => {
    setAdaptiveActive(false);
    expect(getAdaptiveTier()).toBe(0);

    setAdaptiveActive(true);
    recordAdaptiveFrame(0.016);
    expect(getAdaptiveTier()).toBe(0);

    resetAdaptivePerformance();
    expect(getAdaptiveTier()).toBe(0);
  });
});
