import { renderHook, act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InteractionProvider, useInteractions } from './InteractionContext';

describe('InteractionContext', () => {
  it('provides default state with all interactions false', () => {
    const { result } = renderHook(() => useInteractions(), {
      wrapper: InteractionProvider,
    });

    expect(result.current.rotated).toBe(false);
    expect(result.current.zoomed).toBe(false);
    expect(result.current.moved).toBe(false);
  });

  it('marks individual interactions correctly', () => {
    const { result } = renderHook(() => useInteractions(), {
      wrapper: InteractionProvider,
    });

    act(() => {
      result.current.markInteraction('rotate');
    });
    expect(result.current.rotated).toBe(true);
    expect(result.current.zoomed).toBe(false);
    expect(result.current.moved).toBe(false);

    act(() => {
      result.current.markInteraction('zoom');
    });
    expect(result.current.rotated).toBe(true);
    expect(result.current.zoomed).toBe(true);
    expect(result.current.moved).toBe(false);

    act(() => {
      result.current.markInteraction('move');
    });
    expect(result.current.rotated).toBe(true);
    expect(result.current.zoomed).toBe(true);
    expect(result.current.moved).toBe(true);
  });

  it('resets all interactions to false via resetInteractions', () => {
    const { result } = renderHook(() => useInteractions(), {
      wrapper: InteractionProvider,
    });

    act(() => {
      result.current.markInteraction('rotate');
      result.current.markInteraction('zoom');
      result.current.markInteraction('move');
    });
    expect(result.current.rotated).toBe(true);
    expect(result.current.zoomed).toBe(true);
    expect(result.current.moved).toBe(true);

    act(() => {
      result.current.resetInteractions();
    });

    expect(result.current.rotated).toBe(false);
    expect(result.current.zoomed).toBe(false);
    expect(result.current.moved).toBe(false);
  });
});
