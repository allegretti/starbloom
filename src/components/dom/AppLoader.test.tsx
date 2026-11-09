import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppLoader } from './AppLoader';
import { DiagnosticsProvider } from '@/context/DiagnosticsContext';
import { I18nProvider } from '@/i18n/I18nContext';

describe('AppLoader', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ ok: true, summary: {}, packages: {}, files: {} }),
        }),
      ),
    );
  });

  it('renders initial loader with step checklist and skip button', async () => {
    render(
      <I18nProvider>
        <DiagnosticsProvider>
          <AppLoader />
        </DiagnosticsProvider>
      </I18nProvider>,
    );

    expect(screen.getByTestId('app-initial-loader')).toBeTruthy();
    expect(screen.getByText('Node Grove')).toBeTruthy();
    expect(screen.getByText(/Skip to Grove/i)).toBeTruthy();
  });

  it('allows clicking the skip button to dismiss the loader', async () => {
    render(
      <I18nProvider>
        <DiagnosticsProvider>
          <AppLoader />
        </DiagnosticsProvider>
      </I18nProvider>,
    );

    const skipButton = screen.getByText(/Skip to Grove/i);
    act(() => {
      fireEvent.click(skipButton);
    });

    // Triggers fadeout animation class
    expect(screen.getByTestId('app-initial-loader').className).toContain('opacity-0');
  });
});
