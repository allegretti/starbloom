import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordingHud, { formatDuration } from '@/components/dom/VideoExport/RecordingHud';
import { I18nProvider } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import type { AdaptivePerfMetrics } from '@/lib/adaptivePerformance';

describe('RecordingHud component', () => {
  it('formats duration correctly', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(9)).toBe('00:09');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3600)).toBe('60:00');
  });

  it('renders duration and initial FPS', () => {
    const handleStop = vi.fn();
    render(
      <I18nProvider>
        <RecordingHud durationSec={42} fps={60} onStop={handleStop} />
      </I18nProvider>,
    );

    expect(screen.getByTestId('recording-timer').textContent).toContain('00:42');
    expect(screen.getByTestId('recording-fps-badge').textContent).toContain('60 FPS');
    expect(screen.getByTestId('recording-fps-badge').textContent).toContain('High Quality');

    const stopBtn = screen.getByTestId('stop-recording-button');
    fireEvent.click(stopBtn);
    expect(handleStop).toHaveBeenCalledTimes(1);
  });

  it('reacts dynamically to adaptive performance tier events', async () => {
    const handleStop = vi.fn();
    render(
      <I18nProvider>
        <RecordingHud durationSec={10} fps={60} onStop={handleStop} />
      </I18nProvider>,
    );

    // Initial state
    expect(screen.getByText(/High Quality/i)).toBeDefined();

    // Emit Tier 1 event (Balanced Mode)
    await act(async () => {
      emit<AdaptivePerfMetrics>('starbloom:adaptiveperf', {
        fps: 54,
        avgDeltaMs: 18.5,
        tier: 1,
        isAdaptiveActive: true,
        droppedFramesCount: 1,
      });
    });

    expect(screen.getByText(/54 FPS/i)).toBeDefined();
    expect(screen.getByText(/Balanced Mode/i)).toBeDefined();

    // Emit Tier 2 event (Performance Mode)
    await act(async () => {
      emit<AdaptivePerfMetrics>('starbloom:adaptiveperf', {
        fps: 42,
        avgDeltaMs: 23.8,
        tier: 2,
        isAdaptiveActive: true,
        droppedFramesCount: 4,
      });
    });

    expect(screen.getByText(/42 FPS/i)).toBeDefined();
    expect(screen.getByText(/Performance Mode/i)).toBeDefined();

    // Emit recovery back to Tier 0 (High Quality)
    await act(async () => {
      emit<AdaptivePerfMetrics>('starbloom:adaptiveperf', {
        fps: 60,
        avgDeltaMs: 16.6,
        tier: 0,
        isAdaptiveActive: true,
        droppedFramesCount: 4,
      });
    });

    expect(screen.getByText(/60 FPS/i)).toBeDefined();
    expect(screen.getByText(/High Quality/i)).toBeDefined();
  });
});
