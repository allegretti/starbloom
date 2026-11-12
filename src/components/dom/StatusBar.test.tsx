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
  // StatusBar reads and writes GroveSettings (screenshot resolution/output), so
  // it always renders inside the provider — exactly as the app does.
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
    localStorage.setItem('grove:settings:v1', JSON.stringify({ autoQuality: false }));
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
    localStorage.setItem('grove:settings:v1', JSON.stringify({ viewMode: '2d' }));
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    expect(screen.queryByTestId('auto-quality-control')).toBeNull();
  });

  it('hides the auto-quality control when the status bar setting is off', async () => {
    localStorage.setItem('grove:settings:v1', JSON.stringify({ showAutoQualityStatusBar: false }));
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
        'grove:settings:v1',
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

      const stored = JSON.parse(localStorage.getItem('grove:settings:v1') || '{}');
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
        'grove:settings:v1',
        JSON.stringify({
          autoQuality: true,
          autoQualityTargetFps: 30,
          autoQualityRestorationTolerance: 110,
          autoQualityObservationSeconds: 5,
          showSparkles: false,
        }),
      );
      localStorage.setItem(
        'grove:auto-quality:stack:v1',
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

      const stored = JSON.parse(localStorage.getItem('grove:settings:v1') || '{}');
      expect(stored.showSparkles).toBe(true);
      expect(screen.getByRole('status').textContent).toBe('Auto-quality restored: sparkles');
      expect(JSON.parse(localStorage.getItem('grove:auto-quality:stack:v1') || '[]')).toEqual([]);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('only shows the FPS control in dev mode and opens the performance panel', async () => {
    localStorage.setItem('grove:settings:v1', JSON.stringify({ devMode: true }));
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
    const statsGraph = screen.getByTestId('statsjs-container').querySelector<HTMLElement>('.grove-stats-graph');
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
    expect(JSON.parse(localStorage.getItem('grove:performance-panel-position:v1') || '{}')).toEqual({
      left: 450,
      top: 280,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Close performance monitor' }));
    expect(screen.queryByTestId('performance-stats-panel')).toBeNull();
    fireEvent.click(fpsButton);
    expect(screen.getByTestId('performance-stats-panel').style.left).toBe('450px');
    expect(screen.getByTestId('performance-stats-panel').style.top).toBe('280px');
  });

  it('updates the node count and physics state on grove:graphmetrics event', async () => {
    await renderStatusBar();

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

  it('updates zoom percentage on grove:cameradistance event', async () => {
    await renderStatusBar();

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

  it('clamps zoom percentage to minimum 12% and maximum 1000%', async () => {
    await renderStatusBar();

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

  it('dispatches grove:fitcamera and grove:camerazoom on Fit Screen click', async () => {
    const fitCameraSpy = vi.fn();
    const cameraZoomSpy = vi.fn();

    window.addEventListener('grove:fitcamera', fitCameraSpy);
    window.addEventListener('grove:camerazoom', cameraZoomSpy);

    await renderStatusBar();

    const fitBtn = screen.getByText('Fit Screen');
    fireEvent.click(fitBtn);

    expect(fitCameraSpy).toHaveBeenCalledTimes(1);
    expect(cameraZoomSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('grove:fitcamera', fitCameraSpy);
    window.removeEventListener('grove:camerazoom', cameraZoomSpy);
  });

  it('dispatches step zoom events on + and - button clicks', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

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

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });

  it('dispatches preset zoom when option is chosen from dropdown', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

    await renderStatusBar();

    const select = screen.getByLabelText('Scale presets');
    fireEvent.change(select, { target: { value: '150' } });

    expect(zoomHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { type: 'preset', value: 150 },
      }),
    );

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });

  it('triggers fit screen on F key press', async () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('grove:fitcamera', fitCameraSpy);

    await renderStatusBar();

    fireEvent.keyDown(window, { key: 'f' });
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('grove:fitcamera', fitCameraSpy);
  });

  it('toggles architecture mesh on A key press', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('grove:togglemesh', toggleSpy);

    await renderStatusBar();

    fireEvent.keyDown(window, { key: 'a' });
    expect(toggleSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { enabled: true },
      }),
    );

    window.removeEventListener('grove:togglemesh', toggleSpy);
  });

  it('dispatches scrub zoom events on mouse dragging over the scrubber', async () => {
    const zoomHandler = vi.fn();
    window.addEventListener('grove:camerazoom', zoomHandler);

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

    window.removeEventListener('grove:camerazoom', zoomHandler);
  });

  it('dispatches grove:capturescreenshot and shows shutter flash on screenshot button click', async () => {
    const screenshotSpy = vi.fn();
    window.addEventListener('grove:capturescreenshot', screenshotSpy);

    await renderStatusBar({ pathname: '/timeline' });

    const screenshotBtn = screen.getByLabelText('Capture screenshot');
    fireEvent.click(screenshotBtn);

    expect(screenshotSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { highRes: true, copyToClipboard: false },
      }),
    );
    expect(screen.getByTestId('shutter-flash')).toBeDefined();

    window.removeEventListener('grove:capturescreenshot', screenshotSpy);
  });

  it('drives the capture from the gear instant-setting popover', async () => {
    const screenshotSpy = vi.fn();
    window.addEventListener('grove:capturescreenshot', screenshotSpy);

    await renderStatusBar({ pathname: '/timeline' });

    // The gear is the only extra affordance next to the capture button.
    expect(screen.queryByTestId('screenshot-options-popover')).toBeNull();
    fireEvent.click(screen.getByTestId('screenshot-options-button'));
    const popover = screen.getByTestId('screenshot-options-popover');
    // The popover is portalled to <body>: the 38px status bar can never clip it.
    expect(popover.parentElement).toBe(document.body);

    // 4K Ultra HD is the default, so the first capture is already 2x.
    fireEvent.click(screen.getByLabelText('Capture screenshot'));
    expect(screenshotSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { highRes: true, copyToClipboard: false } }),
    );

    // Switching the resolution is remembered: the next capture renders at 1x.
    fireEvent.click(screen.getByTestId('screenshot-resolution-hd'));
    fireEvent.click(screen.getByLabelText('Capture screenshot'));
    expect(screenshotSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { highRes: false, copyToClipboard: false } }),
    );

    // Switching the output sends the capture to the clipboard instead.
    fireEvent.click(screen.getByTestId('screenshot-action-clipboard'));
    fireEvent.click(screen.getByLabelText('Capture screenshot'));
    expect(screenshotSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { highRes: false, copyToClipboard: true } }),
    );

    window.removeEventListener('grove:capturescreenshot', screenshotSpy);
  });

  it('keeps the gear popover and Settings → General on the same screenshot state', async () => {
    await renderStatusBar({ pathname: '/timeline' });

    // Opening the popover and picking HD writes the shared setting, so the
    // Settings page row reads the very same value (one control, two surfaces).
    fireEvent.click(screen.getByTestId('screenshot-options-button'));
    fireEvent.click(screen.getByTestId('screenshot-resolution-hd'));

    const stored = JSON.parse(localStorage.getItem('grove:settings:v1') || '{}');
    expect(stored.screenshotResolution).toBe('hd');
    expect(stored.screenshotAction).toBe('download');
  });

  it('triggers screenshot on S key press', async () => {
    const screenshotSpy = vi.fn();
    window.addEventListener('grove:capturescreenshot', screenshotSpy);

    await renderStatusBar({ pathname: '/timeline' });

    fireEvent.keyDown(window, { key: 's' });
    expect(screenshotSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { highRes: true, copyToClipboard: false },
      }),
    );

    window.removeEventListener('grove:capturescreenshot', screenshotSpy);
  });

  it('displays toast message upon grove:screenshotcompleted event', async () => {
    await renderStatusBar({ pathname: '/timeline' });

    // Test successful download
    act(() => {
      window.dispatchEvent(
        new CustomEvent('grove:screenshotcompleted', {
          detail: { ok: true, copied: false, fileName: 'test.png' },
        }),
      );
    });
    expect(screen.getByRole('status').textContent).toContain('Screenshot saved in 4K Ultra HD!');

    // Test copied to clipboard
    act(() => {
      window.dispatchEvent(
        new CustomEvent('grove:screenshotcompleted', {
          detail: { ok: true, copied: true },
        }),
      );
    });
    expect(screen.getByRole('status').textContent).toContain('Copied 4K snapshot to clipboard!');

    // Test failure
    act(() => {
      window.dispatchEvent(
        new CustomEvent('grove:screenshotcompleted', {
          detail: { ok: false, error: 'Permission denied' },
        }),
      );
    });
    expect(screen.getByRole('status').textContent).toContain('Snapshot failed: Permission denied');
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

  it('keeps the screenshot control on the timeline', async () => {
    await renderStatusBar({ pathname: '/timeline' });

    expect(screen.getByTestId('screenshot-button')).toBeDefined();
  });

  it('keeps the screenshot control on the project page, after the presentation tour', async () => {
    await renderStatusBar({ pathname: '/' });

    const tourBtn = screen.getByTestId('presentation-mode-button');
    const shotBtn = screen.getByTestId('screenshot-button');
    expect(shotBtn).toBeDefined();
    // Order in the toolbar: the capture control follows Auto-Tour.
    expect(tourBtn.compareDocumentPosition(shotBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('navigates to /diagnostics on U key press', async () => {
    mockPush.mockClear();
    await renderStatusBar();

    fireEvent.keyDown(window, { key: 'u' });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=security');
  });

  it('navigates to /diagnostics on grove:openauditmodal custom event', async () => {
    mockPush.mockClear();
    await renderStatusBar();

    act(() => {
      window.dispatchEvent(new CustomEvent('grove:openauditmodal'));
    });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=security');
  });

  it('renders presentation mode Auto-Tour button and dispatches toggle event on click', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('grove:presentationtoggle', toggleSpy);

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

    window.removeEventListener('grove:presentationtoggle', toggleSpy);
  });

  it('toggles presentation mode on P key press and stops on Escape', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('grove:presentationtoggle', toggleSpy);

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
        new CustomEvent('grove:presentationstate', {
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

    window.removeEventListener('grove:presentationtoggle', toggleSpy);
  });

  it('no longer reacts to T: the Time Machine panel is gone', async () => {
    const toggleSpy = vi.fn();
    window.addEventListener('grove:timemachinetoggle', toggleSpy);

    await renderStatusBar();

    expect(screen.queryByTestId('time-machine-button')).toBeNull();
    fireEvent.keyDown(window, { key: 't' });
    expect(toggleSpy).not.toHaveBeenCalled();

    window.removeEventListener('grove:timemachinetoggle', toggleSpy);
  });

  it('renders ViewModeButton and toggles between 3D and 2D mode', async () => {
    render(
      <SettingsProvider>
        <StatusBar />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const viewBtn = screen.getByTestId('view-mode-button');
    expect(viewBtn).toBeDefined();
    expect(viewBtn.textContent).toContain('3D');

    // Clicking button toggles to 2D
    act(() => {
      fireEvent.click(viewBtn);
    });
    expect(viewBtn.textContent).toContain('2D');

    // Pressing '3' switches back to 3D
    act(() => {
      fireEvent.keyDown(window, { key: '3' });
    });
    expect(viewBtn.textContent).toContain('3D');

    // Pressing '2' switches to 2D
    act(() => {
      fireEvent.keyDown(window, { key: '2' });
    });
    expect(viewBtn.textContent).toContain('2D');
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
    expect(screen.getByTestId('screenshot-button')).toBeDefined();
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    unmountProject();

    // Timeline page (/timeline)
    const { unmount: unmountTimeline } = await renderStatusBar({ pathname: '/timeline' });
    expect(screen.queryByTestId('record-video-button')).toBeNull();
    expect(screen.getByLabelText('Capture screenshot')).toBeDefined();
    expect(screen.getByTestId('timeline-history-toggle')).toBeDefined();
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
    localStorage.setItem('grove:settings:v1', JSON.stringify({ viewMode: '2d' }));
    const navigatorSpy = vi.fn();
    window.addEventListener('grove:navigatortoggle', navigatorSpy);

    render(
      <SettingsProvider>
        <StatusBar pathname='/' />
      </SettingsProvider>,
    );
    await flushAsyncUpdates();

    const navBtn = screen.getByTestId('navigator-button');
    expect(navBtn).toBeTruthy();
    // Auto-quality is 3D-only, so it must not render in the 2D view.
    expect(screen.queryByTestId('auto-quality-control')).toBeNull();

    fireEvent.click(navBtn);
    expect(navigatorSpy).toHaveBeenCalled();

    window.removeEventListener('grove:navigatortoggle', navigatorSpy);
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

    // Press Q to navigate to quality tab
    mockPush.mockClear();
    fireEvent.keyDown(window, { key: 'q' });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=quality');

    // Dispatch grove:openqualitymodal event navigates directly to quality tab
    mockPush.mockClear();
    act(() => {
      window.dispatchEvent(new CustomEvent('grove:openqualitymodal'));
    });
    expect(mockPush).toHaveBeenCalledWith('/diagnostics?tab=quality');
  });
});
