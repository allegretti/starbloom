import { useState, useEffect, useCallback } from 'react';

/**
 * useTimeline - Hook for temporal navigation of project scans.
 *
 * Fetches git log commits from /api/git/timeline and provides
 * lazy scan loading via /api/git/scan?ref=sha.
 *
 * @param {object} options - Initialization options
 * @param {string} options.ref - Git ref (default: 'HEAD')
 * @param {object} options.initialFilters - Date/author filters
 * @param {number} options.initialLimit - Page size (default: 50)
 * @param {number} options.initialOffset - Offset (default: 0)
 * @returns {object} State and actions for timeline navigation
 */
export function useTimeline(options?: {
  ref?: string;
  initialFilters?: {
    since?: string;
    until?: string;
    author?: string;
  };
  initialLimit?: number;
  initialOffset?: number;
}) {
  const ref = options?.ref || 'HEAD';
  const since = options?.initialFilters?.since;
  const until = options?.initialFilters?.until;
  const author = options?.initialFilters?.author;
  const limit = options?.initialLimit ?? 50;
  const offset = options?.initialOffset ?? 0;

  // State
  const [commits, setCommits] = useState<any[]>([]);
  const [dateRange, setDateRange] = useState({
    earliest: new Date().toISOString(),
    latest: new Date().toISOString(),
  });
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    since,
    until,
    author,
  });
  const [scanCache, setScanCache] = useState<Map<string, any>>(new Map());
  const [loadingScan, setLoadingScan] = useState<string | null>(null);

  // Fetch commits from /api/git/timeline
  const fetchCommits = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const url = new URL(`/api/git/timeline`, window.location.origin);
      url.searchParams.set('ref', ref);
      if (since) url.searchParams.set('since', since);
      if (until) url.searchParams.set('until', until);
      if (author) url.searchParams.set('author', author);
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('offset', String(offset));

      const response = await fetch(url.toString(), { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();

      // Simple handling - assign to state
      setCommits(data.commits || []);
      setDateRange(
        data.dateRange || {
          earliest: new Date().toISOString(),
          latest: new Date().toISOString(),
        },
      );
      setTotal(data.total ?? 0);
      setHasMore(data.hasMore ?? false);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch timeline');
      setCommits([]);
      setTotal(0);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [ref, since, until, author, limit, offset]);

  // Initial fetch on mount
  useEffect(() => {
    fetchCommits();
  }, [fetchCommits]);

  // Load scan data for a specific commit SHA
  const loadScans = useCallback(
    async (sha: string): Promise<any> => {
      // Check cache first
      if (scanCache.has(sha)) {
        return scanCache.get(sha);
      }

      setLoadingScan(sha);
      setError(null);

      try {
        const response = await fetch(`/api/git/scan?ref=${sha}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const scanData = await response.json();

        // Add to cache
        const now = Date.now();
        setScanCache((prev) => {
          const newMap = new Map(prev);
          newMap.set(sha, { ...scanData, fetchedAt: now });
          return newMap;
        });

        setLoadingScan(null);
        return scanData;
      } catch (err: any) {
        setError(err.message || `Failed to load scan for ${sha}`);
        setLoadingScan(null);
        return null;
      }
    },
    [scanCache],
  );

  // Refetch commits (e.g., after filter change)
  const refetch = useCallback(() => {
    fetchCommits();
  }, [fetchCommits]);

  return {
    // State
    commits,
    dateRange,
    total,
    hasMore,
    selectedCommit,
    loading,
    error,
    filters,
    scanCache,
    loadingScan,

    // Actions
    setSelectedCommit,
    setFilters,
    loadScans,
    refetch,
  };
}

export default useTimeline;
