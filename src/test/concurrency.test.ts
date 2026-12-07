// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createConcurrencyLimiter } from '../../server/concurrency.mjs';

describe('createConcurrencyLimiter', () => {
  it('runs at most `limit` jobs per lane and resolves all of them', async () => {
    const withLimit = createConcurrencyLimiter(2);
    let active = 0;
    let peak = 0;

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        withLimit('lane', async () => {
          active += 1;
          peak = Math.max(peak, active);
          await new Promise((resolve) => setTimeout(resolve, 5));
          active -= 1;
          return index;
        }),
      ),
    );

    expect(peak).toBe(2);
    expect(results).toEqual([0, 1, 2, 3, 4]);
  });

  it('keeps lanes independent', async () => {
    const withLimit = createConcurrencyLimiter(1);
    let releaseFirst: (() => void) | undefined;

    const first = withLimit(
      'a',
      () =>
        new Promise<void>((resolve) => {
          releaseFirst = resolve;
        }),
    );
    const second = withLimit('a', () => Promise.resolve('second'));
    const otherLane = withLimit('b', () => Promise.resolve('other'));

    await expect(otherLane).resolves.toBe('other');
    await new Promise((resolve) => setTimeout(resolve, 0));

    releaseFirst?.();
    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBe('second');
  });

  it('propagates a rejection without blocking the lane', async () => {
    const withLimit = createConcurrencyLimiter(1);

    await expect(withLimit('lane', () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(withLimit('lane', () => Promise.resolve('next'))).resolves.toBe('next');
  });
});
