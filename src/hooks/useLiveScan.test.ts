import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TechConfig } from '@/config/techIcons';
import { getWebSocketUrl, useLiveScan } from './useLiveScan';

class MockWebSocket {
  static OPEN = 1;
  static CONNECTING = 0;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.OPEN;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  close = vi.fn();

  constructor(readonly url: string) {
    MockWebSocket.instances.push(this);
  }
}

describe('useLiveScan hook', () => {
  afterEach(() => {
    MockWebSocket.instances = [];
    vi.unstubAllGlobals();
  });

  it('getWebSocketUrl derives ws URL from window location', () => {
    const url = getWebSocketUrl(3042);
    // In vitest jsdom environment, window.location.host is localhost:3000
    expect(url).toBe(`ws://${window.location.host}/`);
  });

  it('emits the scan map from the WebSocket envelope, not the envelope itself', () => {
    vi.stubGlobal('WebSocket', MockWebSocket);
    const scan: Record<string, TechConfig> = {
      root: { label: 'example', kind: 'folder', color: '#fff', icon: null },
    };
    const onLiveScan = vi.fn();
    window.addEventListener('starbloom:livescandata', onLiveScan);
    const { result, unmount } = renderHook(() => useLiveScan());

    act(() => {
      MockWebSocket.instances[0]?.onmessage?.(
        new MessageEvent('message', { data: JSON.stringify({ type: 'scan-updated', data: scan }) }),
      );
    });

    expect(result.current.lastScan).toEqual(scan);
    expect(onLiveScan).toHaveBeenCalledTimes(1);
    expect((onLiveScan.mock.calls[0]?.[0] as CustomEvent).detail).toEqual(scan);

    unmount();
    window.removeEventListener('starbloom:livescandata', onLiveScan);
  });
});
