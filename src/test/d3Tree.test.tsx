import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { D3Tree } from '@/components/d3/D3Tree';
import { replaySprout } from '@/components/canvas/physicsControl';
import { SettingsProvider } from '@/context/SettingsContext';
import { I18nProvider } from '@/i18n/I18nContext';
import type { TechConfig } from '@/config/techIcons';

const mockData: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
  'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
  deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
};

function createMock2dContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    drawImage: vi.fn(),
    roundRect: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <I18nProvider>
      <SettingsProvider>{ui}</SettingsProvider>
    </I18nProvider>,
  );
}

describe('D3Tree (Canvas 2D)', () => {
  beforeEach(() => {
    const ctx = createMock2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders a Canvas 2D surface and lightweight labels SVG overlay', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    expect(container.querySelector('canvas[data-testid="d3-canvas"]')).not.toBeNull();
    expect(container.querySelector('svg[data-testid="d3-labels-svg"]')).not.toBeNull();
    // Zero per-node SVG elements exist in Canvas mode
    expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(0);
    // Labels are hidden until hover or selection
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();
  });

  it('shows zoom-independent screen-space label on selectnode event', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: 'react' } }));
    });
    const labelGroup = container.querySelector('.starbloom-d3-labels-overlay [data-label-for="react"]');
    expect(labelGroup).not.toBeNull();
    expect(labelGroup?.querySelector('text')?.getAttribute('font-size')).toBe('12');

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'preset', value: 250 } }));
    });
    const updatedLabel = container.querySelector('.starbloom-d3-labels-overlay [data-label-for="react"]');
    expect(updatedLabel?.getAttribute('transform')).not.toContain('scale(');
    expect(updatedLabel?.querySelector('text')?.getAttribute('font-size')).toBe('12');

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: null } }));
    });
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();
  });

  it('handles fitcamera, camerazoom, and togglemesh events without crashing', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'step', value: 1 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'step', value: -1 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'preset', value: 150 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'scrub', value: 10 } }));
        window.dispatchEvent(new CustomEvent('starbloom:togglemesh', { detail: { enabled: true } }));
      });
    }).not.toThrow();

    expect(container.querySelector('canvas[data-testid="d3-canvas"]')).not.toBeNull();
  });

  it('broadcasts navigator data and handles navigator pan', () => {
    const nodesSpy = vi.fn();
    const viewportSpy = vi.fn();
    window.addEventListener('starbloom:navigatornodes', nodesSpy);
    window.addEventListener('starbloom:navigatorviewport', viewportSpy);

    renderWithProviders(<D3Tree data={mockData} />);

    expect(nodesSpy).toHaveBeenCalled();
    expect(viewportSpy).toHaveBeenCalled();

    const lastCall = nodesSpy.mock.calls[nodesSpy.mock.calls.length - 1];
    const detail = (lastCall?.[0] as CustomEvent<{ nodes: unknown[] }> | undefined)?.detail;
    expect(detail?.nodes.length).toBe(4);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:navigatorpan', { detail: { x: 0, y: 0 } }));
      });
    }).not.toThrow();

    window.removeEventListener('starbloom:navigatornodes', nodesSpy);
    window.removeEventListener('starbloom:navigatorviewport', viewportSpy);
  });

  it('renders diff ghost nodes in graph metrics', () => {
    const baseData: Record<string, TechConfig> = {
      root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
      'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
      deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
      lodash: { label: 'lodash', kind: 'dep', color: '#ef4444', icon: null },
    };

    const metrics: number[] = [];
    const onMetrics = (e: Event) => {
      const detail = (e as CustomEvent<{ nodesCount?: number }>).detail;
      if (typeof detail?.nodesCount === 'number') metrics.push(detail.nodesCount);
    };
    window.addEventListener('starbloom:graphmetrics', onMetrics);

    renderWithProviders(<D3Tree data={mockData} diff={{ baseRef: 'v1.0.0', base: baseData }} />);
    expect(metrics[metrics.length - 1]).toBe(5);

    window.removeEventListener('starbloom:graphmetrics', onMetrics);
  });

  it('renders radial layout and respects panel width on fitcamera', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ d3Layout: 'radial' }));
    document.documentElement.style.setProperty('--starbloom-settings-width', '480px');

    const { container } = renderWithProviders(<D3Tree data={mockData} />);
    expect(container.querySelector('canvas[data-testid="d3-canvas"]')).not.toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
    });

    document.documentElement.style.setProperty('--starbloom-settings-width', '0px');
  });

  it('shifts 2D pan horizontally without changing zoom when a side panel resizes', () => {
    const viewportEvents: Array<{ x: number; y: number; k: number }> = [];
    const onViewport = (e: Event) => {
      const detail = (e as CustomEvent<{ x: number; y: number; k: number }>).detail;
      if (detail) viewportEvents.push(detail);
    };
    window.addEventListener('starbloom:navigatorviewport', onViewport);

    renderWithProviders(<D3Tree data={mockData} />);
    const before = viewportEvents[viewportEvents.length - 1]!;
    expect(before).toBeDefined();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: true } }));
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 400 } }));
    });
    const afterOpen = viewportEvents[viewportEvents.length - 1]!;
    expect(afterOpen.x).toBeCloseTo(before.x - 200, 1);
    expect(afterOpen.y).toBeCloseTo(before.y, 1);
    expect(afterOpen.k).toBeCloseTo(before.k, 4);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: false } }));
    });
    const afterClose = viewportEvents[viewportEvents.length - 1]!;
    expect(afterClose.x).toBeCloseTo(before.x, 1);
    expect(afterClose.k).toBeCloseTo(before.k, 4);

    window.removeEventListener('starbloom:navigatorviewport', onViewport);
  });

  it('centers vertically inside the usable area accounting for header and dynamic footer height', () => {
    document.documentElement.style.setProperty('--starbloom-footer-height', '90px');
    const viewportEvents: Array<{ x: number; y: number; k: number; height: number }> = [];
    const onViewport = (e: Event) => {
      const detail = (e as CustomEvent<{ x: number; y: number; k: number; height: number }>).detail;
      if (detail) viewportEvents.push(detail);
    };
    window.addEventListener('starbloom:navigatorviewport', onViewport);

    try {
      renderWithProviders(<D3Tree data={mockData} />);
      const initial = viewportEvents[viewportEvents.length - 1]!;
      // HEADER_BAR_HEIGHT (50) + usableHeight (800 - 50 - 90) / 2 = 380
      expect(initial.y).toBeCloseTo(380, 1);
    } finally {
      window.removeEventListener('starbloom:navigatorviewport', onViewport);
      document.documentElement.style.removeProperty('--starbloom-footer-height');
    }
  });

  it('blooms progressively in batches by depth and restarts on replaySprout', () => {
    vi.useFakeTimers();
    const metricsHistory: number[] = [];
    const onMetrics = (e: Event) => {
      const detail = (e as CustomEvent<{ nodesCount?: number }>).detail;
      if (typeof detail?.nodesCount === 'number') metricsHistory.push(detail.nodesCount);
    };
    window.addEventListener('starbloom:graphmetrics', onMetrics);

    try {
      const bloomData: Record<string, TechConfig> = {
        root: { label: 'root', kind: 'folder', color: '#38bdf8', icon: 'folder' },
        src: { label: 'src', kind: 'folder', color: '#38bdf8', icon: 'folder' },
        deps: { label: 'deps', kind: 'group', color: '#10b981', icon: 'deps' },
        devDeps: { label: 'devDeps', kind: 'group', color: '#f59e0b', icon: 'devDeps' },
        'package.json': { label: 'package.json', kind: 'config', color: '#cbd5e1', icon: 'package.json' },
        'src/a.ts': { label: 'a.ts', kind: 'file', color: '#60a5fa', icon: 'file' },
        'src/b.ts': { label: 'b.ts', kind: 'file', color: '#60a5fa', icon: 'file' },
        'src/c.ts': { label: 'c.ts', kind: 'file', color: '#60a5fa', icon: 'file' },
        'src/d.ts': { label: 'd.ts', kind: 'file', color: '#60a5fa', icon: 'file' },
        'src/e.ts': { label: 'e.ts', kind: 'file', color: '#60a5fa', icon: 'file' },
        react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
        vitest: { label: 'vitest', kind: 'devDep', color: '#10b981', icon: 'vitest' },
      };

      const { container } = renderWithProviders(<D3Tree data={bloomData} />);
      const canvas = container.querySelector('canvas[data-testid="d3-canvas"]')!;
      expect(metricsHistory[metricsHistory.length - 1]).toBe(5);

      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(metricsHistory[metricsHistory.length - 1]).toBe(10);

      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(metricsHistory[metricsHistory.length - 1]).toBe(12);

      // Click empty space and double-click fit smoke check
      fireEvent.click(canvas, { clientX: 0, clientY: 0 });
      fireEvent.doubleClick(canvas);

      act(() => {
        replaySprout();
      });
      expect(metricsHistory[metricsHistory.length - 1]).toBe(5);

      act(() => {
        vi.advanceTimersByTime(150);
      });
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(metricsHistory[metricsHistory.length - 1]).toBe(12);
    } finally {
      window.removeEventListener('starbloom:graphmetrics', onMetrics);
      vi.useRealTimers();
    }
  });
});
