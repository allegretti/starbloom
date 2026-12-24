import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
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

function createMock2dContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    drawImage: vi.fn(),
    roundRect: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe('HomeD3Tree', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(createMock2dContext());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('fetches working tree scan and renders D3Tree on Canvas 2D with nodes', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(jsonResponse({ scan })));
    vi.stubGlobal('fetch', fetchMock);

    const metrics: number[] = [];
    const onMetrics = (e: Event) => {
      const detail = (e as CustomEvent<{ nodesCount?: number }>).detail;
      if (typeof detail?.nodesCount === 'number') metrics.push(detail.nodesCount);
    };
    window.addEventListener('starbloom:graphmetrics', onMetrics);

    try {
      render(
        <I18nProvider>
          <SettingsProvider>
            <HomeD3Tree />
          </SettingsProvider>
        </I18nProvider>,
      );

      await waitFor(() => {
        expect(document.querySelector('canvas[data-testid="d3-canvas"]')).toBeTruthy();
        expect(metrics[metrics.length - 1]).toBe(2);
      });

      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:selectnode', { detail: { nodeId: 'root' } }));
      });
      expect(screen.getByText('my-project')).toBeDefined();

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/git/scan?ref=WORKTREE',
        expect.objectContaining({ signal: expect.anything() }),
      );
    } finally {
      window.removeEventListener('starbloom:graphmetrics', onMetrics);
    }
  });
});
