import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Instructions from './Instructions';
import { InteractionProvider, useInteractions } from '@/context/InteractionContext';

function Controls() {
  const { markInteraction } = useInteractions();
  return (
    <>
      <button onClick={() => markInteraction('rotate')}>rotate</button>
      <button onClick={() => markInteraction('zoom')}>zoom</button>
      <button onClick={() => markInteraction('move')}>move</button>
    </>
  );
}

const setup = () =>
  render(
    <InteractionProvider>
      <Instructions>intro copy</Instructions>
      <Controls />
    </InteractionProvider>,
  );

const card = () => screen.getByText('intro copy').parentElement as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Instructions', () => {
  it('shows one hint per pending interaction', () => {
    setup();
    expect(screen.getByText('rotate', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('zoom', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('to move', { selector: 'span' })).toBeTruthy();
    expect(card().getAttribute('data-done')).toBe('false');
  });

  it('removes a hint once that interaction happened', () => {
    setup();
    fireEvent.click(screen.getByText('zoom', { selector: 'button' }));
    expect(screen.queryByText('zoom', { selector: 'span' })).toBeNull();
    expect(screen.getByText('rotate', { selector: 'span' })).toBeTruthy();
  });

  it('marks done, then unmounts after the 220ms fade', () => {
    setup();
    for (const name of ['rotate', 'zoom', 'move']) {
      fireEvent.click(screen.getByText(name, { selector: 'button' }));
    }
    expect(card().getAttribute('data-done')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(219);
    });
    expect(screen.queryByText('intro copy')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('intro copy')).toBeNull();
  });
});
