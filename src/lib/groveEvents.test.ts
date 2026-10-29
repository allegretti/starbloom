// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { emit, useGroveEvent } from './groveEvents';

describe('emit', () => {
  it('dispatches a custom event with detail', () => {
    const listener = vi.fn();
    window.addEventListener('grove:test', listener);
    emit('grove:test', { value: 1 });
    window.removeEventListener('grove:test', listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ value: 1 });
  });

  it('dispatches without detail when none is given', () => {
    const listener = vi.fn();
    window.addEventListener('grove:test', listener);
    emit('grove:test');
    window.removeEventListener('grove:test', listener);

    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toBeNull();
  });
});

describe('useGroveEvent', () => {
  it('calls the handler with the event detail and unsubscribes on unmount', () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useGroveEvent('grove:test', handler));

    act(() => emit('grove:test', { value: 2 }));
    expect(handler).toHaveBeenCalledWith({ value: 2 });

    unmount();
    act(() => emit('grove:test', { value: 3 }));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('always calls the latest handler', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ handler }) => useGroveEvent('grove:test', handler), {
      initialProps: { handler: first },
    });

    rerender({ handler: second });
    act(() => emit('grove:test', { value: 4 }));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ value: 4 });
  });
});
