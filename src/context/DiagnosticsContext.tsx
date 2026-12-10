import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef, ReactNode } from 'react';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { applyComplexityStrictness } from '@/lib/complexityThreshold';
import { useSettings } from '@/context/SettingsContext';
import type { TechConfig } from '@/config/techIcons';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';

export interface DiagnosticsLoadingState {
  scan: boolean;
  audit: boolean;
  outdated: boolean;
  complexity: boolean;
}

export interface DiagnosticsContextValue {
  auditReport: AuditReport | null;
  outdatedReport: OutdatedReport | null;
  complexityReport: ComplexityReport | null;
  scanData: Record<string, TechConfig> | null;
  loading: DiagnosticsLoadingState;
  isInitialComplete: boolean;
  isLoaderDismissed: boolean;
  dismissInitialLoader: () => void;
  markLoaderDismissed: () => void;
  fetchAuditReport: (fresh?: boolean, signal?: AbortSignal) => Promise<AuditReport | null>;
  fetchOutdatedReport: (fresh?: boolean, signal?: AbortSignal) => Promise<OutdatedReport | null>;
  fetchComplexityReport: (fresh?: boolean, signal?: AbortSignal) => Promise<ComplexityReport | null>;
  refetchAll: (fresh?: boolean) => Promise<void>;
}

const fallbackContext: DiagnosticsContextValue = {
  auditReport: null,
  outdatedReport: null,
  complexityReport: null,
  scanData: null,
  loading: { scan: false, audit: false, outdated: false, complexity: false },
  isInitialComplete: true,
  isLoaderDismissed: true,
  dismissInitialLoader: () => {},
  markLoaderDismissed: () => {},
  fetchAuditReport: async () => null,
  fetchOutdatedReport: async () => null,
  fetchComplexityReport: async () => null,
  refetchAll: async () => {},
};

export const DiagnosticsContext = createContext<DiagnosticsContextValue>(fallbackContext);

export function useDiagnostics(): DiagnosticsContextValue {
  return useContext(DiagnosticsContext);
}

interface DiagnosticsProviderProps {
  children: ReactNode;
}

const INITIAL_TIMEOUT_MS = 8500;

