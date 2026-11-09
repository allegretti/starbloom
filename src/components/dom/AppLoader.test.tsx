import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppLoader } from './AppLoader';
import { DiagnosticsContext, DiagnosticsContextValue } from '@/context/DiagnosticsContext';
import { I18nProvider } from '@/i18n/I18nContext';

function diagnosticsValue(
  loading: DiagnosticsContextValue['loading'],
  isInitialComplete = false,
): DiagnosticsContextValue {
  return {
    auditReport: null,
    outdatedReport: null,
    complexityReport: null,
    scanData: null,
    loading,
    isInitialComplete,
    dismissInitialLoader: vi.fn(),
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
    expect(screen.getByText('Initializing')).toBeTruthy();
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
});
