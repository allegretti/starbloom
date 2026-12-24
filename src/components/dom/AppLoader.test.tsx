import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppLoader } from './AppLoader';
import { DiagnosticsContext, DiagnosticsContextValue } from '@/context/DiagnosticsContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { I18nProvider } from '@/i18n/I18nContext';
import { LOCALE_STORAGE_KEY } from '@/i18n';

vi.mock('next/router', () => ({
  useRouter: () => ({ pathname: '/' }),
}));

function diagnosticsValue(
  loading: DiagnosticsContextValue['loading'],
  isInitialComplete = false,
  markLoaderDismissed = vi.fn(),
): DiagnosticsContextValue {
  return {
    auditReport: null,
    outdatedReport: null,
    complexityReport: null,
    scanData: null,
    loading,
    isInitialComplete,
    isLoaderDismissed: false,
    dismissInitialLoader: vi.fn(),
    markLoaderDismissed,
    fetchAuditReport: vi.fn(async () => null),
    fetchOutdatedReport: vi.fn(async () => null),
    fetchComplexityReport: vi.fn(async () => null),
    refetchAll: vi.fn(async () => {}),
  };
}

function renderAppLoader(value: DiagnosticsContextValue) {
  return render(
    <I18nProvider>
      <DiagnosticsContext.Provider value={value}>
        <AppLoader />
      </DiagnosticsContext.Provider>
    </I18nProvider>,
  );
}

describe('AppLoader', () => {
  it('renders the minimal loader with a circular progress indicator', async () => {
    renderAppLoader(diagnosticsValue({ scan: true, audit: true, outdated: true, complexity: true }));

    expect(screen.getByTestId('app-initial-loader')).toBeTruthy();
    const logo = screen.getByTestId('app-loader-logo');
    expect(logo.getAttribute('src')).toBe('/img/starbloom-logo.svg');
    expect(logo.getAttribute('alt')).toBe('StarBloom');
    expect(screen.queryByText('Initializing')).toBeNull();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('fills the progress circle as startup tasks complete', async () => {
    const { rerender } = renderAppLoader(
      diagnosticsValue({ scan: true, audit: false, outdated: false, complexity: false }),
    );

    const progress = screen.getByRole('progressbar');
    expect(progress.getAttribute('aria-valuenow')).toBe('75');

    rerender(
      <I18nProvider>
        <DiagnosticsContext.Provider
          value={diagnosticsValue({ scan: false, audit: false, outdated: false, complexity: false }, true)}>
          <AppLoader />
        </DiagnosticsContext.Provider>
      </I18nProvider>,
    );

    await waitFor(() => expect(progress.getAttribute('aria-valuenow')).toBe('100'));
  });

  it('calls markLoaderDismissed only after the fade-out animation finishes (350ms + 700ms)', () => {
    vi.useFakeTimers();
    const markLoaderDismissed = vi.fn();

    renderAppLoader(
      diagnosticsValue({ scan: false, audit: false, outdated: false, complexity: false }, true, markLoaderDismissed),
    );

    expect(markLoaderDismissed).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(markLoaderDismissed).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(699);
    });
    expect(markLoaderDismissed).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(markLoaderDismissed).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('app-initial-loader')).toBeNull();

    vi.useRealTimers();
  });

  it('shows exactly one localized status phrase per loading phase below the progress indicator', async () => {
    const { rerender } = renderAppLoader(
      diagnosticsValue({ scan: true, audit: true, outdated: true, complexity: true }),
    );

    expect(screen.getByTestId('app-loader-phase').textContent).toBe('Scanning your project…');
    expect(screen.queryByText('Analyzing dependencies…')).toBeNull();

    rerender(
      <I18nProvider>
        <DiagnosticsContext.Provider
          value={diagnosticsValue({ scan: false, audit: true, outdated: true, complexity: true })}>
          <AppLoader />
        </DiagnosticsContext.Provider>
      </I18nProvider>,
    );
    expect(screen.getByTestId('app-loader-phase').textContent).toBe('Analyzing dependencies…');
    expect(screen.queryByText('Scanning your project…')).toBeNull();

    rerender(
      <I18nProvider>
        <DiagnosticsContext.Provider
          value={diagnosticsValue({ scan: false, audit: false, outdated: true, complexity: true })}>
          <AppLoader />
        </DiagnosticsContext.Provider>
      </I18nProvider>,
    );
    expect(screen.getByTestId('app-loader-phase').textContent).toBe('Building the 3D view…');

    rerender(
      <I18nProvider>
        <DiagnosticsContext.Provider
          value={diagnosticsValue({ scan: false, audit: false, outdated: false, complexity: true })}>
          <AppLoader />
        </DiagnosticsContext.Provider>
      </I18nProvider>,
    );
    expect(screen.getByTestId('app-loader-phase').textContent).toBe('Almost ready…');

    rerender(
      <I18nProvider>
        <DiagnosticsContext.Provider
          value={diagnosticsValue({ scan: false, audit: false, outdated: false, complexity: false }, true)}>
          <AppLoader />
        </DiagnosticsContext.Provider>
      </I18nProvider>,
    );
    expect(screen.getByTestId('app-loader-phase').textContent).toBe('Almost ready…');
  });

  it('displays the persisted locale phrase from localStorage on initial loader', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'pt');
    try {
      renderAppLoader(diagnosticsValue({ scan: true, audit: true, outdated: true, complexity: true }));
      expect(screen.getByTestId('app-loader-phase').textContent).toBe('Escaneando seu projeto…');
    } finally {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    }
  });

  it('shows the 2D building message when viewMode is 2d', () => {
    window.localStorage.setItem('starbloom:settings:v1', JSON.stringify({ viewMode: '2d' }));
    try {
      render(
        <I18nProvider>
          <SettingsProvider>
            <DiagnosticsContext.Provider
              value={diagnosticsValue({ scan: false, audit: false, outdated: true, complexity: true })}>
              <AppLoader />
            </DiagnosticsContext.Provider>
          </SettingsProvider>
        </I18nProvider>,
      );
      expect(screen.getByTestId('app-loader-phase').textContent).toBe('Building the 2D view…');
    } finally {
      window.localStorage.removeItem('starbloom:settings:v1');
    }
  });
});
