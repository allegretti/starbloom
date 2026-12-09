import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DiagnosticsProvider, useDiagnostics } from './DiagnosticsContext';

describe('DiagnosticsContext', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/api/audit/report')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                ok: true,
                summary: { critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0 },
                packages: {},
                directDependencies: {},
                timestamp: Date.now(),
              }),
          });
        }
        if (url.includes('/api/package/outdated')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                ok: true,
                summary: { major: 0, minor: 0, patch: 0, deprecated: 0, total: 0 },
                packages: {},
                timestamp: Date.now(),
              }),
          });
        }
        if (url.includes('/api/analysis/complexity')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                ok: true,
                threshold: 15,
                summary: { filesCount: 0, functionsCount: 0, overThresholdCount: 0, avgCognitive: 0, p90Cognitive: 0 },
                files: {},
                durationMs: 0,
                timestamp: Date.now(),
              }),
          });
        }
        return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
      }),
    );
  });

  it('provides safe fallback when rendered outside provider', () => {
    const { result } = renderHook(() => useDiagnostics());
    expect(result.current.auditReport).toBeNull();
    expect(result.current.outdatedReport).toBeNull();
    expect(result.current.complexityReport).toBeNull();
    expect(result.current.isInitialComplete).toBe(true);
    expect(result.current.isLoaderDismissed).toBe(true);
  });

  it('fetches reports and updates state within DiagnosticsProvider', async () => {
    const { result } = renderHook(() => useDiagnostics(), {
      wrapper: DiagnosticsProvider,
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.auditReport).not.toBeNull();
    expect(result.current.outdatedReport).not.toBeNull();
    expect(result.current.complexityReport).not.toBeNull();
  });

  it('allows dismissing initial loader manually', async () => {
    let hookResult!: { current: ReturnType<typeof useDiagnostics> };
    await act(async () => {
      const rendered = renderHook(() => useDiagnostics(), {
        wrapper: DiagnosticsProvider,
      });
      hookResult = rendered.result;
    });

    act(() => {
      hookResult.current.dismissInitialLoader();
    });

    expect(hookResult.current.isInitialComplete).toBe(true);
    expect(hookResult.current.isLoaderDismissed).toBe(false);

    act(() => {
      hookResult.current.markLoaderDismissed();
    });

    expect(hookResult.current.isLoaderDismissed).toBe(true);
  });
});
