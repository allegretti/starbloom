import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StatusBar, { GraphMetricsDetail, CameraDistanceDetail } from './StatusBar';
import * as physicsControl from '@/components/canvas/physicsControl';

describe('StatusBar', () => {
  it('renders status bar with metrics and controls', () => {
    render(<StatusBar />);

    expect(screen.getByTestId('status-bar')).toBeDefined();
    expect(screen.getByText('nodes')).toBeDefined();
    expect(screen.getByText('links')).toBeDefined();
    expect(screen.getByText('Fit Screen')).toBeDefined();
  });

  it('updates node and link counts on grove:graphmetrics event', () => {
    render(<StatusBar />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('grove:graphmetrics', {
          detail: {
            nodesCount: 42,
            linksCount: 38,
            isPhysicsFrozen: true,
            fitDistance: 50,
          },
        }),
      );
    });

    expect(screen.getByText('42')).toBeDefined();
    expect(screen.getByText('38')).toBeDefined();
    expect(screen.getByText('Physics Settled')).toBeDefined();
  });

  it('calls unfreezePhysics when physics status chip is clicked', () => {
    const unfreezeSpy = vi.spyOn(physicsControl, 'unfreezePhysics');
    render(<StatusBar />);

    const physicsBtn = screen.getByText('Physics Active');
    fireEvent.click(physicsBtn);

    expect(unfreezeSpy).toHaveBeenCalledTimes(1);
    unfreezeSpy.mockRestore();
  });

  it('updates zoom percentage on grove:cameradistance event', () => {
    render(<StatusBar />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('grove:graphmetrics', {
          detail: {
            nodesCount: 10,
            linksCount: 9,
            isPhysicsFrozen: false,
            fitDistance: 50,
          },
        }),
      );
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent<CameraDistanceDetail>('grove:cameradistance', {
          detail: {
            distance: 25, // 50 / 25 * 100 = 200%
          },
        }),
      );
    });

    const scrubber = screen.getByLabelText('Zoom percentage scrubber');
    expect(scrubber.textContent).toBe('200%');
  });

  it('clamps zoom percentage to minimum 12% and maximum 1000%', () => {
    render(<StatusBar />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('grove:graphmetrics', {
          detail: {
            nodesCount: 10,
            linksCount: 9,
            isPhysicsFrozen: false,
            fitDistance: 50,
          },
        }),
      );
    });

    const scrubber = screen.getByLabelText('Zoom percentage scrubber');

    // Test minimum clamping (12%)
    act(() => {
      window.dispatchEvent(
        new CustomEvent<CameraDistanceDetail>('grove:cameradistance', {
          detail: { distance: 1000 }, // 50 / 1000 = 5% -> clamped to 12%
        }),
      );
    });
    expect(scrubber.textContent).toBe('12%');

    // Test maximum clamping (1000%)
    act(() => {
      window.dispatchEvent(
        new CustomEvent<CameraDistanceDetail>('grove:cameradistance', {
          detail: { distance: 2 }, // 50 / 2 = 2500% -> clamped to 1000%
        }),
      );
    });
    expect(scrubber.textContent).toBe('1000%');
  });

  it('dispatches grove:fitcamera and grove:camerazoom on Fit Screen click', () => {
    const fitCameraSpy = vi.fn();
    const cameraZoomSpy = vi.fn();

    window.addEventListener('grove:fitcamera', fitCameraSpy);
    window.addEventListener('grove:camerazoom', cameraZoomSpy);

    render(<StatusBar />);

    const fitBtn = screen.getByText('Fit Screen');
    fireEvent.click(fitBtn);

    expect(fitCameraSpy).toHaveBeenCalledTimes(1);
    expect(cameraZoomSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('grove:fitcamera', fitCameraSpy);
    window.removeEventListener('grove:camerazoom', cameraZoomSpy);
  });

  it('dispatches step zoom events on + and - button clicks', () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

    render(<StatusBar />);

    const zoomInBtn = screen.getByLabelText('Zoom In');
    const zoomOutBtn = screen.getByLabelText('Zoom Out');

    fireEvent.click(zoomInBtn);
    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'step', value: 1 },
      }),
    );

    fireEvent.click(zoomOutBtn);
    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'step', value: -1 },
      }),
    );

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });

  it('dispatches preset zoom when option is chosen from dropdown', () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

    render(<StatusBar />);

    const select = screen.getByLabelText('Scale presets');
    fireEvent.change(select, { target: { value: '150' } });

    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'preset', value: 150 },
      }),
    );

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });

  it('triggers fit screen on F key press', () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('grove:fitcamera', fitCameraSpy);

    render(<StatusBar />);

    fireEvent.keyDown(window, { key: 'f' });
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('grove:fitcamera', fitCameraSpy);
  });

  it('dispatches scrub zoom events on mouse dragging over the scrubber', () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

    render(<StatusBar />);

    const scrubber = screen.getByLabelText('Zoom percentage scrubber');
    fireEvent.mouseDown(scrubber, { clientX: 100, button: 0 });
    fireEvent.mouseMove(window, { clientX: 120 });
    fireEvent.mouseUp(window);

    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'scrub', value: 20 },
      }),
    );

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });
});
