import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { StudioPanel } from './StudioPanel';

describe('StudioPanel', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.style.removeProperty('--starbloom-settings-width');
  });

  it('renders children and paints the resize handle with the requested colour', () => {
    const { rerender } = render(
      <StudioPanel storageKey='studio-test' color='purple'>
        <p>panel content</p>
      </StudioPanel>,
    );

    expect(screen.getByText('panel content')).toBeTruthy();

    const resizer = screen.getByLabelText('Resize settings drawer width');
    expect(resizer.className).toContain('hover:bg-purple-500/20');
    expect(resizer.getAttribute('data-settings-resizer')).toBe('true');

    rerender(
      <StudioPanel storageKey='studio-test' color='green'>
        <p>panel content</p>
      </StudioPanel>,
    );

    expect(screen.getByLabelText('Resize settings drawer width').className).toContain('hover:bg-emerald-500/20');
  });

  it('uses the configured default width ratio (project panel defaults to 33%)', () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1500 });
    try {
      render(<StudioPanel storageKey='studio-test-33' color='blue' defaultWidthRatio={0.33} dataTestId='studio-33' />);
      // 1500 * 0.33 = 495px
      expect(screen.getByTestId('studio-33').style.width).toBe('495px');
    } finally {
      Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalWidth });
    }
  });

  it('forwards dataTestId and the data-settings-panel marker', () => {
    render(<StudioPanel storageKey='studio-test-marker' color='orange' dataTestId='studio-marker' dataSettingsPanel />);

    const panel = screen.getByTestId('studio-marker');
    expect(panel.getAttribute('data-settings-panel')).toBe('true');
  });

  it('emits starbloom:panelresizing when a drag starts and ends', () => {
    const resizingSpy = vi.fn();
    window.addEventListener('starbloom:panelresizing', resizingSpy);

    render(<StudioPanel storageKey='studio-test-drag' color='pink' />);
    const resizer = screen.getByLabelText('Resize settings drawer width');

    act(() => {
      resizer.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
    });
    expect(resizingSpy).toHaveBeenCalledWith(expect.objectContaining({ detail: { resizing: true } }));

    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'));
    });
    expect(resizingSpy).toHaveBeenCalledWith(expect.objectContaining({ detail: { resizing: false } }));

    window.removeEventListener('starbloom:panelresizing', resizingSpy);
  });
});
