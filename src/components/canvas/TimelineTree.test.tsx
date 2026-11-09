import { render, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import TimelineTree from './TimelineTree';
import type { TimelineCommitDetail, TimelineScanDetail } from '@/lib/timelineTypes';

vi.mock('@/components/canvas/Tree', () => ({
  default: ({ data, diff, onNodeClick }: any) => (
    <>
      <div data-testid='mock-tree' data-nodes={Object.keys(data).length} data-diff={diff ? diff.baseRef : 'none'} />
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

  it('listens for grove:timelinecommit, fetches scan, and emits ready status', async () => {
    const scanEvents: TimelineScanDetail[] = [];
    const inspectEvents: Array<Record<string, unknown>> = [];
    const scanListener = (e: Event) => {
      scanEvents.push((e as CustomEvent<TimelineScanDetail>).detail);
    };
    const inspectListener = (e: Event) => {
      inspectEvents.push((e as CustomEvent<Record<string, unknown>>).detail);
    };
    window.addEventListener('grove:timelinescan', scanListener);
    window.addEventListener('grove:inspect', inspectListener);

    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('sha-1')) {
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
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          scan: {
            'package.json': { label: 'pkg', kind: 'file' },
            'index.ts': { label: 'index', kind: 'file' },
            'src/config': { label: 'config', kind: 'folder' },
            'src/config/current.ts': { label: 'current.ts', kind: 'file' },
          },
        }),
      } as Response);
    });

    render(<TimelineTree />);

    // Commit 1
    await act(async () => {
      window.dispatchEvent(new CustomEvent<TimelineCommitDetail>('grove:timelinecommit', { detail: { sha: 'sha-1' } }));
      await Promise.resolve();
    });

    expect(scanEvents).toContainEqual({ sha: 'sha-1', status: 'loading' });
    expect(scanEvents).toContainEqual({ sha: 'sha-1', status: 'ready' });

    // Commit 2 (should diff against Commit 1)
    await act(async () => {
      window.dispatchEvent(new CustomEvent<TimelineCommitDetail>('grove:timelinecommit', { detail: { sha: 'sha-2' } }));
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

    window.removeEventListener('grove:timelinescan', scanListener);
    window.removeEventListener('grove:inspect', inspectListener);
  });
});
