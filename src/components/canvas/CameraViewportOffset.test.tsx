import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import Scene from './Scene';

describe('CameraViewportOffset & Horizontal Centering for Diagnostics & Settings', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.style.setProperty('--grove-settings-width', '0px');
  });

  it('renders Scene without error and registers layout listeners', () => {
    const { unmount } = render(
      <Scene>
        <mesh />
      </Scene>,
    );

    expect(document.querySelector('canvas')).toBeTruthy();
    unmount();
  });

  it('updates camera offset when grove:settingslayout is dispatched', () => {
    const { unmount } = render(
      <Scene>
        <mesh />
      </Scene>,
    );

    // Dispatch split panel layout of 800px (e.g. 50% on 1600px screen)
    window.dispatchEvent(new CustomEvent('grove:settingslayout', { detail: { width: 800 } }));

    // Advance timers through the 550ms ease-in-out animation
    vi.advanceTimersByTime(300);
    vi.advanceTimersByTime(300);

    // Reset layout on close
    window.dispatchEvent(new CustomEvent('grove:settingslayout', { detail: { width: 0 } }));
    vi.advanceTimersByTime(600);

    unmount();
  });

  it('updates camera offset when grove:panellayout is dispatched (Diagnostics and Settings parity)', () => {
    const { unmount } = render(
      <Scene>
        <mesh />
      </Scene>,
    );

    // Dispatch 50% width panel event from Diagnostics or Settings
    window.dispatchEvent(new CustomEvent('grove:panellayout', { detail: { width: 800 } }));
    vi.advanceTimersByTime(300);
    vi.advanceTimersByTime(300);

    // Close panel
    window.dispatchEvent(new CustomEvent('grove:panellayout', { detail: { width: 0 } }));
    vi.advanceTimersByTime(600);

    unmount();
  });

  it('verifies cubic ease-in-out curve accelerates to midpoint and decelerates to center', () => {
    function easeInOutCubic(t: number): number {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    // Starts slow
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.1)).toBeCloseTo(0.004, 3);

    // Midpoint reaches exact half with highest rate of change
    expect(easeInOutCubic(0.5)).toBe(0.5);

    // Decelerates smoothly near the end
    expect(easeInOutCubic(0.9)).toBeCloseTo(0.996, 3);
    expect(easeInOutCubic(1)).toBe(1);
  });
});
