import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StatusBar, { GraphMetricsDetail, CameraDistanceDetail } from './StatusBar';
import * as physicsControl from '@/components/canvas/physicsControl';
import { SettingsProvider } from '@/context/SettingsContext';

const mockPush = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    push: mockPush,
  }),
}));

vi.mock('@react-three/drei', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/drei')>();
  const { useEffect } = await import('react');

  return {
    ...actual,
    Stats: ({ parent, className }: { parent?: { current: HTMLElement | null }; className?: string }) => {
      useEffect(() => {
        if (!parent?.current) return;
        const graph = document.createElement('div');
        if (className) graph.className = className;
        parent.current.appendChild(graph);
        return () => graph.remove();
      }, [className, parent]);
      return null;
    },
  };
});

/** Let the audit-report request on mount settle inside `act`. */
async function flushAsyncUpdates() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderStatusBar(props: { pathname?: string } = {}) {
  // StatusBar reads and writes StarBloomSettings, so it always renders inside the provider.
  const result = render(
    <SettingsProvider>
      <StatusBar {...props} />
    </SettingsProvider>,
  );
  await flushAsyncUpdates();
  return result;
}

function firePointerEvent(target: Element | Window, type: string, init: Record<string, number>) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, init);
  fireEvent(target, event);
}

describe('StatusBar', () => {
  beforeEach(() => {
    localStorage.clear();
    // The status bar fetches the audit report on mount; tests must not hit the
    // network, so the request resolves deterministically to "no report".
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })),
    );
  });

  it('renders status bar with metrics and controls', async () => {
    await renderStatusBar();

    expect(screen.getByTestId('status-bar')).toBeDefined();
    expect(screen.getByText('nodes')).toBeDefined();
    expect(screen.queryByText('links')).toBeNull();
    expect(screen.getByText('Fit Screen')).toBeDefined();
    expect(screen.queryByTestId('dev-fps-button')).toBeNull();
  });

  it('renders the auto-quality control with target options on 3D scenes', async () => {
    await renderStatusBar();

    const control = screen.getByTestId('auto-quality-control');
    expect(control).toBeTruthy();

    // Auto-quality is on by default, so the chip starts enabled.
    const toggle = screen.getByTestId('auto-quality-toggle');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(toggle.textContent).toContain('Auto-Quality');

    const select = screen.getByTestId('auto-quality-target') as HTMLSelectElement;
    expect(select.value).toBe('30');
    expect(Array.from(select.options).map((option) => Number(option.value))).toEqual([20, 30, 60, 120]);
  });

  it('toggles auto-quality from the status bar', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ autoQuality: false }));
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const toggle = screen.getByTestId('auto-quality-toggle');
    fireEvent.click(toggle);

    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    expect(toggle.textContent).toContain('Auto-Quality');
  });

  it('hides the auto-quality control in 2D mode', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '2d' }));
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    expect(screen.queryByTestId('auto-quality-control')).toBeNull();
  });

  it('hides the auto-quality control when the status bar setting is off', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ showAutoQualityStatusBar: false }));
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    expect(screen.queryByTestId('auto-quality-control')).toBeNull();
  });

  it('relaxes quality when auto-quality sees sustained low FPS', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      localStorage.setItem(
        'starbloom:settings:v1',
        JSON.stringify({
          autoQuality: true,
          autoQualityTargetFps: 60,
          autoQualityDegradationTolerance: 80,
          showArchitectureMesh: true,
        }),
      );

      let nextFrame: FrameRequestCallback | null = null;
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        nextFrame = callback;
        return 1;
      });
      vi.stubGlobal('cancelAnimationFrame', () => undefined);

      render(
        <SettingsProvider>
          <StatusBar />
        </SettingsProvider>,
      );

      act(() => {
        let timestamp = 0;
        for (let frame = 0; frame < 50; frame++) {
          const callback = nextFrame;
          if (!callback) break;
          nextFrame = null;
          callback(timestamp);
          timestamp += 50;
          vi.advanceTimersByTime(50);
        }
      });

      const stored = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}');
      expect(stored.showArchitectureMesh).toBe(false);
      expect(screen.getByRole('status').textContent).toBe('Auto-quality relaxed: architecture mesh');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('restores quality when FPS stays well above the target through the observation window', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      localStorage.setItem(
        'starbloom:settings:v1',
        JSON.stringify({
          autoQuality: true,
          autoQualityTargetFps: 30,
          autoQualityRestorationTolerance: 110,
          autoQualityObservationSeconds: 5,
          showSparkles: false,
        }),
      );
      localStorage.setItem(
        'starbloom:auto-quality:stack:v1',
        JSON.stringify([{ stepId: 'sparkles', applied: { showSparkles: false }, previous: { showSparkles: true } }]),
      );

      let nextFrame: FrameRequestCallback | null = null;
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        nextFrame = callback;
        return 1;
      });
      vi.stubGlobal('cancelAnimationFrame', () => undefined);

      render(
        <SettingsProvider>
          <StatusBar />
        </SettingsProvider>,
      );

      act(() => {
        let timestamp = 0;
        for (let frame = 0; frame < 380; frame++) {
          const callback = nextFrame;
          if (!callback) break;
          nextFrame = null;
          callback(timestamp);
          timestamp += 1000 / 60;
          vi.advanceTimersByTime(17);
        }
      });

      const stored = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}');
      expect(stored.showSparkles).toBe(true);
      expect(screen.getByRole('status').textContent).toBe('Auto-quality restored: sparkles');
      expect(JSON.parse(localStorage.getItem('starbloom:auto-quality:stack:v1') || '[]')).toEqual([]);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('only shows the FPS control in dev mode and opens the performance panel', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ devMode: true }));
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );

    const fpsButton = await screen.findByTestId('dev-fps-button');
    await waitFor(() => expect(fpsButton.textContent).toMatch(/\d+ FPS/));
    expect(screen.queryByTestId('performance-stats-panel')).toBeNull();

    fireEvent.click(fpsButton);
    expect(screen.getByRole('region', { name: 'Performance monitor' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'PERFORMANCE' })).toBeTruthy();
    expect(screen.getByTestId('statsjs-container')).toBeTruthy();
    expect(screen.getByTestId('performance-stats-panel').closest('footer')).toBeNull();
    const statsGraph = screen.getByTestId('statsjs-container').querySelector<HTMLElement>('.starbloom-stats-graph');
    expect(statsGraph).toBeTruthy();
    await waitFor(() => {
      expect(statsGraph?.style.width).toBe('80px');
      expect(statsGraph?.style.height).toBe('48px');
    });

    const panel = screen.getByTestId('performance-stats-panel');
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
      x: 400,
      y: 250,
      left: 400,
      top: 250,
      right: 624,
      bottom: 400,
      width: 224,
      height: 150,
      toJSON: () => ({}),
    });
    const dragHandle = screen.getByRole('heading', { name: 'PERFORMANCE' }).closest('header');
    expect(dragHandle).toBeTruthy();
    firePointerEvent(dragHandle as HTMLElement, 'pointerdown', {
      button: 0,
      pointerId: 1,
      clientX: 420,
      clientY: 270,
    });
    firePointerEvent(window, 'pointermove', { pointerId: 1, clientX: 470, clientY: 300 });
    firePointerEvent(window, 'pointerup', { pointerId: 1 });
    expect(panel.style.left).toBe('450px');
    expect(panel.style.top).toBe('280px');
    expect(JSON.parse(localStorage.getItem('starbloom:performance-panel-position:v1') || '{}')).toEqual({
      left: 450,
      top: 280,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close performance monitor' }));
    expect(screen.queryByTestId('performance-stats-panel')).toBeNull();
    fireEvent.click(fpsButton);
    expect(screen.getByTestId('performance-stats-panel').style.left).toBe('450px');
    expect(screen.getByTestId('performance-stats-panel').style.top).toBe('280px');
  });

  it('updates the node count and physics state on starbloom:graphmetrics event', async () => {
    await renderStatusBar();

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('starbloom:graphmetrics', {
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
    expect(screen.queryByText('38')).toBeNull();
    expect(screen.getByText('Physics Settled')).toBeDefined();
  });

  it('places the physics chip after auto-quality and before the mesh control', async () => {
    await renderStatusBar();

    const autoQuality = screen.getByTestId('auto-quality-control');
    const physics = screen.getByTestId('physics-status-button');
    const mesh = screen.getByTestId('architecture-mesh-button');

    expect(autoQuality.compareDocumentPosition(physics) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(physics.compareDocumentPosition(mesh) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('calls unfreezePhysics when physics status chip is clicked', async () => {
    const unfreezeSpy = vi.spyOn(physicsControl, 'unfreezePhysics');
    await renderStatusBar();

    const physicsBtn = screen.getByText('Physics Active');
    fireEvent.click(physicsBtn);

    expect(unfreezeSpy).toHaveBeenCalledTimes(1);
    unfreezeSpy.mockRestore();
  });

  it('updates zoom percentage on starbloom:cameradistance event', async () => {
    await renderStatusBar();

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('starbloom:graphmetrics', {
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
        new CustomEvent<CameraDistanceDetail>('starbloom:cameradistance', {
          detail: {
            distance: 25, // 50 / 25 * 100 = 200%
          },
        }),
      );
    });

    const scrubber = screen.getByLabelText('Zoom percentage scrubber');
    expect(scrubber.textContent).toBe('200%');
  });

  it('clamps zoom percentage to minimum 12% and maximum 1000%', async () => {
    await renderStatusBar();

    act(() => {
      window.dispatchEvent(
        new CustomEvent<GraphMetricsDetail>('starbloom:graphmetrics', {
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
        new CustomEvent<CameraDistanceDetail>('starbloom:cameradistance', {
          detail: { distance: 1000 }, // 50 / 1000 = 5% -> clamped to 12%
        }),
      );
    });
    expect(scrubber.textContent).toBe('12%');

    // Test maximum clamping (1000%)
    act(() => {
      window.dispatchEvent(
        new CustomEvent<CameraDistanceDetail>('starbloom:cameradistance', {
          detail: { distance: 2 }, // 50 / 2 = 2500% -> clamped to 1000%
        }),
      );
    });
    expect(scrubber.textContent).toBe('1000%');
  });

  it('dispatches only starbloom:fitcamera on Fit Screen click', async () => {
    const fitCameraSpy = vi.fn();
    const cameraZoomSpy = vi.fn();

    window.addEventListener('starbloom:fitcamera', fitCameraSpy);
    window.addEventListener('starbloom:camerazoom', cameraZoomSpy);

    await renderStatusBar();

    const fitBtn = screen.getByText('Fit Screen');
    fireEvent.click(fitBtn);

    expect(fitCameraSpy).toHaveBeenCalledTimes(1);
    expect(cameraZoomSpy).not.toHaveBeenCalled();

    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
    window.removeEventListener('starbloom:camerazoom', cameraZoomSpy);
  });

  it('dispatches step zoom events on + and - button clicks', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('starbloom:camerazoom', zoomHandler);

    await renderStatusBar();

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

    window.removeEventListener('starbloom:camerazoom', zoomHandler);
  });

  it('dispatches preset zoom when option is chosen from dropdown', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('starbloom:camerazoom', zoomHandler);

    await renderStatusBar();

    const select = screen.getByLabelText('Scale presets');
    fireEvent.change(select, { target: { value: '150' } });

    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'preset', value: 150 },
      }),
    );

    window.removeEventListener('starbloom:camerazoom', zoomHandler);
  });

  it('triggers fit screen on F key press', async () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    await renderStatusBar();

    fireEvent.keyDown(window, { key: 'f' });
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('toggles architecture mesh on A key press', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('starbloom:togglemesh', toggleSpy);

    await renderStatusBar();

    fireEvent.keyDown(window, { key: 'a' });
    expect(toggleSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { enabled: true },
      }),
    );

    window.removeEventListener('starbloom:togglemesh', toggleSpy);
  });

  it('dispatches scrub zoom events on mouse dragging over the scrubber', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('starbloom:camerazoom', zoomHandler);

    await renderStatusBar();

    const scrubber = screen.getByLabelText('Zoom percentage scrubber');
    fireEvent.mouseDown(scrubber, { clientX: 100, button: 0 });
    fireEvent.mouseMove(window, { clientX: 120 });
    fireEvent.mouseUp(window);

    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'scrub', value: 20 },
      }),
    );

    window.removeEventListener('starbloom:camerazoom', zoomHandler);
  });

  it('no longer offers video recording: export lives on /video', async () => {
    await renderStatusBar({ pathname: '/timeline' });

    // The Record button and its modal are gone from the status bar for good.
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    expect(screen.queryByTestId('video-export-dialog')).toBeNull();

    // `V` no longer opens an export modal from anywhere in the bar.
    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.queryByTestId('video-export-dialog')).toBeNull();
  });

  it('navigates to /diagnostics on starbloom:openauditmodal custom event', async () => {
    mockPush.mockClear();
    await renderStatusBar();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:openauditmodal'));
    });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=security');
  });

  it('renders presentation mode Auto-Tour button and dispatches toggle event on click', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('starbloom:presentationtoggle', toggleSpy);

    await renderStatusBar();

    const presentationBtn = screen.getByTestId('presentation-mode-button');
    expect(presentationBtn).toBeDefined();
    expect(presentationBtn.textContent).toContain('Auto-Tour');

    fireEvent.click(presentationBtn);
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(toggleSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { active: true },
      }),
    );

    window.removeEventListener('starbloom:presentationtoggle', toggleSpy);
  });

  it('toggles presentation mode on P key press and stops on Escape', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('starbloom:presentationtoggle', toggleSpy);

    await renderStatusBar();

    // Press P to toggle on
    fireEvent.keyDown(window, { key: 'p' });
    expect(toggleSpy).toHaveBeenCalledTimes(1);
    expect(toggleSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { active: true },
      }),
    );

    // Simulate presentation mode being active
    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:presentationstate', {
          detail: {
            active: true,
            paused: false,
            currentWaypointIndex: 0,
            totalWaypoints: 4,
            currentWaypoint: { id: 'root', label: 'Project Root', kind: 'root', description: 'Central hub' },
            phase: 'dwell',
            progress: 0,
          },
        }),
      );
    });

    expect(screen.getByTestId('presentation-hud')).toBeDefined();
    expect(screen.getByTestId('presentation-mode-button').textContent).toContain('Touring');

    // Press Escape to toggle off
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggleSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { active: false },
      }),
    );

    window.removeEventListener('starbloom:presentationtoggle', toggleSpy);
  });

  it('no longer reacts to T: the Time Machine panel is gone', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('starbloom:timemachinetoggle', toggleSpy);

    await renderStatusBar();

    expect(screen.queryByTestId('time-machine-button')).toBeNull();
    fireEvent.keyDown(window, { key: 't' });
    expect(toggleSpy).not.toHaveBeenCalled();

    window.removeEventListener('starbloom:timemachinetoggle', toggleSpy);
  });

  it('renders ViewMode selector and switches between 3D, 2D, and ISO modes', async () => {
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const select = screen.getByTestId('view-mode-select') as HTMLSelectElement;
    expect(select.value).toBe('3d');

    // Selecting 2D switches to 2D
    act(() => {
      fireEvent.change(select, { target: { value: '2d' } });
    });
    expect(select.value).toBe('2d');

    // Pressing '3' switches back to 3D
    act(() => {
      fireEvent.keyDown(window, { key: '3' });
    });
    expect(select.value).toBe('3d');

    // Selecting ISO switches to isometric
    act(() => {
      fireEvent.change(select, { target: { value: 'isometric' } });
    });
    expect(select.value).toBe('isometric');

    // Pressing '2' switches to 2D
    act(() => {
      fireEvent.keyDown(window, { key: '2' });
    });
    expect(select.value).toBe('2d');
  });

  it('renders contextual items depending on the route', async () => {
    // Project page (/)
    const { unmount: unmountProject } = await renderStatusBar({ pathname: '/' });
    const meshBtn = screen.getByTestId('architecture-mesh-button');
    const weightBtn = screen.getByTestId('proportional-sizing-button');
    expect(meshBtn).toBeDefined();
    expect(weightBtn).toBeDefined();
    expect(screen.queryByTestId('navigator-button')).toBeNull();
    // Verify Weight is placed after Mesh
    expect(meshBtn.compareDocumentPosition(weightBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('time-machine-button')).toBeNull();
    expect(screen.getByTestId('presentation-mode-button')).toBeDefined();
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    unmountProject();

    // Timeline page (/timeline)
    const { unmount: unmountTimeline } = await renderStatusBar({ pathname: '/timeline' });
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    expect(screen.getByTestId('timeline-history-toggle')).toBeDefined();
    expect(screen.getByTestId('timeline-mode-toggle')).toBeDefined();
    expect(screen.getByTestId('timeline-mode-toggle').textContent).toContain('Time');
    fireEvent.click(screen.getByTestId('timeline-mode-toggle'));
    expect(screen.getByTestId('timeline-mode-toggle').textContent).toContain('Commits');
    expect(screen.getByTestId('timeline-avatar-toggle')).toBeDefined();
    expect(screen.getByTestId('proportional-sizing-button')).toBeDefined();
    expect(screen.queryByTestId('architecture-mesh-button')).toBeNull();
    expect(screen.queryByTestId('radar-minimap-button')).toBeNull();
    unmountTimeline();

    // Settings page (/settings)
    await renderStatusBar({ pathname: '/settings' });
    expect(screen.queryByText(/Engine & Workspace Settings/i)).toBeNull();
    expect(screen.queryByTestId('architecture-mesh-button')).toBeNull();
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    expect(screen.queryByTestId('proportional-sizing-button')).toBeNull();
  });

  it('shows the 2D navigator switch only in 2D mode', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '2d' }));
    const navigatorSpy = vi.fn();
    window.addEventListener('starbloom:navigatortoggle', navigatorSpy);

    render(
      <SettingsProvider>
        <StatusBar pathname='/' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const navBtn = screen.getByTestId('navigator-button');
    expect(navBtn).toBeTruthy();
    // Auto-quality and Auto-Tour are hidden in 2D mode.
    expect(screen.queryByTestId('auto-quality-control')).toBeNull();
    expect(screen.queryByTestId('presentation-mode-button')).toBeNull();

    // D3 unified mode selector renders in 2D mode with 4 options
    const d3Select = screen.getByTestId('d3-mode-select') as HTMLSelectElement;
    expect(d3Select.value).toBe('classic:force');
    expect(Array.from(d3Select.options).map((o) => o.value)).toEqual([
      'classic:force',
      'classic:radial',
      'deluxe:force',
      'deluxe:radial',
    ]);

    fireEvent.change(d3Select, { target: { value: 'classic:radial' } });
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3Layout).toBe('radial');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3NodeStyle).toBe('classic');

    fireEvent.change(d3Select, { target: { value: 'deluxe:force' } });
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3Layout).toBe('force');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3NodeStyle).toBe('deluxe');

    fireEvent.change(d3Select, { target: { value: 'deluxe:radial' } });
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3Layout).toBe('radial');
    expect(JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}').d3NodeStyle).toBe('deluxe');

    fireEvent.click(navBtn);
    expect(navigatorSpy).toHaveBeenCalled();

    window.removeEventListener('starbloom:navigatortoggle', navigatorSpy);
  });

  it('hides the D3 mode selector in 3D mode while showing Auto-Tour', async () => {
    await renderStatusBar({ pathname: '/' });

    expect(screen.queryByTestId('d3-mode-select')).toBeNull();
    expect(screen.getByTestId('presentation-mode-button')).toBeDefined();
  });

  it('ignores the P shortcut in 2D mode while allowing it in 3D mode', async () => {
    const presentationSpy = vi.fn();
    window.addEventListener('starbloom:presentationtoggle', presentationSpy);

    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '2d' }));
    const { unmount } = render(
      <SettingsProvider>
        <StatusBar pathname='/' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    fireEvent.keyDown(window, { key: 'p' });
    expect(presentationSpy).not.toHaveBeenCalled();
    unmount();

    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '3d' }));
    await renderStatusBar({ pathname: '/' });
    fireEvent.keyDown(window, { key: 'p' });
    expect(presentationSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('starbloom:presentationtoggle', presentationSpy);
  });

  it('always switches d3NodeStyle to classic when entering 2D mode from 3D/ISO', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '3d', d3NodeStyle: 'deluxe' }));
    render(
      <SettingsProvider>
        <StatusBar pathname='/' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    act(() => {
      fireEvent.change(screen.getByTestId('view-mode-select'), { target: { value: '2d' } });
    });

    const stored = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}');
    expect(stored.viewMode).toBe('2d');
    expect(stored.d3NodeStyle).toBe('classic');
    expect((screen.getByTestId('d3-mode-select') as HTMLSelectElement).value).toBe('classic:force');
  });

  it('toggles proportional sizing when clicking the proportional-sizing-button', async () => {
    render(
      <SettingsProvider>
        <StatusBar pathname='/' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const btn = screen.getByTestId('proportional-sizing-button');
    expect(btn).toBeDefined();

    // Initially active by default (cyan styling)
    expect(btn.className).toContain('border-cyan-400/50');

    // Click to toggle off
    act(() => {
      fireEvent.click(btn);
    });
    expect(btn.className).not.toContain('border-cyan-400/50');

    // Click to toggle on
    act(() => {
      fireEvent.click(btn);
    });
    expect(btn.className).toContain('border-cyan-400/50');
  });

  it('renders vscode-style diagnostics error/warning indicator and navigates to /diagnostics without opening a modal', async () => {
    mockPush.mockClear();
    await renderStatusBar();

    const indicator = screen.getByTestId('status-diagnostics-indicator');
    expect(indicator).toBeDefined();

    const errorsBtn = screen.getByTestId('status-errors-button');
    const warningsBtn = screen.getByTestId('status-warnings-button');
    expect(errorsBtn).toBeDefined();
    expect(warningsBtn).toBeDefined();

    // Clicking error button navigates directly to diagnostics
    fireEvent.click(errorsBtn);
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=security');

    // Dispatch starbloom:openqualitymodal event navigates directly to quality tab
    mockPush.mockClear();
    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:openqualitymodal'));
    });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=quality');
  });

  it('ignores modifier key combos so browser shortcuts are not hijacked', async () => {
    const fitSpy = vi.fn();
    const meshSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitSpy);
    window.addEventListener('starbloom:togglemesh', meshSpy);
    try {
      await renderStatusBar();
      fireEvent.keyDown(window, { key: 'f', metaKey: true });
      fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'p', altKey: true });
      expect(fitSpy).not.toHaveBeenCalled();
      expect(meshSpy).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('starbloom:fitcamera', fitSpy);
      window.removeEventListener('starbloom:togglemesh', meshSpy);
    }
  });

  it('hides view-mode and 2D D3 selectors on /timeline and /video even when viewMode is 2d', async () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '2d' }));
    const { unmount } = render(
      <SettingsProvider>
        <StatusBar pathname='/timeline' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();
    expect(screen.queryByTestId('view-mode-select')).toBeNull();
    expect(screen.queryByTestId('d3-mode-select')).toBeNull();
    unmount();

    render(
      <SettingsProvider>
        <StatusBar pathname='/video' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();
    expect(screen.queryByTestId('view-mode-select')).toBeNull();
    expect(screen.queryByTestId('d3-mode-select')).toBeNull();
  });

  it('hides and disables auto-quality on /video even under sustained low FPS', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      localStorage.setItem(
        'starbloom:settings:v1',
        JSON.stringify({
          autoQuality: true,
          showAutoQualityStatusBar: true,
          autoQualityTargetFps: 60,
          autoQualityDegradationTolerance: 80,
          showArchitectureMesh: true,
        }),
      );

      let nextFrame: FrameRequestCallback | null = null;
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        nextFrame = callback;
        return 1;
      });
      vi.stubGlobal('cancelAnimationFrame', () => undefined);

      render(
        <SettingsProvider>
          <StatusBar pathname='/video' />
        </SettingsProvider>,
      );

      expect(screen.queryByTestId('auto-quality-control')).toBeNull();

      act(() => {
        let timestamp = 0;
        for (let frame = 0; frame < 50; frame++) {
          const callback = nextFrame;
          if (!callback) break;
          nextFrame = null;
          callback(timestamp);
          timestamp += 50;
          vi.advanceTimersByTime(50);
        }
      });

      const stored = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}');
      expect(stored.showArchitectureMesh).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
