import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import DiagnosticsPage from '@/pages/diagnostics';
import { I18nProvider } from '@/i18n/I18nContext';
import { recordNavigation, resetNavigationHistory } from '@/lib/navigationHistory';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';

const mockPush = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/diagnostics',
    push: mockPush,
  }),
}));

// Mock HomeTree inside Page.canvas
vi.mock('@/components/canvas/HomeTree', () => ({
  default: () => <div data-testid='mock-home-tree' />,
}));

const mockReport: AuditReport = {
  ok: true,
  timestamp: 123456789,
  directDependencies: {},
  summary: {
    info: 0,
    low: 0,
    moderate: 1,
    high: 1,
    critical: 1,
    total: 3,
  },
  packages: {
    lodash: {
      packageName: 'lodash',
      highestSeverity: 'critical',
      topLevelParents: ['node-grove'],
      advisories: [
        {
          id: 101,
          title: 'Prototype Pollution in lodash',
          url: 'https://github.com/advisories/GHSA-p6mc-m468-83gw',
          severity: 'critical',
          cves: ['CVE-2019-10744'],
          vulnerableVersions: '<4.17.12',
          patchedVersions: '>=4.17.12',
          recommendation: 'Upgrade to >=4.17.12',
          overview: 'Lodash before 4.17.12 is vulnerable',
          paths: ['node-grove > lodash'],
        },
      ],
    },
    semver: {
      packageName: 'semver',
      highestSeverity: 'high',
      topLevelParents: ['node-grove'],
      advisories: [
        {
          id: 102,
          title: 'ReDoS in semver',
          url: 'https://github.com/advisories/GHSA-c2qf-rxjj-qqgw',
          severity: 'high',
          cves: ['CVE-2022-25883'],
          vulnerableVersions: '<7.5.2',
          patchedVersions: '>=7.5.2',
          recommendation: 'Upgrade to >=7.5.2',
          overview: 'ReDoS vulnerability in semver',
          paths: ['node-grove > semver'],
        },
      ],
    },
  },
};

const mockOutdatedReport: OutdatedReport = {
  ok: true,
  timestamp: 123456789,
  summary: {
    major: 1,
    minor: 1,
    patch: 0,
    deprecated: 0,
    total: 2,
  },
  packages: {
    react: {
      packageName: 'react',
      current: '18.2.0',
      wanted: '18.3.1',
      latest: '19.0.0',
      dependent: 'node-grove',
      updateType: 'major',
    },
    zustand: {
      packageName: 'zustand',
      current: '4.4.0',
      wanted: '4.5.2',
      latest: '4.5.2',
      dependent: 'node-grove',
      updateType: 'minor',
    },
  },
};

const mockComplexityReport: ComplexityReport = {
  ok: true,
  durationMs: 12,
  timestamp: 123456789,
  threshold: 15,
  summary: {
    filesCount: 1,
    functionsCount: 2,
    overThresholdCount: 1,
    avgCognitive: 10,
    p90Cognitive: 18,
  },
  files: {
    'src/lib/heavyFunction.ts': {
      ok: true,
      filename: 'src/lib/heavyFunction.ts',
      sloc: 120,
      functionsCount: 2,
      cognitiveSum: 20,
      cognitiveMax: 18,
      cyclomaticSum: 9,
      cyclomaticMax: 8,
      churn: 5,
      hotspot: 24,
      functions: [
        {
          name: 'computeHeavyLogic',
          start: { line: 10, column: 2 },
          end: { line: 60, column: 2 },
          sloc: 50,
          cognitive: 18,
          cyclomatic: 8,
          maxNesting: 3,
          paramsCount: 2,
        },
        {
          name: 'helperFunction',
          start: { line: 70, column: 2 },
          end: { line: 85, column: 2 },
          sloc: 15,
          cognitive: 2,
          cyclomatic: 1,
          maxNesting: 1,
          paramsCount: 1,
        },
      ],
    },
  },
};

