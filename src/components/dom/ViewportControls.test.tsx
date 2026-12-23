import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewportControls } from './ViewportControls';

const mockUseRouter = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => mockUseRouter(),
}));

const mockUseSettings = vi.fn();
vi.mock('@/context/SettingsContext', () => ({
  useSettings: () => mockUseSettings(),
}));

describe('ViewportControls', () => {
  beforeEach(() => {
    mockUseRouter.mockReturnValue({ pathname: '/' });
    mockUseSettings.mockReturnValue({ settings: { viewMode: '3d' } });
  });

  it('defaults to rotate active in 3D mode and emits starbloom:viewportmode on mode clicks', () => {
    const events: string[] = [];
    const listener = (e: Event) => {
      const detail = (e as CustomEvent<{ mode: string }>).detail;
      if (detail?.mode) events.push(detail.mode);
    };
    window.addEventListener('starbloom:viewportmode', listener);

    try {
      render(<ViewportControls />);

      const rotateBtn = screen.getByTestId('viewport-mode-rotate') as HTMLButtonElement;
      const panBtn = screen.getByTestId('viewport-mode-pan') as HTMLButtonElement;
      const zoomBtn = screen.getByTestId('viewport-mode-zoom') as HTMLButtonElement;

      expect(rotateBtn.disabled).toBe(false);
      expect(rotateBtn.getAttribute('aria-pressed')).toBe('true');
      expect(panBtn.getAttribute('aria-pressed')).toBe('false');
      expect(zoomBtn.getAttribute('aria-pressed')).toBe('false');
      expect(document.documentElement.dataset['viewportMode']).toBe('rotate');
      expect(screen.queryByTestId('viewport-mode-reset')).toBeNull();

      fireEvent.click(panBtn);
      expect(panBtn.getAttribute('aria-pressed')).toBe('true');
      expect(rotateBtn.getAttribute('aria-pressed')).toBe('false');
      expect(document.documentElement.dataset['viewportMode']).toBe('pan');
      expect(screen.getByTestId('viewport-mode-reset').textContent).toContain('Pan');
      expect(events).toContain('pan');

      fireEvent.click(zoomBtn);
      expect(zoomBtn.getAttribute('aria-pressed')).toBe('true');
      expect(panBtn.getAttribute('aria-pressed')).toBe('false');
      expect(document.documentElement.dataset['viewportMode']).toBe('zoom');
      expect(events).toContain('zoom');

      fireEvent.click(screen.getByTestId('viewport-mode-reset'));
      expect(rotateBtn.getAttribute('aria-pressed')).toBe('true');
      expect(document.documentElement.dataset['viewportMode']).toBe('rotate');
      expect(screen.queryByTestId('viewport-mode-reset')).toBeNull();
    } finally {
      window.removeEventListener('starbloom:viewportmode', listener);
    }
  });

  it('disables rotate and falls back to pan in isometric mode, and lifts above timeline dock', () => {
    mockUseRouter.mockReturnValue({ pathname: '/timeline' });
    mockUseSettings.mockReturnValue({ settings: { viewMode: 'isometric' } });

    render(<ViewportControls />);

    const toolbar = screen.getByTestId('viewport-controls');
    const rotateBtn = screen.getByTestId('viewport-mode-rotate') as HTMLButtonElement;
    const panBtn = screen.getByTestId('viewport-mode-pan') as HTMLButtonElement;

    expect(toolbar.className).toContain('bottom-[168px]');
    expect(rotateBtn.disabled).toBe(true);
    expect(rotateBtn.getAttribute('aria-pressed')).toBe('false');
    expect(panBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('renders right-side navigation tooltips with hotkey hints for Rotate, Pan, and Zoom', () => {
    render(<ViewportControls />);

    const tooltips = screen.getAllByRole('tooltip');
    expect(tooltips).toHaveLength(3);
    expect(tooltips[0]?.textContent).toContain('Drag with mouse to orbit');
    expect(tooltips[1]?.textContent).toContain('Shift');
    expect(tooltips[1]?.textContent).toContain('drag or right-click to move');
    expect(tooltips[2]?.textContent).toContain('Scroll wheel or drag to zoom');
  });

  it('hides on /timeline while the commit history sidebar is open', () => {
    mockUseRouter.mockReturnValue({ pathname: '/timeline' });
    render(<ViewportControls />);
    expect(screen.getByTestId('viewport-controls')).toBeTruthy();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:timelinehistorystate', { detail: { open: true } }));
    });
    expect(screen.queryByTestId('viewport-controls')).toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:timelinehistorystate', { detail: { open: false } }));
    });
    expect(screen.getByTestId('viewport-controls')).toBeTruthy();
  });
});
