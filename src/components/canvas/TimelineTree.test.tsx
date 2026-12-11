import { render, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import TimelineTree from './TimelineTree';
import type { TimelineCommitDetail, TimelineScanDetail } from '@/lib/timelineTypes';

vi.mock('@/components/canvas/Tree', () => ({
  default: ({ data, diff, freezeInitialLayout, onNodeClick }: any) => (
    <>
      <div
        data-testid='mock-tree'
        data-nodes={Object.keys(data).length}
        data-diff={diff ? diff.baseRef : 'none'}
        data-freeze={freezeInitialLayout ? 'true' : 'false'}
      />
      <button data-testid='select-folder' onClick={() => onNodeClick('src/config')}>
        Select folder
      </button>
    </>
  ),
}));

vi.mock('@/components/canvas/UserParticles', () => ({
  UserParticles: () => <div data-testid='mock-user-particles' />,
}));

describe('TimelineTree', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('listens for starbloom:timelinecommit, fetches scan, and emits ready status', async () => {
    const scanEvents: TimelineScanDetail[] = [];
    const inspectEvents: Array<Record<string, unknown>> = [];
    const scanListener = (e: Event) => {
      scanEvents.push((e as CustomEvent<TimelineScanDetail>).detail);
    };
    const inspectListener = (e: Event) => {
      inspectEvents.push((e as CustomEvent<Record<string, unknown>>).detail);
    };
    window.addEventListener('starbloom:timelinescan', scanListener);
    window.addEventListener('starbloom:inspect', inspectListener);

    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      // The second commit is fetched as a delta against the first one, which is
      // what the server does when it already has the base scan.
      if (url.includes('/api/git/scan-diff')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            full: false,
            base: 'sha-1',
            ref: 'sha-2',
            nodes: {
              'index.ts': { label: 'index', kind: 'file' },
              'src/config/current.ts': { label: 'current.ts', kind: 'file' },
            },
            removed: ['src/config/removed.ts'],
          }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          scan: {
            'package.json': { label: 'pkg', kind: 'file' },
            'src/config': { label: 'config', kind: 'folder' },
            'src/config/removed.ts': { label: 'removed.ts', kind: 'file' },
          },
        }),
      } as Response);
    });

    render(<TimelineTree />);

    // Commit 1
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', { detail: { sha: 'sha-1' } }),
      );
      await Promise.resolve();
    });

    expect(scanEvents).toContainEqual({ sha: 'sha-1', status: 'loading' });
    expect(scanEvents).toContainEqual({ sha: 'sha-1', status: 'ready' });

    // Commit 2 (should diff against Commit 1)
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', { detail: { sha: 'sha-2' } }),
      );
      await Promise.resolve();
    });

    expect(scanEvents).toContainEqual({ sha: 'sha-2', status: 'loading' });
    expect(scanEvents).toContainEqual({ sha: 'sha-2', status: 'ready' });
    await act(async () => {
      const folderButton = document.querySelector('[data-testid="select-folder"]');
      folderButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(inspectEvents[inspectEvents.length - 1]).toMatchObject({
      type: 'aggregator',
      id: 'src/config',
      scanData: {
        'src/config/removed.ts': { label: 'removed.ts', kind: 'file' },
        'src/config/current.ts': { label: 'current.ts', kind: 'file' },
      },
    });

    window.removeEventListener('starbloom:timelinescan', scanListener);
    window.removeEventListener('starbloom:inspect', inspectListener);
  });

  it('prefetches the next commit so playback never waits for its scan', async () => {
    const urls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      urls.push(url);
      if (url.includes('/api/git/scan-diff')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            full: false,
            base: 'sha-1',
            ref: 'sha-2',
            nodes: { 'src/config/current.ts': { label: 'current.ts', kind: 'file' } },
            removed: [],
          }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          scan: { 'src/config': { label: 'config', kind: 'folder' } },
        }),
      } as Response);
    });

    render(<TimelineTree />);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', {
          detail: { sha: 'sha-1', nextSha: 'sha-2' },
        }),
      );
      await Promise.resolve();
    });

    expect(urls.some((u) => u.includes('/api/git/scan-diff') && u.includes('ref=sha-2'))).toBe(true);

    // The warmed scan is reused: moving to it issues no extra request.
    const requestsAfterPrefetch = urls.length;
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', { detail: { sha: 'sha-2' } }),
      );
      await Promise.resolve();
    });
    expect(urls.length).toBe(requestsAfterPrefetch);
  });

  it('seeds a static baseline from baselineSha on mid-history ranges and resets on resetHistory', async () => {
    const urls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      urls.push(url);
      if (url.includes('scan-diff') && url.includes('ref=sha-10') && url.includes('base=sha-9')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            full: false,
            base: 'sha-9',
            ref: 'sha-10',
            nodes: { 'new-file.ts': { label: 'new-file.ts', kind: 'file' } },
            removed: [],
          }),
        } as Response);
      }
      if (url.includes('/api/git/scan?ref=sha-9')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            scan: {
              'package.json': { label: 'pkg', kind: 'file' },
              'existing.ts': { label: 'existing.ts', kind: 'file' },
            },
          }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          scan: { 'package.json': { label: 'pkg', kind: 'file' } },
        }),
      } as Response);
    });

    const baselineStates: boolean[] = [];
    const baselineListener = (e: Event) => {
      const detail = (e as CustomEvent<{ preparing?: boolean }>).detail;
      if (detail && typeof detail.preparing === 'boolean') {
        baselineStates.push(detail.preparing);
      }
    };
    window.addEventListener('starbloom:timelinebaseline', baselineListener);

    const { getByTestId } = render(<TimelineTree />);

    // Root start preserves EMPTY_ROOT
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', {
          detail: { sha: 'sha-1', baselineSha: null, resetHistory: true },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getByTestId('mock-tree').getAttribute('data-diff')).toBe('EMPTY_ROOT');

    // Switching to a mid-history window resets history and seeds from sha-9 baseline (no initial bloom)
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<TimelineCommitDetail>('starbloom:timelinecommit', {
          detail: { sha: 'sha-10', baselineSha: 'sha-9', resetHistory: true },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    window.removeEventListener('starbloom:timelinebaseline', baselineListener);

    expect(baselineStates[0]).toBe(false);
    expect(baselineStates).toContain(true);
    expect(baselineStates[baselineStates.length - 1]).toBe(false);
    expect(urls.some((u) => u.includes('/api/git/scan?ref=sha-9'))).toBe(true);
    expect(getByTestId('mock-tree').getAttribute('data-diff')).toBe('sha-9');
    expect(getByTestId('mock-tree').getAttribute('data-freeze')).toBe('true');
    expect(getByTestId('mock-tree').getAttribute('data-nodes')).toBe('3');
  });
});
