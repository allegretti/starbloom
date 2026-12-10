import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TechConfig } from '@/config/techIcons';
import InspectorSidebar from './InspectorSidebar';

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('InspectorSidebar', () => {
  describe('Package Inspection Mode', () => {
    const pkgItem = {
      type: 'package' as const,
      name: 'three',
      kind: 'dep' as const,
      version: '^0.149.0',
      label: 'Three.js',
    };

    it('loads and renders package metadata, license, and specs', async () => {
      const fetchMock = vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            name: 'three',
            installed: true,
            version: '0.149.0',
            requestedVersion: '^0.149.0',
            description: 'JavaScript 3D Library',
            license: 'MIT',
            homepage: 'https://threejs.org',
            repository: 'https://github.com/mrdoob/three.js',
            dependenciesCount: 0,
            dependencies: [],
            sizeFormatted: '1.2 MB',
            npmUrl: 'https://www.npmjs.com/package/three',
          }),
        ),
      );
      vi.stubGlobal('fetch', fetchMock);

      render(<InspectorSidebar item={pkgItem} onClose={() => undefined} />);
      expect(screen.getByText('Loading package metadata...')).toBeTruthy();

      await waitFor(() => expect(screen.getByText('JavaScript 3D Library')).toBeTruthy());
      expect(fetchMock).toHaveBeenCalledWith('/api/package/info?name=three');
      expect(screen.getByText('Production Dependency')).toBeTruthy();
      expect(screen.getByText('MIT')).toBeTruthy();
      expect(screen.getByText('1.2 MB')).toBeTruthy();
      expect(screen.getByText('npm package ↗')).toBeTruthy();
      expect(screen.getByText('Repository ↗')).toBeTruthy();
    });

    it('renders copy install command button', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              name: 'three',
              installed: true,
              version: '0.149.0',
              license: 'MIT',
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={pkgItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByText('yarn add three')).toBeTruthy());
      expect(screen.getByText('Copy')).toBeTruthy();
    });

    it('renders outdated package alert and copy update command when update is available', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              name: 'three',
              installed: true,
              version: '0.149.0',
              license: 'MIT',
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={pkgItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByText('yarn add three')).toBeTruthy());

      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:outdatedreport', {
            detail: {
              ok: true,
              summary: { major: 1, minor: 0, patch: 0, total: 1 },
              packages: {
                three: {
                  packageName: 'three',
                  current: '0.149.0',
                  wanted: '0.149.0',
                  latest: '0.187.0',
                  updateType: 'major',
                },
              },
              timestamp: Date.now(),
            },
          }),
        );
      });

      expect(screen.getByTestId('inspector-outdated-card')).toBeTruthy();
      expect(screen.getByText(/Update Available/i)).toBeTruthy();
      expect(screen.getByText(/MAJOR UPDATE/i)).toBeTruthy();
      expect(screen.getByText('0.187.0')).toBeTruthy();
      expect(screen.getByText('Copy: yarn add three@latest')).toBeTruthy();
    });
  });

  describe('Script Runner Mode', () => {
    const scriptItem = {
      type: 'script' as const,
      name: 'test',
      command: 'vitest run',
    };

    it('renders script command and runs script when clicking Run Script', async () => {
      const fetchMock = vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            ok: true,
            script: 'test',
            command: 'vitest run',
            stdout: '171 passed (171)',
            exitCode: 0,
            durationMs: 450,
          }),
        ),
      );
      vi.stubGlobal('fetch', fetchMock);

      render(<InspectorSidebar item={scriptItem} onClose={() => undefined} />);
      expect(screen.getByText('vitest run')).toBeTruthy();
      expect(screen.getByText('$ yarn run test')).toBeTruthy();

      const runBtn = screen.getByTestId('run-script-button');
      fireEvent.click(runBtn);

      await waitFor(() => expect(screen.getByText(/171 passed/)).toBeTruthy());
      expect(screen.getByText(/✔ Process exited with code 0 in 450ms/)).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/scripts/run',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ script: 'test' }),
        }),
      );
    });

    it('displays error in terminal if script fails', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              ok: false,
              script: 'test',
              command: 'vitest run',
              stderr: 'Tests failed: 1 error',
              exitCode: 1,
              durationMs: 250,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={scriptItem} onClose={() => undefined} />);
      fireEvent.click(screen.getByTestId('run-script-button'));

      await waitFor(() => expect(screen.getByText(/Tests failed: 1 error/)).toBeTruthy());
      expect(screen.getByText(/✖ Process failed with code 1 in 250ms/)).toBeTruthy();
    });
  });

  describe('Scripts Group Mode', () => {
    const groupItem = {
      type: 'scripts-group' as const,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        lint: 'prettier && eslint',
        test: 'vitest run',
      },
    };

    it('renders all scripts and allows filtering', () => {
      const onSelect = vi.fn();
      render(<InspectorSidebar item={groupItem} onClose={() => undefined} onSelectScript={onSelect} />);

      expect(screen.getByText('4 scripts defined in package.json')).toBeTruthy();
      expect(screen.getByText('dev')).toBeTruthy();
      expect(screen.getByText('build')).toBeTruthy();
      expect(screen.getByText('lint')).toBeTruthy();
      expect(screen.getByText('test')).toBeTruthy();

      // Filter
      const search = screen.getByPlaceholderText('Filter scripts by name or command...');
      fireEvent.change(search, { target: { value: 'vitest' } });

      expect(screen.getByText('test')).toBeTruthy();
      expect(screen.queryByText('dev')).toBeNull();

      // Click run
      fireEvent.click(screen.getByTitle('Run this script'));
      expect(onSelect).toHaveBeenCalledWith('test', 'vitest run');
    });
  });

  describe('File Inspection Mode', () => {
    const fileItem = {
      type: 'file' as const,
      path: 'src/lib/treeGraph.ts',
      ref: 'main',
    };

    it('renders file specs and does not show raw code by default, but allows expanding it', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: 'export function buildLinks() {}',
              isImage: false,
              sizeBytes: 1024,
              linesCount: 35,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByTestId('open-editor-button')).toBeTruthy());
      expect(screen.getByText('Git Ref: main')).toBeTruthy();
      expect(screen.getByText('TS')).toBeTruthy();
      expect(screen.getByText('35')).toBeTruthy();

      // Raw code is NOT displayed by default
      expect(screen.queryByTestId('file-code-container')).toBeNull();

      // The raw preview toggle sits immediately above the editor button
      const toggleBtn = screen.getByTestId('toggle-raw-code-button');
      const openEditorBtn = screen.getByTestId('open-editor-button');
      expect(toggleBtn.compareDocumentPosition(openEditorBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      // Toggling raw code preview displays it
      fireEvent.click(toggleBtn);
      expect(screen.getByTestId('file-code-container')).toBeTruthy();
      expect(screen.getByText('export function buildLinks() {}')).toBeTruthy();
    });

    it('isolates wheel events so scrolling the panel never zooms the canvas', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: 'export const x = 1;',
              isImage: false,
              sizeBytes: 32,
              linesCount: 3,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByTestId('open-editor-button')).toBeTruthy());

      const aside = screen.getByTestId('inspector-sidebar');
      const documentWheelSpy = vi.fn();
      document.addEventListener('wheel', documentWheelSpy);
      aside.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 120 }));
      expect(documentWheelSpy).not.toHaveBeenCalled();
      document.removeEventListener('wheel', documentWheelSpy);
    });

    it('renders the detailed PACKAGE panel for package.json with group counters', async () => {
      const packageJsonItem = {
        type: 'file' as const,
        path: 'package.json',
        ref: 'WORKTREE',
      };

      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: JSON.stringify({
                name: 'starbloom',
                version: '4.18.1',
                description: 'A 3D project starbloom',
                license: 'MIT',
                type: 'module',
                packageManager: 'yarn@4.18.1',
                engines: { node: '>=18.0.0' },
                dependencies: { react: '^18.2.0', three: '^0.149.0' },
                devDependencies: { vitest: '^1.6.1' },
                scripts: { dev: 'next dev', build: 'next build', test: 'vitest run' },
              }),
              isImage: false,
              sizeBytes: 512,
              linesCount: 20,
            }),
          ),
        ),
      );

      const inspectSpy = vi.fn();
      const selectNodeSpy = vi.fn();
      window.addEventListener('starbloom:inspect', inspectSpy);
      window.addEventListener('starbloom:selectnode', selectNodeSpy);

      render(<InspectorSidebar item={packageJsonItem} onClose={() => undefined} />);

      const panel = await screen.findByTestId('package-json-panel');
      expect(panel).toBeTruthy();
      expect(screen.getByText('starbloom')).toBeTruthy();
      expect(screen.getByText('v4.18.1')).toBeTruthy();
      expect(screen.getByText('Git Ref: WORKTREE')).toBeTruthy();
      expect(screen.getByText('Go to Deps (2)')).toBeTruthy();
      expect(screen.getByText('Go to Dev Deps (1)')).toBeTruthy();
      expect(screen.getByText('Go to Scripts (3)')).toBeTruthy();

      fireEvent.click(screen.getByTestId('go-to-deps'));
      fireEvent.click(screen.getByTestId('go-to-dev-deps'));
      fireEvent.click(screen.getByTestId('go-to-scripts'));

      expect(selectNodeSpy.mock.calls.map(([event]) => (event as CustomEvent).detail.nodeId)).toEqual([
        'deps',
        'devDeps',
        'npm-scripts',
      ]);
      expect(inspectSpy.mock.calls.map(([event]) => (event as CustomEvent).detail)).toEqual([
        { type: 'aggregator', id: 'deps', label: 'Deps', kind: 'group', ref: 'WORKTREE' },
        { type: 'aggregator', id: 'devDeps', label: 'Dev Deps', kind: 'group', ref: 'WORKTREE' },
        {
          type: 'scripts-group',
          scripts: { dev: 'next dev', build: 'next build', test: 'vitest run' },
        },
      ]);

      window.removeEventListener('starbloom:inspect', inspectSpy);
      window.removeEventListener('starbloom:selectnode', selectNodeSpy);
    });

    it('ignores malformed package.json values in the summary', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: JSON.stringify({
                name: { unexpected: 'object' },
                dependencies: 'not-an-object',
                devDependencies: ['not', 'a', 'map'],
                engines: { node: { range: '>=18' } },
                scripts: { build: { command: 'unexpected' } },
              }),
              isImage: false,
              sizeBytes: 120,
              linesCount: 9,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={{ type: 'file', path: 'package.json', ref: 'HEAD' }} onClose={() => undefined} />);

      await screen.findByTestId('package-json-panel');
      expect(screen.getByText('Untitled project')).toBeTruthy();
      expect(screen.getByText('Go to Deps (0)')).toBeTruthy();
      expect(screen.getByText('Go to Dev Deps (0)')).toBeTruthy();
      expect(screen.getByText('Go to Scripts (0)')).toBeTruthy();
    });

    it('opens file in external editor when clicking open button', async () => {
      const fetchMock = vi.fn((url: string) => {
        if (url === '/api/file/open') {
          return Promise.resolve(jsonResponse({ ok: true }));
        }
        return Promise.resolve(jsonResponse({ content: 'code', sizeBytes: 10 }));
      });
      vi.stubGlobal('fetch', fetchMock);

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      const openBtn = await screen.findByTestId('open-editor-button');
      fireEvent.click(openBtn);

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/file/open',
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ path: 'src/lib/treeGraph.ts' }),
          }),
        ),
      );
    });

    it('renders image preview for image files instead of raw code', async () => {
      const imageItem = {
        type: 'file' as const,
        path: 'public/avatar.png',
        ref: 'main',
      };

      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: '',
              isImage: true,
              dataUrl:
                'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
              sizeBytes: 68,
              linesCount: 0,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={imageItem} onClose={() => undefined} />);
      const preview = await screen.findByTestId('image-preview-container');
      expect(preview).toBeTruthy();
      const img = screen.getByTestId('image-preview-img') as HTMLImageElement;
      expect(img.src).toContain('data:image/png;base64');
      expect(screen.queryByTestId('file-code-container')).toBeNull();
    });

    it('renders SVG image preview for SVG files', async () => {
      const svgItem = {
        type: 'file' as const,
        path: 'public/logo.svg',
        ref: 'main',
      };

      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content:
                '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="5"/></svg>',
              isImage: true,
              dataUrl:
                'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2210%22%20height%3D%2210%22%3E%3Ccircle%20cx%3D%225%22%20cy%3D%225%22%20r%3D%225%22%2F%3E%3C%2Fsvg%3E',
              sizeBytes: 85,
              linesCount: 1,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={svgItem} onClose={() => undefined} />);
      const preview = await screen.findByTestId('image-preview-container');
      expect(preview).toBeTruthy();
      const img = screen.getByTestId('image-preview-img') as HTMLImageElement;
      expect(img.src).toContain('data:image/svg+xml');
      expect(screen.getByText('Vector SVG')).toBeTruthy();
      expect(screen.queryByTestId('file-code-container')).toBeNull();
    });

    it('renders code quality and complexity section when complexity report is available', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: 'export function complexFn() {}',
              isImage: false,
              sizeBytes: 1024,
              linesCount: 35,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByTestId('open-editor-button')).toBeTruthy());

      // Initially no complexity card
      expect(screen.queryByTestId('file-complexity-card')).toBeNull();

      // Dispatch starbloom:complexityreport event with data for src/lib/treeGraph.ts
      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:complexityreport', {
            detail: {
              ok: true,
              threshold: 15,
              summary: {
                filesCount: 1,
                functionsCount: 1,
                overThresholdCount: 1,
                avgCognitive: 18,
                p90Cognitive: 18,
              },
              files: {
                'src/lib/treeGraph.ts': {
                  ok: true,
                  filename: 'src/lib/treeGraph.ts',
                  sloc: 35,
                  functionsCount: 1,
                  cognitiveSum: 18,
                  cognitiveMax: 18,
                  cyclomaticSum: 6,
                  cyclomaticMax: 6,
                  churn: 4,
                  hotspot: 24,
                  functions: [
                    {
                      name: 'complexFn',
                      cognitive: 18,
                      cyclomatic: 6,
                      maxNesting: 3,
                      sloc: 20,
                      paramsCount: 2,
                      start: { line: 5, column: 0 },
                      end: { line: 25, column: 1 },
                    },
                  ],
                },
              },
            },
          }),
        );
      });

      // Now the complexity card is displayed
      const card = screen.getByTestId('file-complexity-card');
      expect(card).toBeTruthy();
      expect(screen.getByTestId('file-diagnostic-alerts').textContent).toContain('Error');
      expect(screen.getByTestId('file-diagnostic-alerts').textContent).toContain(
        'Cognitive complexity 18 meets or exceeds the threshold (15).',
      );
      expect(screen.getByText('Max 18')).toBeTruthy();
      expect(screen.getByText('Hotspot 24')).toBeTruthy();
      expect(screen.getByText('complexFn')).toBeTruthy();

      // Clicking Open Quality Dashboard dispatches starbloom:openqualitymodal
      const openQualitySpy = vi.fn();
      window.addEventListener('starbloom:openqualitymodal', openQualitySpy);
      const dashboardBtn = screen.getByText('Open Quality Dashboard');
      fireEvent.click(dashboardBtn);
      expect(openQualitySpy).toHaveBeenCalledTimes(1);
    });

    it('shows a warning and its cause for files with moderate complexity risk', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            jsonResponse({
              content: 'export function complexFn() {}',
              isImage: false,
              sizeBytes: 1024,
              linesCount: 35,
            }),
          ),
        ),
      );

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByTestId('open-editor-button')).toBeTruthy());

      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:complexityreport', {
            detail: {
              ok: true,
              threshold: 15,
              summary: {
                filesCount: 1,
                functionsCount: 1,
                overThresholdCount: 0,
                avgCognitive: 10,
                p90Cognitive: 10,
              },
              files: {
                'src/lib/treeGraph.ts': {
                  ok: true,
                  filename: 'src/lib/treeGraph.ts',
                  sloc: 35,
                  functionsCount: 1,
                  cognitiveSum: 10,
                  cognitiveMax: 10,
                  cyclomaticSum: 3,
                  cyclomaticMax: 3,
                  churn: 3,
                  hotspot: 12,
                  functions: [],
                },
              },
            },
          }),
        );
      });

      const alerts = screen.getByTestId('file-diagnostic-alerts');
      expect(alerts.textContent).toContain('Warning');
      expect(alerts.textContent).toContain('Cognitive complexity 10 is approaching the threshold (15).');
      expect(alerts.textContent).toContain('Hotspot risk 12 needs attention.');
    });
  });

  describe('Pure Aggregator Mode', () => {
    const aggregatorItem = {
      type: 'aggregator' as const,
      id: 'src',
      label: 'src',
      kind: 'folder' as const,
      ref: 'main',
    };

    it('renders children list and dispatches select events on child click', async () => {
      const selectNodeSpy = vi.fn();
      window.addEventListener('starbloom:selectnode', selectNodeSpy);

      render(<InspectorSidebar item={aggregatorItem} onClose={() => undefined} />);

      // Announce scandata
      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:scandata', {
            detail: {
              scan: {
                src: { kind: 'folder', label: 'src', icon: 'folder', color: '#10b981' },
                'src/index.ts': { kind: 'file', label: 'index.ts', icon: 'typescript', color: '#3b82f6' },
                'src/components': { kind: 'folder', label: 'components', icon: 'folder', color: '#10b981' },
              },
            },
          }),
        );
      });

      await waitFor(() => expect(screen.getByTestId('child-node-src/index.ts')).toBeTruthy());
      expect(screen.getByTestId('child-node-src/components')).toBeTruthy();

      // Click child node
      fireEvent.click(screen.getByTestId('child-node-src/index.ts'));
      expect(selectNodeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: { nodeId: 'src/index.ts' },
        }),
      );

      window.removeEventListener('starbloom:selectnode', selectNodeSpy);
    });

    it('uses the selected folder scan so diff-only children are listed', () => {
      render(
        <InspectorSidebar
          item={{
            ...aggregatorItem,
            id: 'src/config',
            label: 'config',
            scanData: {
              src: { kind: 'folder', label: 'src', icon: 'folder', color: '#10b981' },
              'src/config': { kind: 'folder', label: 'config', icon: 'folder', color: '#10b981' },
              'src/config/current.ts': { kind: 'file', label: 'current.ts', icon: null, color: '#fff' },
              'src/config/removed.ts': { kind: 'file', label: 'removed.ts', icon: null, color: '#fff' },
            },
          }}
          scanData={{
            src: { kind: 'folder', label: 'src', icon: 'folder', color: '#10b981' },
            'src/config': { kind: 'folder', label: 'config', icon: 'folder', color: '#10b981' },
          }}
          onClose={() => undefined}
        />,
      );

      expect(screen.getByTestId('child-node-src/config/current.ts')).toBeTruthy();
      expect(screen.getByTestId('child-node-src/config/removed.ts')).toBeTruthy();
      expect(screen.queryByText('No children found')).toBeNull();
    });

    it('renders devDeps aggregator with packages count and selectable package children', async () => {
      const devDepsItem = {
        type: 'aggregator' as const,
        id: 'devDeps',
        label: 'Dev Deps',
        kind: 'group' as const,
        ref: 'main',
      };

      const selectNodeSpy = vi.fn();
      window.addEventListener('starbloom:selectnode', selectNodeSpy);

      const mockScan: Record<string, TechConfig> = {
        devDeps: { kind: 'group', label: 'Dev Deps', icon: 'package.json', color: '#5d4e37' },
        'package.json': { kind: 'group', label: 'package.json', icon: 'package.json', color: '#cb3837' },
        vitest: { kind: 'devDep', label: 'vitest', icon: 'vitest', color: '#facc15' },
        typescript: { kind: 'devDep', label: 'typescript', icon: 'typescript', color: '#3178c6' },
        'script:test': { kind: 'devDep', label: 'test', icon: 'script', color: '#8b4513' },
      };

      render(<InspectorSidebar item={devDepsItem} scanData={mockScan} onClose={() => undefined} />);

      // Shows package count badge (2 packages, excluding script:test)
      expect(screen.getByText('2 packages')).toBeTruthy();
      expect(screen.getByText('Dev Dependencies')).toBeTruthy();

      // Renders both devDep packages
      expect(screen.getByTestId('child-node-typescript')).toBeTruthy();
      expect(screen.getByTestId('child-node-vitest')).toBeTruthy();
      expect(screen.queryByTestId('child-node-script:test')).toBeNull();

      // Click on vitest child node
      fireEvent.click(screen.getByTestId('child-node-vitest'));
      expect(selectNodeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: { nodeId: 'vitest' },
        }),
      );

      window.removeEventListener('starbloom:selectnode', selectNodeSpy);
    });
  });

  describe('Closing & Escape key', () => {
    it('uses the drawer exit animation while closing', () => {
      render(
        <InspectorSidebar
          item={{ type: 'script', name: 'dev', command: 'next dev' }}
          onClose={() => undefined}
          exiting
        />,
      );

      const sidebar = screen.getByTestId('inspector-sidebar');
      expect(sidebar.classList.contains('animate-slide-drawer-out')).toBe(true);
      expect(sidebar.classList.contains('pointer-events-none')).toBe(true);
    });

    it('triggers onClose when close button is clicked', () => {
      const onClose = vi.fn();
      render(<InspectorSidebar item={{ type: 'script', name: 'dev', command: 'next dev' }} onClose={onClose} />);

      fireEvent.click(screen.getByLabelText('Close inspector'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not render the Back to project button at the bottom', () => {
      const onClose = vi.fn();
      render(<InspectorSidebar item={{ type: 'script', name: 'dev', command: 'next dev' }} onClose={onClose} />);

      expect(screen.queryByLabelText('Back to project')).toBeNull();
    });

    it('triggers onClose when pressing Escape key', () => {
      const onClose = vi.fn();
      render(<InspectorSidebar item={{ type: 'script', name: 'dev', command: 'next dev' }} onClose={onClose} />);

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
