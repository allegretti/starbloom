import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DiffSelector, { resetDiffSelectorState } from './DiffSelector';
import BranchSelector from './BranchSelector';

const push = vi.fn();
let query: Record<string, string> = {};

vi.mock('next/router', () => ({
  useRouter: () => ({ query, push }),
}));

const branches = { local: ['main', 'dev'], remote: ['origin/main'] };

function listen<T>(name: string) {
  const calls: T[] = [];
  const handler = (event: Event) => calls.push((event as CustomEvent<T>).detail);
  window.addEventListener(name, handler);
  return { calls, stop: () => window.removeEventListener(name, handler) };
}

beforeEach(() => {
  query = {};
  push.mockClear();
  resetDiffSelectorState();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('DiffSelector', () => {
  it('emits starbloom:diffbasechange with the chosen base (and null for off)', () => {
    const spy = listen<{ base: string | null }>('starbloom:diffbasechange');
    render(<DiffSelector branches={branches} />);
    const select = screen.getByLabelText('Diff') as HTMLSelectElement;

    fireEvent.change(select, { target: { value: 'dev' } });
    fireEvent.change(select, { target: { value: '' } });
    spy.stop();

    expect(spy.calls).toEqual([{ base: 'dev' }, { base: null }]);
  });

  it('renders the +/- counts it receives through starbloom:diffresult', () => {
    render(<DiffSelector branches={branches} />);
    expect(screen.queryByText('+2')).toBeNull();

    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:diffresult', { detail: { baseRef: 'dev', added: 2, removed: 1, modified: 3 } }),
      );
    });
    expect(screen.getByText('+2')).toBeTruthy();
    expect(screen.getByText('−1')).toBeTruthy();
    expect(screen.getByText('~3')).toBeTruthy();

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:diffresult', { detail: null }));
    });
    expect(screen.queryByText('+2')).toBeNull();
  });

  it('resets on starbloom:branchchange', () => {
    render(<DiffSelector branches={branches} />);
    const select = screen.getByLabelText('Diff') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'dev' } });
    expect(select.value).toBe('dev');

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:branchchange', { detail: { ref: 'main' } }));
    });
    expect(select.value).toBe('');
  });

  it('leaves the current ref out of the options', () => {
    query = { ref: 'main' };
    render(<DiffSelector branches={branches} />);
    const values = Array.from(screen.getByLabelText('Diff').querySelectorAll('option')).map((o) => o.value);
    expect(values).not.toContain('main');
    expect(values).toContain('HEAD');
    expect(values).toContain('dev');
  });

  it('is disabled when there is nothing to compare with', () => {
    render(<DiffSelector branches={null} />);
    expect((screen.getByLabelText('Diff') as HTMLSelectElement).disabled).toBe(true);
  });

  it('toggles diff isolation when Isolate button is clicked or I key is pressed', () => {
    const isolateSpy = listen<{ isolate: boolean }>('starbloom:diffisolate');
    const focusSpy = listen<{ layer?: string }>('starbloom:diffsubgraphfocus');

    render(<DiffSelector branches={branches} />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:diffresult', { detail: { baseRef: 'dev', added: 2, removed: 0, modified: 1 } }),
      );
    });

    const isolateBtn = screen.getByTestId('diff-isolate-button');
    expect(isolateBtn).toBeDefined();
    expect(isolateBtn.textContent).toContain('Isolate');

    // Click isolate button
    act(() => {
      fireEvent.click(isolateBtn);
    });
    expect(isolateBtn.textContent).toContain('Isolated');
    expect(isolateSpy.calls).toEqual([{ isolate: true }]);
    expect(focusSpy.calls.length).toBe(1);

    // Press I key to toggle back
    act(() => {
      fireEvent.keyDown(window, { key: 'i' });
    });
    expect(isolateBtn.textContent).toContain('Isolate');
    expect(isolateSpy.calls).toEqual([{ isolate: true }, { isolate: false }]);

    isolateSpy.stop();
    focusSpy.stop();
  });

  it('filters by layer when diff badge is clicked and resets when All is clicked', () => {
    const filterSpy = listen<{ layer: string }>('starbloom:difffilter');

    render(<DiffSelector branches={branches} />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent('starbloom:diffresult', { detail: { baseRef: 'dev', added: 2, removed: 1, modified: 3 } }),
      );
    });

    const addedBtn = screen.getByTestId('diff-badge-added');
    act(() => {
      fireEvent.click(addedBtn);
    });
    expect(filterSpy.calls).toEqual([{ layer: 'added' }]);

    // Reset button 'All' should be visible
    const resetBtn = screen.getByTestId('diff-reset-layer');
    expect(resetBtn).toBeDefined();

    act(() => {
      fireEvent.click(resetBtn);
    });
    expect(filterSpy.calls).toEqual([{ layer: 'added' }, { layer: 'all' }]);

    filterSpy.stop();
  });
});

describe('BranchSelector', () => {
  it('lists HEAD, local and remote branches', () => {
    render(<BranchSelector branches={branches} />);
    const values = Array.from(screen.getByLabelText('Branch').querySelectorAll('option')).map((o) => o.value);
    expect(values).toEqual(['WORKTREE', 'HEAD', 'main', 'dev', 'origin/main']);
  });

  it('emits starbloom:branchchange and pushes the ref to the URL', () => {
    const spy = listen<{ ref: string }>('starbloom:branchchange');
    render(<BranchSelector branches={branches} />);

    fireEvent.change(screen.getByLabelText('Branch'), { target: { value: 'origin/main' } });
    spy.stop();

    expect(spy.calls).toEqual([{ ref: 'origin/main' }]);
    expect(push).toHaveBeenCalledWith('/?ref=origin%2Fmain');
  });

  it('follows ?ref= deep links', () => {
    query = { ref: 'dev' };
    render(<BranchSelector branches={branches} />);
    expect((screen.getByLabelText('Branch') as HTMLSelectElement).value).toBe('dev');
  });

  it('shows the offline status', () => {
    render(<BranchSelector branches={null} offline />);
    expect(screen.getByText('offline')).toBeTruthy();
  });
});