export function DiagnosticsProvider({ children }: DiagnosticsProviderProps) {
  const { settings } = useSettings();
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [outdatedReport, setOutdatedReport] = useState<OutdatedReport | null>(null);
  const [rawComplexityReport, setRawComplexityReport] = useState<ComplexityReport | null>(null);
  const [scanData, setScanData] = useState<Record<string, TechConfig> | null>(null);

  const strictnessRef = useRef(settings.complexityStrictness);
  strictnessRef.current = settings.complexityStrictness;

  const complexityReport = useMemo(
    () => applyComplexityStrictness(rawComplexityReport, settings.complexityStrictness),
    [rawComplexityReport, settings.complexityStrictness],
  );

  useEffect(() => {
    if (complexityReport) {
      emit('starbloom:complexityreport', complexityReport);
    }
  }, [complexityReport]);

  const [loading, setLoading] = useState<DiagnosticsLoadingState>({
    scan: true,
    audit: true,
    outdated: true,
    complexity: true,
  });

  const [isInitialComplete, setIsInitialComplete] = useState(false);
  const [isLoaderDismissed, setIsLoaderDismissed] = useState(false);
  const isInitialCompleteRef = useRef(false);
  isInitialCompleteRef.current = isInitialComplete;

  const dismissInitialLoader = useCallback(() => {
    setIsInitialComplete(true);
  }, []);

  const markLoaderDismissed = useCallback(() => {
    setIsLoaderDismissed(true);
  }, []);

  useStarBloomEvent<unknown>('starbloom:scandata', (raw) => {
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') {
      setScanData(data);
      setLoading((prev) => (prev.scan ? { ...prev, scan: false } : prev));
    }
  });

  const fetchAuditReport = useCallback(async (fresh = false, signal?: AbortSignal): Promise<AuditReport | null> => {
    try {
      setLoading((prev) => ({ ...prev, audit: true }));
      const res = await fetch(`/api/audit/report${fresh ? '?fresh=true' : ''}`, { signal });
      if (!res.ok || signal?.aborted) {
        setLoading((prev) => ({ ...prev, audit: false }));
        return null;
      }
      const data: AuditReport = await res.json();
      if (signal?.aborted) return null;
      setAuditReport(data);
      emit('starbloom:auditreport', data);
      setLoading((prev) => ({ ...prev, audit: false }));
      return data;
    } catch {
      setLoading((prev) => ({ ...prev, audit: false }));
      return null;
    }
  }, []);

  const fetchOutdatedReport = useCallback(
    async (fresh = false, signal?: AbortSignal): Promise<OutdatedReport | null> => {
      try {
        setLoading((prev) => ({ ...prev, outdated: true }));
        const res = await fetch(`/api/package/outdated${fresh ? '?fresh=true' : ''}`, { signal });
        if (!res.ok || signal?.aborted) {
          setLoading((prev) => ({ ...prev, outdated: false }));
          return null;
        }
        const data: OutdatedReport = await res.json();
        if (signal?.aborted) return null;
        setOutdatedReport(data);
        emit('starbloom:outdatedreport', data);
        setLoading((prev) => ({ ...prev, outdated: false }));
        return data;
      } catch {
        setLoading((prev) => ({ ...prev, outdated: false }));
        return null;
      }
    },
    [],
  );

  const fetchComplexityReport = useCallback(
    async (fresh = false, signal?: AbortSignal): Promise<ComplexityReport | null> => {
      try {
        setLoading((prev) => ({ ...prev, complexity: true }));
        const res = await fetch(`/api/analysis/complexity${fresh ? '?fresh=true' : ''}`, { signal });
        if (!res.ok || signal?.aborted) {
          setLoading((prev) => ({ ...prev, complexity: false }));
          return null;
        }
        const data: ComplexityReport = await res.json();
        if (signal?.aborted) return null;
        setRawComplexityReport(data);
        setLoading((prev) => ({ ...prev, complexity: false }));
        return applyComplexityStrictness(data, strictnessRef.current);
      } catch {
        setLoading((prev) => ({ ...prev, complexity: false }));
        return null;
      }
    },
    [],
  );

  const refetchAll = useCallback(
    async (fresh = false) => {
      await Promise.allSettled([fetchAuditReport(fresh), fetchOutdatedReport(fresh), fetchComplexityReport(fresh)]);
    },
    [fetchAuditReport, fetchOutdatedReport, fetchComplexityReport],
  );

  // Initial load
  useEffect(() => {
    const controller = new AbortController();

    // Safety timeout: ensure loader never blocks user indefinitely if a CLI command hangs
    const timeoutId = setTimeout(() => {
      if (!isInitialCompleteRef.current) {
        setIsInitialComplete(true);
      }
    }, INITIAL_TIMEOUT_MS);

    Promise.allSettled([
      fetchAuditReport(false, controller.signal),
      fetchOutdatedReport(false, controller.signal),
      fetchComplexityReport(false, controller.signal),
    ]);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [fetchAuditReport, fetchOutdatedReport, fetchComplexityReport]);

  // Check if all 4 items have settled
  useEffect(() => {
    if (!isInitialComplete) {
      if (!loading.scan && !loading.audit && !loading.outdated && !loading.complexity) {
        setIsInitialComplete(true);
      }
    }
  }, [loading, isInitialComplete]);

  const value: DiagnosticsContextValue = {
    auditReport,
    outdatedReport,
    complexityReport,
    scanData,
    loading,
    isInitialComplete,
    isLoaderDismissed,
    dismissInitialLoader,
    markLoaderDismissed,
    fetchAuditReport,
    fetchOutdatedReport,
    fetchComplexityReport,
    refetchAll,
  };

  return <DiagnosticsContext.Provider value={value}>{children}</DiagnosticsContext.Provider>;
}
