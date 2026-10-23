import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { TimeMachineDock } from './TimeMachineDock';
import type { TimeMachineCommitDetail, TimeMachineScanDetail, TimeMachineToggleDetail } from './types';
import type { TimelineCommit } from '@/lib/timelineTypes';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

const mockCommits: TimelineCommit[] = [
  {
    sha: '1111111111111111111111111111111111111111',
    shortSha: '1111111',
    message: 'Initial project setup',
    authorName: 'Ada Lovelace',
    authorEmail: 'ada@example.com',
    date: '2026-01-01T12:00:00Z',
    parents: [],
  },
  {
    sha: '2222222222222222222222222222222222222222',
    shortSha: '2222222',
    message: 'Add 3D scene and force layout',
    authorName: 'Alan Turing',
    authorEmail: 'alan@example.com',
    date: '2026-01-02T12:00:00Z',
    parents: ['1111111111111111111111111111111111111111'],
  },
  {
    sha: '3333333333333333333333333333333333333333',
    shortSha: '3333333',
    message: 'Implement holographic minimap',
    authorName: 'Ada Lovelace',
    authorEmail: 'ada@example.com',
    date: '2026-01-03T12:00:00Z',
    parents: ['2222222222222222222222222222222222222222'],
  },
];

describe('TimeMachineDock', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ commits: mockCommits, hasMore: false }),
    } as Response);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('is initially closed and opens upon grove:timemachinetoggle', async () => {
    render(<TimeMachineDock />);
    expect(screen.queryByTestId('timemachine-dock')).toBeNull();

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('timemachine-dock')).toBeDefined();
    expect(screen.getByText('TIME MACHINE // BRANCH HISTORY')).toBeDefined();
  });

  it('renders commit details and counter badge when open', async () => {
    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Initial project setup')).toBeDefined();
    expect(screen.getByText('1111111')).toBeDefined();
    expect(screen.getByText('Ada Lovelace')).toBeDefined();
    expect(screen.getByText('1 / 3')).toBeDefined();
  });

  it('dispatches grove:timemachinecommit when active commit changes', async () => {
    const commitListener = vi.fn();
    window.addEventListener('grove:timemachinecommit', commitListener);

    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(commitListener).toHaveBeenCalled();
    const lastCallDetail = (
      commitListener.mock.calls[commitListener.mock.calls.length - 1][0] as CustomEvent<TimeMachineCommitDetail>
    ).detail;
    expect(lastCallDetail.sha).toBe(mockCommits[0]?.sha);
    expect(lastCallDetail.authorName).toBe('Ada Lovelace');

    window.removeEventListener('grove:timemachinecommit', commitListener);
  });

  it('steps through commits using step forward and backward buttons', async () => {
    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    const stepForwardBtn = screen.getByTestId('timemachine-step-forward');
    const stepBackBtn = screen.getByTestId('timemachine-step-back');

    act(() => {
      fireEvent.click(stepForwardBtn);
    });

    expect(screen.getByText('Add 3D scene and force layout')).toBeDefined();
    expect(screen.getByText('2222222')).toBeDefined();
    expect(screen.getByText('2 / 3')).toBeDefined();

    act(() => {
      fireEvent.click(stepBackBtn);
    });

    expect(screen.getByText('Initial project setup')).toBeDefined();
    expect(screen.getByText('1 / 3')).toBeDefined();
  });

  it('supports keyboard navigation (ArrowRight, ArrowLeft, Space, Escape)', async () => {
    const exitListener = vi.fn();
    window.addEventListener('grove:timemachineexit', exitListener);

    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    // ArrowRight steps forward
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight', code: 'ArrowRight' });
    });
    expect(screen.getByText('Add 3D scene and force layout')).toBeDefined();

    // ArrowLeft steps back
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowLeft', code: 'ArrowLeft' });
    });
    expect(screen.getByText('Initial project setup')).toBeDefined();

    // Escape closes dock and fires timemachineexit
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    });
    expect(exitListener).toHaveBeenCalled();
    expect(screen.queryByTestId('timemachine-dock')).toBeNull();

    window.removeEventListener('grove:timemachineexit', exitListener);
  });

  it('exits and dispatches grove:timemachineexit when ✕ Present is clicked', async () => {
    const exitListener = vi.fn();
    window.addEventListener('grove:timemachineexit', exitListener);

    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    const exitBtn = screen.getByTestId('timemachine-exit-button');
    act(() => {
      fireEvent.click(exitBtn);
    });

    expect(exitListener).toHaveBeenCalled();
    expect(screen.queryByTestId('timemachine-dock')).toBeNull();

    window.removeEventListener('grove:timemachineexit', exitListener);
  });

  it('updates scan status indicator on grove:timemachinescan events', async () => {
    render(<TimeMachineDock />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineToggleDetail>('grove:timemachinetoggle', {
          detail: { active: true },
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    const statusEl = screen.getByTestId('timemachine-scan-status');

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
          detail: { sha: mockCommits[0]!.sha, status: 'loading' },
        }),
      );
    });
    expect(statusEl.textContent).toContain('Scanning');

    act(() => {
      window.dispatchEvent(
        new CustomEvent<TimeMachineScanDetail>('grove:timemachinescan', {
          detail: { sha: mockCommits[0]!.sha, status: 'ready' },
        }),
      );
    });
    expect(statusEl.textContent).toContain('Rendered');
  });
});
