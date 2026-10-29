// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { formatDate } from './formatDate';

describe('formatDate', () => {
  it('returns an empty string for a missing value', () => {
    expect(formatDate(undefined, 'en')).toBe('');
    expect(formatDate('', 'en')).toBe('');
  });

  it('formats an ISO date with a short month', () => {
    const formatted = formatDate('2024-03-05T12:00:00.000Z', 'en');
    expect(formatted).toContain('2024');
    expect(formatted).toContain('Mar');
  });

  it('uses the requested locale', () => {
    const en = formatDate('2024-03-05T12:00:00.000Z', 'en');
    const pt = formatDate('2024-03-05T12:00:00.000Z', 'pt');
    expect(pt).not.toBe(en);
  });
});
