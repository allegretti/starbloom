import { describe, expect, it } from 'vitest';
import { PLANE_MARGIN, selectCloserPlate } from './usePlateVisibility';

describe('selectCloserPlate', () => {
  it('stays on front inside the margin', () => {
    expect(selectCloserPlate('front', -PLANE_MARGIN)).toBe('front');
    expect(selectCloserPlate('front', 0)).toBe('front');
  });

  it('switches to back past the margin', () => {
    expect(selectCloserPlate('front', -PLANE_MARGIN - 0.01)).toBe('back');
  });

  it('stays on back inside the margin', () => {
    expect(selectCloserPlate('back', PLANE_MARGIN)).toBe('back');
    expect(selectCloserPlate('back', 0)).toBe('back');
  });

  it('switches to front past the margin', () => {
    expect(selectCloserPlate('back', PLANE_MARGIN + 0.01)).toBe('front');
  });

  it('honours a custom margin', () => {
    expect(selectCloserPlate('front', -1, 2)).toBe('front');
  });
});
