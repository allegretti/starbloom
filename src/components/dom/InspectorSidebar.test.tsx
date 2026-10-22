import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

    it('loads file content from git API', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(jsonResponse({ content: 'export function buildLinks() {}' }))),
      );

      render(<InspectorSidebar item={fileItem} onClose={() => undefined} />);
      await waitFor(() => expect(screen.getByText('export function buildLinks() {}')).toBeTruthy());
      expect(screen.getByText('Ref: main')).toBeTruthy();
    });
  });

  describe('Closing & Escape key', () => {
    it('triggers onClose when close button is clicked', () => {
      const onClose = vi.fn();
      render(<InspectorSidebar item={{ type: 'script', name: 'dev', command: 'next dev' }} onClose={onClose} />);

      fireEvent.click(screen.getByLabelText('Close inspector'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('triggers onClose when pressing Escape key', () => {
      const onClose = vi.fn();
      render(<InspectorSidebar item={{ type: 'script', name: 'dev', command: 'next dev' }} onClose={onClose} />);

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
