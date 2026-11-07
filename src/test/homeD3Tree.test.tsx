import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import HomeD3Tree from '@/components/d3/HomeD3Tree';
import { SettingsProvider } from '@/context/SettingsContext';
import { I18nProvider } from '@/i18n/I18nContext';
import type { TechConfig } from '@/config/techIcons';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

vi.mock('@/hooks/useLiveScan', () => ({
  useLiveScan: () => ({ lastScan: null }),
}));

const scan: Record<string, TechConfig> = {
  root: { label: 'my-project', kind: 'folder', color: '#38bdf8', icon: 'folder' },
  react: { label: 'react', kind: 'dep', color: '#61dafb', icon: 'react' },
};

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('HomeD3Tree', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches working tree scan and renders D3Tree with nodes', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(jsonResponse({ scan })));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider>
        <SettingsProvider>
          <HomeD3Tree />
        </SettingsProvider>
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(document.querySelector('[data-node-id="root"]')).toBeDefined();
      expect(document.querySelector('[data-node-id="react"]')).toBeDefined();
    });

    const rootNode = document.querySelector('[aria-label="Node: my-project"]');
    expect(rootNode).toBeDefined();
    if (rootNode) {
      fireEvent.pointerEnter(rootNode);
    }
    expect(screen.getByText('my-project')).toBeDefined();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/git/scan?ref=WORKTREE',
      expect.objectContaining({ signal: expect.anything() }),
    );
  });
});
