import { describe, expect, it, beforeEach } from 'vitest';
import {
  recordNavigation,
  getPreviousPath,
  resetNavigationHistory,
} from './navigationHistory';

describe('navigationHistory', () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetNavigationHistory();
  });

  it('defaults to "/" when history is empty', () => {
    expect(getPreviousPath('/settings')).toBe('/');
  });

  it('returns the route visited prior to the current panel', () => {
    recordNavigation('/');
    recordNavigation('/timeline');
    recordNavigation('/settings');

    expect(getPreviousPath('/settings')).toBe('/timeline');
  });

  it('supports sequential overlay closes (e.g. Settings -> Diagnostics -> Timeline)', () => {
    recordNavigation('/');
    recordNavigation('/timeline');
    recordNavigation('/diagnostics');
    recordNavigation('/settings');

    // Closing Settings returns to Diagnostics
    expect(getPreviousPath('/settings')).toBe('/diagnostics');

    // Next, closing Diagnostics returns to Timeline
    expect(getPreviousPath('/diagnostics')).toBe('/timeline');

    // Next, closing Timeline or returning from Timeline returns to Project root
    expect(getPreviousPath('/timeline')).toBe('/');
  });

  it('ignores consecutive duplicate route recordings', () => {
    recordNavigation('/timeline');
    recordNavigation('/timeline');
    recordNavigation('/settings');

    expect(getPreviousPath('/settings')).toBe('/timeline');
  });

  it('strips query parameters when matching routes', () => {
    recordNavigation('/timeline?ref=HEAD');
    recordNavigation('/settings?tab=camera');

    expect(getPreviousPath('/settings')).toBe('/timeline');
  });
});

