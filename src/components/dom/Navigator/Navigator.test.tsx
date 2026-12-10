import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { Navigator } from './Navigator';
import type { NavigatorNodesDetail, NavigatorPanDetail, NavigatorViewportDetail } from './types';

const nodesDetail: NavigatorNodesDetail = {
  nodes: [
    { id: 'root', x: 0, y: 0, radius: 12, color: '#38bdf8' },
    { id: 'react', x: 30, y: 20, radius: 8, color: '#f472b6' },
  ],
  bounds: { minX: -50, maxX: 50, minY: -50, maxY: 50 },
  viewport: { width: 1200, height: 800 },
};

const viewportDetail: NavigatorViewportDetail = { x: -300, y: -200, k: 0.5, width: 1200, height: 800 };

function dispatchNodes(detail: NavigatorNodesDetail) {
  act(() => {
    window.dispatchEvent(new CustomEvent<NavigatorNodesDetail>('starbloom:navigatornodes', { detail }));
  });
}

function dispatchViewport(detail: NavigatorViewportDetail) {
  act(() => {
    window.dispatchEvent(new CustomEvent<NavigatorViewportDetail>('starbloom:navigatorviewport', { detail }));
  });
}

describe('Navigator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is closed by default and opens on starbloom:navigatortoggle', () => {
    render(<Navigator />);
    expect(screen.queryByTestId('navigator-panel')).toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:navigatortoggle', { detail: { open: true } }));
    });
    expect(screen.getByTestId('navigator-panel')).toBeDefined();
    expect(screen.getByText('Navigator')).toBeDefined();
  });

  it('renders the graph silhouette and the viewport rectangle', () => {
    render(<Navigator initialOpen />);
    dispatchNodes(nodesDetail);
    dispatchViewport(viewportDetail);

    const canvas = screen.getByTestId('navigator-canvas');
    expect(canvas.querySelectorAll('circle')).toHaveLength(2);
    expect(screen.getByTestId('navigator-viewport')).toBeDefined();
  });

  it('emits starbloom:navigatorpan with graph coordinates when the thumbnail is dragged', () => {
    const panSpy = vi.fn();
    const listener = (event: Event) => panSpy((event as CustomEvent<NavigatorPanDetail>).detail);
    window.addEventListener('starbloom:navigatorpan', listener);

    vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 210,
      bottom: 150,
      width: 210,
      height: 150,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    render(<Navigator initialOpen />);
    dispatchNodes(nodesDetail);

    const canvas = screen.getByTestId('navigator-canvas');
    const panEvent = new Event('pointerdown', { bubbles: true, cancelable: true });
    Object.assign(panEvent, { button: 0, pointerId: 1, clientX: 105, clientY: 75 });
    act(() => {
      canvas.dispatchEvent(panEvent);
    });

    expect(panSpy).toHaveBeenCalled();
    const detail = panSpy.mock.calls[0]?.[0] as NavigatorPanDetail | undefined;
    expect(detail?.x).toBeCloseTo(0, 1);
    expect(detail?.y).toBeCloseTo(0, 1);

    window.removeEventListener('starbloom:navigatorpan', listener);
  });

  it('closes with the close button and can reopen from the toggle event', () => {
    render(<Navigator initialOpen />);
    fireEvent.click(screen.getByTestId('navigator-close'));
    expect(screen.queryByTestId('navigator-panel')).toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:navigatortoggle'));
    });
    expect(screen.getByTestId('navigator-panel')).toBeDefined();
  });
});
