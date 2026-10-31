import { describe, expect, it } from 'vitest';
import { getWebSocketUrl } from './useLiveScan';

describe('useLiveScan hook', () => {
  it('getWebSocketUrl derives ws URL from window location', () => {
    const url = getWebSocketUrl(3042);
    // In vitest jsdom environment, window.location.host is localhost:3000
    expect(url).toBe(`ws://${window.location.host}/`);
  });
});
