import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { D3Tree } from '@/components/d3/D3Tree';
import { replaySprout } from '@/components/canvas/physicsControl';
import { SettingsProvider } from '@/context/SettingsContext';
import { I18nProvider } from '@/i18n/I18nContext';
import type { TechConfig } from '@/config/techIcons';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';

const mockData: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
  'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
  deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
};

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <I18nProvider>
      <SettingsProvider>{ui}</SettingsProvider>
    </I18nProvider>,
  );
}

describe('D3Tree', () => {
  it('renders SVG elements, nodes and connection lines', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    // SVG root
    const svg = container.querySelector('svg');
    expect(svg).toBeDefined();

    // Node groups
    const nodes = container.querySelectorAll('.starbloom-d3-node');
    expect(nodes.length).toBe(4);

    // Labels are hidden by default and appear in the screen-space overlay only on hover or selection
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();
    const rootNode = container.querySelector('[aria-label="Node: my-project"]');
    expect(rootNode).toBeDefined();
    if (rootNode) {
      fireEvent.pointerEnter(rootNode);
    }
    expect(screen.getByText('my-project')).toBeDefined();
    if (rootNode) {
      fireEvent.pointerLeave(rootNode);
    }
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();
  });

  it('triggers onNodeClick and emits selection events when clicking a node', () => {
    const handleClick = vi.fn();
    const selectEvents: string[] = [];
    const handleSelect = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId?: string }>).detail;
      if (detail?.nodeId) selectEvents.push(detail.nodeId);
    };
    window.addEventListener('starbloom:selectnode', handleSelect);

    const { container } = renderWithProviders(<D3Tree data={mockData} onNodeClick={handleClick} />);

    const reactNode = container.querySelector('[aria-label="Node: react"]');
    expect(reactNode).toBeDefined();

    if (reactNode) {
      act(() => {
        fireEvent.click(reactNode);
      });
      expect(handleClick).toHaveBeenCalledWith('react');
      expect(selectEvents).toContain('react');
    }

    window.removeEventListener('starbloom:selectnode', handleSelect);
  });

  it('handles fitcamera event without crashing', () => {
    renderWithProviders(<D3Tree data={mockData} />);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
      });
    }).not.toThrow();
  });

  it('handles selectnode event without crashing', () => {
    renderWithProviders(<D3Tree data={mockData} />);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: 'react' } }));
        window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: null } }));
      });
    }).not.toThrow();
  });

  it('handles camerazoom events for step, preset, scrub, and fit', () => {
    renderWithProviders(<D3Tree data={mockData} />);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'step', value: 1 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'step', value: -1 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'preset', value: 150 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'scrub', value: 10 } }));
        window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'fit' } }));
      });
    }).not.toThrow();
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

  it('node click emits selectnode with source: tree', () => {
    const selectNodeSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectNodeSpy);

    const { container } = renderWithProviders(<D3Tree data={mockData} />);
    const reactNode = container.querySelector('[data-node-id="react"]');
    expect(reactNode).toBeDefined();

    act(() => {
      reactNode?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(selectNodeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ nodeId: 'react', source: 'tree' }),
      }),
    );

    window.removeEventListener('starbloom:selectnode', selectNodeSpy);
  });

  it('binds simulation data to node elements for d3-drag interactions', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    const reactNode = container.querySelector('[data-node-id="react"]');
    expect(reactNode).toBeDefined();
    const datum = (reactNode as unknown as { __data__?: { id?: string; radius?: number } })?.__data__;
    expect(datum?.id).toBe('react');
    expect(datum?.radius).toBeGreaterThan(0);
  });

  it('renders diff highlights for added, removed, and modified nodes', () => {
    const baseData: Record<string, TechConfig> = {
      root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
      'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
      deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
      lodash: { label: 'lodash', kind: 'dep', color: '#ef4444', icon: null },
    };

    const diff = { baseRef: 'v1.0.0', base: baseData };

    const { container } = renderWithProviders(<D3Tree data={mockData} diff={diff} />);

    // Total nodes include current scan (4) + removed ghost node lodash (1) = 5
    const nodes = container.querySelectorAll('.starbloom-d3-node');
    expect(nodes.length).toBe(5);

    // Added node (react) and removed node (lodash) render diff halos without permanent labels
    const reactNode = container.querySelector('[data-node-id="react"]');
    const lodashNode = container.querySelector('[data-node-id="lodash"]');
    expect(reactNode?.querySelector('circle[stroke="#10b981"]')).not.toBeNull();
    expect(lodashNode?.querySelector('circle[stroke="#ef4444"]')).not.toBeNull();
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();

    // Hovering a diff ghost reveals its label above the node
    if (lodashNode) {
      fireEvent.pointerEnter(lodashNode);
    }
    expect(screen.getByText('lodash (removed)')).toBeDefined();
  });

  it('renders architecture mesh when showArchitectureMesh is enabled', () => {
    const dataWithImports: Record<string, TechConfig> = {
      root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
      'package.json': { label: 'package.json', kind: 'file', color: '#cbd5e1', icon: 'package.json' },
      deps: { label: 'Dependencies', kind: 'group', color: '#10b981', icon: 'deps' },
      react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
      'src/App.tsx': {
        label: 'App.tsx',
        kind: 'file',
        color: '#38bdf8',
        icon: null,
        imports: ['react'],
      },
    };

    const { container } = renderWithProviders(<D3Tree data={dataWithImports} />);

    // Initially mesh is not rendered if disabled
    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:togglemesh', { detail: { enabled: true } }));
    });

    const meshLayer = container.querySelector('.starbloom-d3-architecture-mesh');
    expect(meshLayer).toBeDefined();

    const meshPath = container.querySelector('path[d*="Q"]');
    expect(meshPath).toBeDefined();
  });

  it('defaults to classic dot style in 2D mode', () => {
    localStorage.removeItem('starbloom:settings:v1');
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    expect(container.querySelector('.node-classic-group')).not.toBeNull();
    expect(container.querySelector('.node-deluxe-group')).toBeNull();
  });

  it('renders radial layout and respects panel width on fitcamera', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ d3Layout: 'radial' }));
    document.documentElement.style.setProperty('--starbloom-settings-width', '480px');

    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    expect(container.querySelectorAll('.starbloom-d3-links line').length).toBeGreaterThan(0);

    expect(() => {
      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:fitcamera'));
      });
    }).not.toThrow();

    document.documentElement.style.setProperty('--starbloom-settings-width', '0px');
    localStorage.clear();
  });

  it('shows 2D labels above nodes only on hover or select with fixed zoom-independent font size', () => {
    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ labelMode: 'always' }));
    const { container } = renderWithProviders(<D3Tree data={mockData} />);

    // Even when labelMode is 'always', 2D keeps labels hidden until hover or click
    expect(container.querySelector('.starbloom-d3-label')).toBeNull();

    const reactNode = container.querySelector('[data-node-id="react"]');
    expect(reactNode).not.toBeNull();

    // Selecting keeps the label visible in the unscaled overlay
    act(() => {
      fireEvent.click(reactNode!);
    });
    const labelGroup = container.querySelector('.starbloom-d3-labels-overlay [data-label-for="react"]');
    expect(labelGroup).not.toBeNull();
    const labelText = labelGroup?.querySelector('text');
    expect(labelText?.getAttribute('font-size')).toBe('12');

    // Zoom changes do not alter font size or place the label inside a scale(...) transform
    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:camerazoom', { detail: { type: 'preset', value: 250 } }));
    });
    const updatedLabelGroup = container.querySelector('.starbloom-d3-labels-overlay [data-label-for="react"]');
    expect(updatedLabelGroup?.getAttribute('transform')).not.toContain('scale(');
    expect(updatedLabelGroup?.querySelector('text')?.getAttribute('font-size')).toBe('12');

    localStorage.clear();
  });

  it('always renders diagnostic halos on affected 2D nodes without hover or selection', () => {
    const diagData: Record<string, TechConfig> = {
      ...mockData,
      lodash: { label: 'lodash', kind: 'dep', color: '#38bdf8', icon: null },
      'src/complex.ts': { label: 'complex.ts', kind: 'file', color: '#38bdf8', icon: null },
    };

    const auditReport: AuditReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { critical: 1, high: 0, moderate: 0, low: 0, info: 0, total: 1 },
      packages: {
        lodash: { packageName: 'lodash', highestSeverity: 'critical', advisories: [], topLevelParents: [] },
      },
      directDependencies: {},
    };

    const outdatedReport: OutdatedReport = {
      ok: true,
      timestamp: Date.now(),
      summary: { deprecated: 0, major: 1, minor: 0, patch: 0, total: 1 },
      packages: {
        react: { packageName: 'react', current: '18.0.0', wanted: '18.2.0', latest: '19.0.0', updateType: 'major' },
      },
    };

    const buildComplexity = (threshold: number): ComplexityReport => ({
      ok: true,
      durationMs: 10,
      timestamp: Date.now(),
      threshold,
      summary: {
        filesCount: 1,
        functionsCount: 1,
        overThresholdCount: Number.isFinite(threshold) ? 1 : 0,
        avgCognitive: 30,
        p90Cognitive: 30,
      },
      files: {
        'src/complex.ts': {
          ok: true,
          filename: 'src/complex.ts',
          sloc: 80,
          functionsCount: 1,
          cognitiveSum: 30,
          cognitiveMax: 30,
          cyclomaticMax: 8,
          cyclomaticSum: 8,
          churn: 2,
          hotspot: 12,
          functions: [],
        },
      },
    });

    localStorage.setItem('starbloom:settings:v1', JSON.stringify({ assemblyDelay: 0 }));
    try {
      const { container, rerender } = renderWithProviders(
        <D3Tree
          data={diagData}
          auditReport={auditReport}
          outdatedReport={outdatedReport}
          complexityReport={buildComplexity(15)}
        />,
      );

      expect(container.querySelector('[data-node-id="lodash"] circle[stroke="#f43f5e"]')).not.toBeNull();
      expect(container.querySelector('[data-node-id="src/complex.ts"] circle[stroke="#f43f5e"]')).not.toBeNull();
      expect(container.querySelector('[data-node-id="react"] circle[stroke="#f59e0b"]')).not.toBeNull();
      expect(container.querySelector('[data-node-id="package.json"] circle[fill="none"]')).toBeNull();

      // Disabling complexity checks (0% strictness -> Infinity) removes complexity halos while keeping CVE/outdated halos
      rerender(
        <I18nProvider>
          <SettingsProvider>
            <D3Tree
              data={diagData}
              auditReport={auditReport}
              outdatedReport={outdatedReport}
              complexityReport={buildComplexity(Infinity)}
            />
          </SettingsProvider>
        </I18nProvider>,
      );

      expect(container.querySelector('[data-node-id="src/complex.ts"] circle[fill="none"]')).toBeNull();
      expect(container.querySelector('[data-node-id="lodash"] circle[stroke="#f43f5e"]')).not.toBeNull();
      expect(container.querySelector('[data-node-id="react"] circle[stroke="#f59e0b"]')).not.toBeNull();
    } finally {
      localStorage.removeItem('starbloom:settings:v1');
    }
  });

  it('shifts 2D pan horizontally without changing zoom when a side panel resizes', () => {
    const { container } = renderWithProviders(<D3Tree data={mockData} />);
    const parseTransform = () => {
      const g = container.querySelector('svg > g[transform*="scale("]');
      const attr = g?.getAttribute('transform') ?? '';
      const match = attr.match(/translate\(([-\d.eE]+),\s*([-\d.eE]+)\)\s*scale\(([-\d.eE]+)\)/);
      return match ? { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) } : null;
    };

    const before = parseTransform();
    expect(before).not.toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: true } }));
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 400 } }));
    });

    const afterOpen = parseTransform();
    expect(afterOpen).not.toBeNull();
    expect(afterOpen!.x).toBeCloseTo(before!.x - 200, 1);
    expect(afterOpen!.y).toBeCloseTo(before!.y, 1);
    expect(afterOpen!.k).toBeCloseTo(before!.k, 4);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:panellayout', { detail: { width: 0 } }));
      window.dispatchEvent(new CustomEvent('starbloom:panelresizing', { detail: { resizing: false } }));
    });

    const afterClose = parseTransform();
    expect(afterClose!.x).toBeCloseTo(before!.x, 1);
    expect(afterClose!.k).toBeCloseTo(before!.k, 4);
  });

  it('blooms progressively in batches by depth and restarts on replaySprout', () => {
    vi.useFakeTimers();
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

      const metricsHistory: number[] = [];
      const onMetrics = (e: Event) => {
        const detail = (e as CustomEvent<{ nodesCount?: number }>).detail;
        if (typeof detail?.nodesCount === 'number') metricsHistory.push(detail.nodesCount);
      };
      window.addEventListener('starbloom:graphmetrics', onMetrics);
      try {
        const { container } = renderWithProviders(<D3Tree data={bloomData} />);

        // Default assemblyBatchSize is 5 and assemblyDelay is 150ms
        expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(5);
        expect(metricsHistory[metricsHistory.length - 1]).toBe(5);
        expect(container.querySelector('[data-node-id="root"]')).not.toBeNull();
        expect(container.querySelector('.starbloom-d3-links line')).not.toBeNull();

        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(10);
        expect(metricsHistory[metricsHistory.length - 1]).toBe(10);

        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(12);
        expect(metricsHistory[metricsHistory.length - 1]).toBe(12);

        // Test Bloom / replaySprout clears cached positions and restarts live bloom from the first batch
        act(() => {
          replaySprout();
        });
        expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(5);
        expect(metricsHistory[metricsHistory.length - 1]).toBe(5);

        act(() => {
          vi.advanceTimersByTime(150);
        });
        act(() => {
          vi.advanceTimersByTime(150);
        });
        expect(container.querySelectorAll('.starbloom-d3-node').length).toBe(12);
        expect(metricsHistory[metricsHistory.length - 1]).toBe(12);
      } finally {
        window.removeEventListener('starbloom:graphmetrics', onMetrics);
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
