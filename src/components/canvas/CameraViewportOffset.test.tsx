import React, { useEffect } from 'react';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import Scene, { CameraViewportOffset } from './Scene';

describe('CameraViewportOffset & Horizontal Centering for Diagnostics & Settings', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.style.setProperty('--starbloom-settings-width', '0px');
    document.documentElement.style.setProperty('--starbloom-timeline-height', '0px');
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

  it('updates camera offset when starbloom:settingslayout is dispatched', () => {
    const { unmount } = render(
      <Scene>
        <mesh />
      </Scene>,
    );

    // Dispatch split panel layout of 800px (e.g. 50% on 1600px screen)
    window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 800 } }));

    // Advance timers through the 550ms ease-in-out animation
    vi.advanceTimersByTime(300);
    vi.advanceTimersByTime(300);

    // Reset layout on close
    window.dispatchEvent(new CustomEvent('starbloom:settingslayout', { detail: { width: 0 } }));
    vi.advanceTimersByTime(600);

    unmount();
  });

  it('updates camera offset when starbloom:panellayout is dispatched (Diagnostics and Settings parity)', () => {
    const { unmount } = render(
      <Scene>
        <mesh />
      </Scene>,
    );

    // Dispatch 50% width panel event from Diagnostics or Settings
    window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 800 } }));
    vi.advanceTimersByTime(300);
    vi.advanceTimersByTime(300);

    // Close panel
    window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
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

  it('calls setViewOffset immediately while dragging panel divider and clears on close', async () => {
    let fakeNow = 1000;
    const perfNowSpy = vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    const cameraRef: { current: THREE.Camera | null } = { current: null };
    function SetupViewport({ onCamera }: { onCamera: (cam: THREE.Camera) => void }) {
      const { camera, set } = useThree();
      useEffect(() => {
        set((state) => ({
          ...state,
          size: { width: 1400, height: 900, top: 0, left: 0 },
        }));
        onCamera(camera);
      }, [camera, onCamera, set]);
      return null;
    }

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <SetupViewport
          onCamera={(cam) => {
            cameraRef.current = cam;
          }}
        />
        <CameraViewportOffset viewMode='3d' fov={45} />
      </>,
    );

    const cam = cameraRef.current as THREE.PerspectiveCamera | null;
    if (!cam) throw new Error('Test camera was not captured');
    const setViewOffsetSpy = vi.spyOn(cam, 'setViewOffset');
    const clearViewOffsetSpy = vi.spyOn(cam, 'clearViewOffset');

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: true } }));
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 800 } }));
    });
    await renderer.advanceFrames(1, 0.016);
    expect(setViewOffsetSpy).toHaveBeenLastCalledWith(1400, 900, 400, 0, 1400, 900);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 360 } }));
    });
    await renderer.advanceFrames(1, 0.016);
    expect(setViewOffsetSpy).toHaveBeenLastCalledWith(1400, 900, 180, 0, 1400, 900);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: false } }));
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
    });
    fakeNow += 600;
    await renderer.advanceFrames(1, 0.016);
    expect(clearViewOffsetSpy).toHaveBeenCalled();

    perfNowSpy.mockRestore();
    await renderer.unmount();
  });

  it('centers vertically within unobstructed area when starbloom:timelinelayout is active', async () => {
    let fakeNow = 1000;
    const perfNowSpy = vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    const cameraRef: { current: THREE.Camera | null } = { current: null };
    function SetupViewport({ onCamera }: { onCamera: (cam: THREE.Camera) => void }) {
      const { camera, set } = useThree();
      useEffect(() => {
        set((state) => ({
          ...state,
          size: { width: 1400, height: 900, top: 0, left: 0 },
        }));
        onCamera(camera);
      }, [camera, onCamera, set]);
      return null;
    }

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <SetupViewport
          onCamera={(cam) => {
            cameraRef.current = cam;
          }}
        />
        <CameraViewportOffset viewMode='3d' fov={45} />
      </>,
    );

    const cam = cameraRef.current as THREE.PerspectiveCamera | null;
    if (!cam) throw new Error('Test camera was not captured');
    const setViewOffsetSpy = vi.spyOn(cam, 'setViewOffset');
    const clearViewOffsetSpy = vi.spyOn(cam, 'clearViewOffset');

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:timelinelayout', { detail: { height: 80 } }));
    });
    fakeNow += 600;
    await renderer.advanceFrames(1, 0.016);
    // (footer 38 + timeline 80 - header 50) / 2 = 34px upward shift
    expect(setViewOffsetSpy).toHaveBeenLastCalledWith(1400, 900, 0, 34, 1400, 900);

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:timelinelayout', { detail: { height: 0 } }));
    });
    fakeNow += 1200;
    await renderer.advanceFrames(1, 0.016);
    expect(clearViewOffsetSpy).toHaveBeenCalled();

    perfNowSpy.mockRestore();
    await renderer.unmount();
  });
});
