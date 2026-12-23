import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';

describe('KeyboardShortcutsModal', () => {
  it('opens on "?" outside inputs and closes on Escape', () => {
    render(
      <div>
        <input data-testid='text-input' />
        <KeyboardShortcutsModal />
      </div>,
    );

    expect(screen.queryByTestId('shortcuts-modal')).toBeNull();

    // Ignored when typing inside an input
    fireEvent.keyDown(screen.getByTestId('text-input'), { key: '?' });
    expect(screen.queryByTestId('shortcuts-modal')).toBeNull();

    // Opens on global "?"
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.getByTestId('shortcuts-modal')).toBeDefined();

    // Closes on Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('shortcuts-modal')).toBeNull();
  });

  it('opens when starbloom:openshortcuts event is dispatched', () => {
    render(<KeyboardShortcutsModal />);
    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:openshortcuts'));
    });
    expect(screen.getByTestId('shortcuts-modal')).toBeDefined();
    fireEvent.click(screen.getByTestId('shortcuts-modal-backdrop'));
    expect(screen.queryByTestId('shortcuts-modal')).toBeNull();
  });
});