describe('DiagnosticsPage', () => {
  beforeEach(() => {
    mockPush.mockClear();
    resetNavigationHistory();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/api/package/outdated')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockOutdatedReport),
          });
        }
        if (url.includes('/api/analysis/complexity')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockComplexityReport),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockReport),
        });
      }),
    );
  });

  it('renders diagnostics drawer with title, metrics and packages', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByTestId('diagnostics-panel')).toBeDefined();
    expect(screen.getAllByText('Diagnostics').length).toBeGreaterThan(0);
    expect(screen.getByText('lodash')).toBeDefined();
    expect(screen.getByText('semver')).toBeDefined();
    expect(screen.getByText('CVE-2019-10744')).toBeDefined();
  });

  it('filters packages by search query', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    const searchInput = screen.getByPlaceholderText(/search package name, cve, advisory/i);
    fireEvent.change(searchInput, { target: { value: 'lodash' } });

    expect(screen.getByText('lodash')).toBeDefined();
    expect(screen.queryByText('semver')).toBeNull();
  });

  it('navigates back to previously visited route on close button click', async () => {
    recordNavigation('/timeline');
    recordNavigation('/diagnostics');

    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    const closeBtn = screen.getByTestId('diagnostics-close-button');
    fireEvent.click(closeBtn);
    expect(mockPush).toHaveBeenCalledWith('/timeline');
  });

  it('navigates back to / on close button click when no prior history exists', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    const closeBtn = screen.getByTestId('diagnostics-close-button');
    fireEvent.click(closeBtn);
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('navigates back to / on Escape key', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('switches between security and outdated tabs and renders outdated packages', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    // Default tab is security
    expect(screen.getByText('lodash')).toBeDefined();

    // Click Outdated tab
    const outdatedTab = screen.getByTestId('tab-outdated');
    await act(async () => {
      fireEvent.click(outdatedTab);
    });

    // Outdated packages should now be rendered
    expect(screen.getByText('react')).toBeDefined();
    expect(screen.getByText('zustand')).toBeDefined();
    expect(screen.getByText('18.2.0')).toBeDefined();
    expect(screen.getByText('19.0.0')).toBeDefined();

    // Filter by search
    const searchInput = screen.getByPlaceholderText(/search outdated dependencies/i);
    fireEvent.change(searchInput, { target: { value: 'react' } });
    expect(screen.getByText('react')).toBeDefined();
    expect(screen.queryByText('zustand')).toBeNull();
  });

  it('switches to quality tab and displays complexity metrics and files', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    const qualityTab = screen.getByTestId('tab-quality');
    expect(qualityTab).toBeDefined();

    await act(async () => {
      fireEvent.click(qualityTab);
    });

    // Quality metrics cards & file should be displayed
    expect(screen.getByText('src/lib/heavyFunction.ts')).toBeDefined();
    expect(screen.getByText('Hotspot 24')).toBeDefined();

    // Expand file to see functions
    const fileCard = screen.getByText('src/lib/heavyFunction.ts');
    await act(async () => {
      fireEvent.click(fileCard);
    });

    expect(screen.getByText('computeHeavyLogic')).toBeDefined();
    expect(screen.getByText('helperFunction')).toBeDefined();

    // Filter by search
    const searchInput = screen.getByPlaceholderText(/filter by file or function name/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent' } });
    expect(screen.queryByText('src/lib/heavyFunction.ts')).toBeNull();
  });

  it('emits grove:panelresizing event during resizer drag', async () => {
    const resizingSpy = vi.fn();
    window.addEventListener('grove:panelresizing', resizingSpy);

    await act(async () => {
      render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
    });

    const resizer = screen.getByTitle(/drag to resize/i);
    expect(resizer).toBeTruthy();

    act(() => {
      resizer.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
    });

    expect(resizingSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { resizing: true },
      }),
    );

    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'));
    });

    expect(resizingSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { resizing: false },
      }),
    );

    window.removeEventListener('grove:panelresizing', resizingSpy);
  });

  it('initializes panel width to 50% of window.innerWidth when no localStorage entry exists', async () => {
    localStorage.removeItem('grove:diagnostics:panel-width');
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1600 });

    try {
      await act(async () => {
        render(
          <I18nProvider>
            <DiagnosticsPage />
          </I18nProvider>,
        );
      });

      const panel = screen.getByTestId('diagnostics-panel');
      // 1600 * 0.5 = 800px
      expect(panel.style.width).toBe('800px');
    } finally {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalWidth });
    }
  });

  it('restores remembered panel width from localStorage', async () => {
    localStorage.setItem('grove:diagnostics:panel-width', '720');

    try {
      await act(async () => {
        render(
          <I18nProvider>
            <DiagnosticsPage />
          </I18nProvider>,
        );
      });

      const panel = screen.getByTestId('diagnostics-panel');
      expect(panel.style.width).toBe('720px');
    } finally {
      localStorage.removeItem('grove:diagnostics:panel-width');
    }
  });

  it('syncs layout width on mount and resets to 0 on unmount for smooth camera centering', async () => {
    const layoutSpy = vi.fn();
    window.addEventListener('grove:panellayout', layoutSpy);

    let unmountFn: () => void = () => {};
    await act(async () => {
      const { unmount } = render(
        <I18nProvider>
          <DiagnosticsPage />
        </I18nProvider>,
      );
      unmountFn = unmount;
    });

    // Panel mounted and emitted layout width
    expect(layoutSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({
          width: expect.any(Number),
        }),
      }),
    );

    // Unmount resets width to 0
    act(() => {
      unmountFn();
    });

    expect(layoutSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        detail: { width: 0 },
      }),
    );

    window.removeEventListener('grove:panellayout', layoutSpy);
  });
});
