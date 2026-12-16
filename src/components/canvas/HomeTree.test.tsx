import ReactThreeTestRenderer from '@react-three/test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomeTree from './HomeTree';
import type { TechConfig } from '@/config/techIcons';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

vi.mock('@/hooks/useLiveScan', () => ({
  useLiveScan: () => ({ lastScan: null }),
}));

vi.mock('@/components/canvas/Tree', () => ({
  default: ({ data }: { data: Record<string, TechConfig> }) => (
    <group name='mock-tree' userData={{ nodeCount: Object.keys(data).length }} />
  ),
}));

vi.mock('@/components/canvas/UserParticles', () => ({
  UserParticles: () => null,
}));

const scan: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#3b82f6', icon: 'folder' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
};

const baseScan: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#3b82f6', icon: 'folder' },
};

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HomeTree', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches the working tree scan and announces it through starbloom:scandata', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(jsonResponse({ scan })));
    vi.stubGlobal('fetch', fetchMock);

    const scans: Array<Record<string, TechConfig>> = [];
    const listener = (event: Event) => scans.push((event as CustomEvent<Record<string, TechConfig>>).detail);
    window.addEventListener('starbloom:scandata', listener);

    const renderer = await ReactThreeTestRenderer.create(<HomeTree />);
    await ReactThreeTestRenderer.waitFor(() => {
      expect(renderer.scene.instance.getObjectByName('mock-tree')).toBeDefined();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/git/scan?ref=WORKTREE',
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(scans[scans.length - 1]).toEqual(scan);
    expect(renderer.scene.instance.getObjectByName('mock-tree')?.userData['nodeCount']).toBe(2);

    window.removeEventListener('starbloom:scandata', listener);
    await renderer.unmount();
  });

  it('refetches when the branch changes', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(jsonResponse({ scan })));
    vi.stubGlobal('fetch', fetchMock);

    const renderer = await ReactThreeTestRenderer.create(<HomeTree />);
    await ReactThreeTestRenderer.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:branchchange', { detail: { ref: 'main' } }));
    });
    await ReactThreeTestRenderer.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/git/scan?ref=main',
        expect.objectContaining({ signal: expect.anything() }),
      );
    });

    await renderer.unmount();
  });

  it('loads the base scan and publishes the diff counts', async () => {
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(jsonResponse({ scan: url.includes('BASE') ? baseScan : scan })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const results: Array<{ baseRef: string; added: number; removed: number; modified: number } | null> = [];
    const listener = (event: Event) =>
      results.push(
        (event as CustomEvent<{ baseRef: string; added: number; removed: number; modified: number } | null>).detail,
      );
    window.addEventListener('starbloom:diffresult', listener);

    const renderer = await ReactThreeTestRenderer.create(<HomeTree />);
    await ReactThreeTestRenderer.waitFor(() => {
      expect(renderer.scene.instance.getObjectByName('mock-tree')).toBeDefined();
    });

    await ReactThreeTestRenderer.act(async () => {
      window.dispatchEvent(new CustomEvent('starbloom:diffbasechange', { detail: { base: 'BASE' } }));
    });
    await ReactThreeTestRenderer.waitFor(() => {
      expect(results[results.length - 1]?.baseRef).toBe('BASE');
    });

    expect(results[results.length - 1]).toEqual({ baseRef: 'BASE', added: 1, removed: 0, modified: 0 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/git/scan?ref=BASE',
      expect.objectContaining({ signal: expect.anything() }),
    );

    window.removeEventListener('starbloom:diffresult', listener);
    await renderer.unmount();
  });

  it('waits to mount the Tree until initial loader completes', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({ scan })));
    vi.stubGlobal('fetch', fetchMock);

    const diagnosticsMod = await import('@/context/DiagnosticsContext');
    let initialComplete = false;
    const spy = vi.spyOn(diagnosticsMod, 'useDiagnostics').mockImplementation(() => ({
      auditReport: null,
      outdatedReport: null,
      complexityReport: null,
      scanData: null,
      loading: { scan: false, audit: false, outdated: false, complexity: false },
      isInitialComplete: initialComplete,
      isLoaderDismissed: initialComplete,
      dismissInitialLoader: () => {},
      markLoaderDismissed: () => {},
      fetchAuditReport: async () => null,
      fetchOutdatedReport: async () => null,
      fetchComplexityReport: async () => null,
      refetchAll: async () => {},
    }));

    const renderer = await ReactThreeTestRenderer.create(<HomeTree />);
    await ReactThreeTestRenderer.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(renderer.scene.instance.getObjectByName('mock-tree')).toBeUndefined();

    initialComplete = true;
    await ReactThreeTestRenderer.act(async () => {
      await renderer.update(<HomeTree />);
    });
    await ReactThreeTestRenderer.waitFor(() => {
      expect(renderer.scene.instance.getObjectByName('mock-tree')).toBeDefined();
    });

    spy.mockRestore();
    await renderer.unmount();
  });
});
