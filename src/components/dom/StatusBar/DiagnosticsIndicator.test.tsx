import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DiagnosticsIndicator } from './DiagnosticsIndicator';

describe('DiagnosticsIndicator', () => {
  it('renders with zero errors and zero warnings with muted styling', () => {
    render(<DiagnosticsIndicator errorsCount={0} warningsCount={0} />);

    const indicator = screen.getByTestId('status-diagnostics-indicator');
    expect(indicator).toBeDefined();

    const errorsBtn = screen.getByTestId('status-errors-button');
    const warningsBtn = screen.getByTestId('status-warnings-button');

    expect(errorsBtn.textContent).toBe('0');
    expect(warningsBtn.textContent).toBe('0');
    expect(errorsBtn.className).toContain('text-slate-400');
    expect(warningsBtn.className).toContain('text-slate-400');
  });

  it('renders non-zero errors and warnings with colored styling', () => {
    render(<DiagnosticsIndicator errorsCount={3} warningsCount={5} />);

    const errorsBtn = screen.getByTestId('status-errors-button');
    const warningsBtn = screen.getByTestId('status-warnings-button');

    expect(errorsBtn.textContent).toBe('3');
    expect(warningsBtn.textContent).toBe('5');
    expect(errorsBtn.className).toContain('text-rose-400');
    expect(warningsBtn.className).toContain('text-amber-400');
  });

  it('calls onNavigate with appropriate tab when clicked', () => {
    const onNavigate = vi.fn();
    render(
      <DiagnosticsIndicator
        errorsCount={2}
        warningsCount={1}
        errorTab='quality'
        warningTab='outdated'
        onNavigate={onNavigate}
      />,
    );

    fireEvent.click(screen.getByTestId('status-errors-button'));
    expect(onNavigate).toHaveBeenCalledWith('quality');

    onNavigate.mockClear();
    fireEvent.click(screen.getByTestId('status-warnings-button'));
    expect(onNavigate).toHaveBeenCalledWith('outdated');
  });
});

