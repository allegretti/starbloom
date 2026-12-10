import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Instructions, { resetInstructionsShownForTest } from './Instructions';
import { InteractionProvider, useInteractions } from '@/context/InteractionContext';
import { DiagnosticsContext, type DiagnosticsContextValue } from '@/context/DiagnosticsContext';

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

const card = () => screen.getByTestId('instructions-card');

beforeEach(() => {
  resetInstructionsShownForTest();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Instructions', () => {
  it('shows intro copy and one hint per pending interaction initially', () => {
    setup();
    expect(screen.getByText('intro copy')).toBeTruthy();
    expect(screen.getByText('rotate', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('zoom', { selector: 'span' })).toBeTruthy();
    expect(screen.getByText('to move', { selector: 'span' })).toBeTruthy();
    expect(card().getAttribute('data-done')).toBe('false');

    const paragraphs = card().querySelectorAll('p');
    // Intro copy is first paragraph, followed by 3 distinct hint paragraphs
    expect(paragraphs.length).toBe(4);
    expect(paragraphs[1]?.textContent).toBe('To rotate, drag with mouse.');
    expect(paragraphs[2]?.textContent).toBe('Use scroll to zoom.');
    expect(paragraphs[3]?.textContent).toBe('Press Shift key to move.');
  });

  it('removes the intro copy and that specific hint once an interaction happened', () => {
    setup();
    expect(screen.getByText('intro copy')).toBeTruthy();

    fireEvent.click(screen.getByText('zoom', { selector: 'button' }));
    expect(screen.queryByText('zoom', { selector: 'span' })).toBeNull();
    expect(screen.getByText('rotate', { selector: 'span' })).toBeTruthy();
    // Intro copy should now be removed upon interaction
    expect(screen.queryByText('intro copy')).toBeNull();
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
    expect(screen.queryByTestId('instructions-card')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();
  });

  it('auto-dismisses after 10 seconds timeout even without user interactions', () => {
    setup();
    expect(card().getAttribute('data-done')).toBe('false');

    act(() => {
      vi.advanceTimersByTime(9999);
    });
    expect(card().getAttribute('data-done')).toBe('false');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(card().getAttribute('data-done')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(220);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();
  });

  it('dismisses immediately when clicking the close button and dispatches fitcamera', () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    setup();
    const closeBtn = screen.getByTestId('instructions-close-button');
    expect(closeBtn).toBeDefined();

    fireEvent.click(closeBtn);
    expect(card().getAttribute('data-done')).toBe('true');
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(220);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();
    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('dismisses when clicking outside (on backdrop) and dispatches fitcamera without disarming fit', () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    setup();
    const backdrop = screen.getByTestId('instructions-backdrop');
    expect(backdrop).toBeDefined();

    fireEvent.pointerDown(backdrop);
    expect(card().getAttribute('data-done')).toBe('true');
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(220);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();
    expect(screen.queryByTestId('instructions-backdrop')).toBeNull();
    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('dismisses when pressing Escape and dispatches fitcamera', () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    setup();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(card().getAttribute('data-done')).toBe('true');
    expect(fitCameraSpy).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(220);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();
    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('does not dismiss when clicking inside the instructions card', () => {
    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    setup();
    fireEvent.pointerDown(card());
    expect(card().getAttribute('data-done')).toBe('false');
    expect(fitCameraSpy).not.toHaveBeenCalled();
    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });

  it('does not re-open upon remounting in the same session', () => {
    const { unmount } = setup();
    expect(screen.getByTestId('instructions-card')).toBeDefined();

    // Unmount (simulating navigating to another page)
    unmount();

    // Re-mount (simulating navigating back to Project page)
    const second = render(
      <InteractionProvider>
        <Instructions>intro copy</Instructions>
      </InteractionProvider>,
    );

    expect(second.container.firstChild).toBeNull();
    expect(screen.queryByTestId('instructions-card')).toBeNull();
  });

  it('waits until the initial loader is dismissed before showing, recording session, or counting 10s', () => {
    const baseDiagnostics: DiagnosticsContextValue = {
      auditReport: null,
      outdatedReport: null,
      complexityReport: null,
      scanData: null,
      loading: { scan: true, audit: true, outdated: true, complexity: true },
      isInitialComplete: false,
      isLoaderDismissed: false,
      dismissInitialLoader: vi.fn(),
      markLoaderDismissed: vi.fn(),
      fetchAuditReport: vi.fn(async () => null),
      fetchOutdatedReport: vi.fn(async () => null),
      fetchComplexityReport: vi.fn(async () => null),
      refetchAll: vi.fn(async () => {}),
    };

    const fitCameraSpy = vi.fn();
    window.addEventListener('starbloom:fitcamera', fitCameraSpy);

    const { rerender } = render(
      <InteractionProvider>
        <DiagnosticsContext.Provider value={baseDiagnostics}>
          <Instructions>intro copy</Instructions>
        </DiagnosticsContext.Provider>
      </InteractionProvider>,
    );

    // Hidden while loader is visible; Escape does not dismiss; sessionStorage untouched; 6s elapsed does not consume timer
    expect(screen.queryByTestId('instructions-card')).toBeNull();
    expect(sessionStorage.getItem('starbloom:instructions_shown')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(fitCameraSpy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByTestId('instructions-card')).toBeNull();

    // Once loader completes and dismisses, card mounts with full 10s countdown intact
    rerender(
      <InteractionProvider>
        <DiagnosticsContext.Provider value={{ ...baseDiagnostics, isInitialComplete: true, isLoaderDismissed: true }}>
          <Instructions>intro copy</Instructions>
        </DiagnosticsContext.Provider>
      </InteractionProvider>,
    );

    expect(card().getAttribute('data-done')).toBe('false');
    expect(sessionStorage.getItem('starbloom:instructions_shown')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(9999);
    });
    expect(card().getAttribute('data-done')).toBe('false');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(card().getAttribute('data-done')).toBe('true');

    window.removeEventListener('starbloom:fitcamera', fitCameraSpy);
  });
});
