import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RemoteChip from './RemoteChip';
import FileSidebar from './FileSidebar';
import type { GitStatus } from '../../../server/git.mjs';

const status = (over: Partial<GitStatus> = {}): GitStatus => ({
  remote: { name: 'origin', label: 'github.com/org/repo', webUrl: 'https://github.com/org/repo' },
  ahead: 2,
  behind: 1,
  available: true,
  ...over,
});

const jsonResponse = (body: unknown) => ({ json: () => Promise.resolve(body) }) as Response;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RemoteChip', () => {
  it('renders nothing without a remote', () => {
    const { container } = render(<RemoteChip status={null} />);
    expect(container.firstChild).toBeNull();
    const none = render(<RemoteChip status={status({ remote: null })} />);
    expect(none.container.firstChild).toBeNull();
  });

  it('shows ahead/behind only when the branch has an upstream', () => {
    const { unmount } = render(<RemoteChip status={status()} />);
    expect(screen.getByText(/↑2/).textContent).toContain('↓1');
    unmount();

    render(<RemoteChip status={status({ available: false, ahead: 0, behind: 0 })} />);
    expect(screen.queryByText(/↑/)).toBeNull();
  });

  it('links the remote when it has a web URL, labels it otherwise', () => {
    const { unmount } = render(<RemoteChip status={status()} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://github.com/org/repo');
    unmount();

    render(<RemoteChip status={status({ remote: { name: 'origin', label: 'origin', webUrl: null } })} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('origin')).toBeTruthy();
  });

  it('posts a JSON fetch, disables the button while busy, then emits grove:gitrefresh', async () => {
    let resolve!: (r: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
    vi.stubGlobal('fetch', fetchMock);
    const refresh = vi.fn();
    window.addEventListener('grove:gitrefresh', refresh);

    render(<RemoteChip status={status()} />);
    const button = screen.getByRole('button') as HTMLButtonElement;
    fireEvent.click(button);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/git/fetch?remote=origin',
      expect.objectContaining({ method: 'POST', headers: { 'content-type': 'application/json' } }),
    );
    await waitFor(() => expect(button.disabled).toBe(true));
    expect(button.textContent).toBe('fetching…');
    expect(refresh).not.toHaveBeenCalled();

    await act(async () => resolve(jsonResponse({ ok: true })));
    await waitFor(() => expect(button.textContent).toBe('ok'));
    expect(refresh).toHaveBeenCalledTimes(1);
    window.removeEventListener('grove:gitrefresh', refresh);
  });

  it('reports a failed fetch with auth failure message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ ok: false, code: 'AUTH', message: 'Authentication failed' }))),
    );
    const refresh = vi.fn();
    window.addEventListener('grove:gitrefresh', refresh);

    render(<RemoteChip status={status()} />);
    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByText('auth failed')).toBeTruthy());
    expect(screen.getByRole('button').textContent).toBe('retry');
    expect(refresh).not.toHaveBeenCalled();
    window.removeEventListener('grove:gitrefresh', refresh);
  });

  it('reports an offline network failure gracefully', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse({ ok: false, code: 'NETWORK', message: 'the remote could not be reached' })),
      ),
    );

    render(<RemoteChip status={status()} />);
    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByText('offline')).toBeTruthy());
  });
});

describe('FileSidebar', () => {
  const file = { path: 'src/a.ts', ref: 'main' };

  it('loads the JSON { content } at the given ref', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({ content: 'const a = 1;' })));
    vi.stubGlobal('fetch', fetchMock);

    render(<FileSidebar file={file} onClose={() => undefined} />);
    expect(screen.getByText('Loading file content...')).toBeTruthy();

    await waitFor(() => expect(screen.getByText('const a = 1;')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledWith('/api/git/show?path=src%2Fa.ts&ref=main');
    expect(screen.getByText(/\(not HEAD\)/)).toBeTruthy();
  });

  it('shows the API error instead of content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ error: 'nope', code: 'GIT' }))),
    );
    render(<FileSidebar file={file} onClose={() => undefined} />);
    await waitFor(() => expect(screen.getByText('// No content (nope)')).toBeTruthy());
  });

  it('shows network errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    render(<FileSidebar file={file} onClose={() => undefined} />);
    await waitFor(() => expect(screen.getByText('Error: offline')).toBeTruthy());
  });

  it('calls onClose from the close button', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ content: 'x' }))),
    );
    const onClose = vi.fn();
    render(<FileSidebar file={{ path: 'a', ref: 'HEAD' }} onClose={onClose} />);
    await waitFor(() => expect(screen.getByText('x')).toBeTruthy());
    expect(screen.queryByText(/\(not HEAD\)/)).toBeNull();

    fireEvent.click(screen.getByLabelText('Close file panel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose from the Back to project button', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ content: 'x' }))),
    );
    const onClose = vi.fn();
    render(<FileSidebar file={{ path: 'a', ref: 'HEAD' }} onClose={onClose} />);
    await waitFor(() => expect(screen.getByText('x')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Back to project' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
