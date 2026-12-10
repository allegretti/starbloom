// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { emit, useStarBloomEvent } from './starbloomEvents';

describe('emit', () => {
  it('dispatches a custom event with detail', () => {
    const listener = vi.fn();
    window.addEventListener('starbloom:test', listener);
    emit('starbloom:test', { value: 1 });
    window.removeEventListener('starbloom:test', listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ value: 1 });
  });

  it('dispatches without detail when none is given', () => {
    const listener = vi.fn();
    window.addEventListener('starbloom:test', listener);
    emit('starbloom:test');
    window.removeEventListener('starbloom:test', listener);

    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toBeNull();
  });
});

describe('useStarBloomEvent', () => {
  it('calls the handler with the event detail and unsubscribes on unmount', () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useStarBloomEvent('starbloom:test', handler));

    act(() => emit('starbloom:test', { value: 2 }));
    expect(handler).toHaveBeenCalledWith({ value: 2 });

    unmount();
    act(() => emit('starbloom:test', { value: 3 }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('always calls the latest handler', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ handler }) => useStarBloomEvent('starbloom:test', handler), {
      initialProps: { handler: first },
    });

    rerender({ handler: second });
    act(() => emit('starbloom:test', { value: 4 }));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ value: 4 });
  });
});
