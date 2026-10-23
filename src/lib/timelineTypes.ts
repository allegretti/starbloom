// Types for Timeline feature - Node Grove

import { TechConfig } from '@/config/techIcons';

// Timeline Commit - info from git log
export interface TimelineCommit {
  sha: string; // Full SHA
  shortSha: string; // First 7 chars
  message: string; // Commit message
  authorName: string; // Author name
  authorEmail: string; // Author email
  date: Date; // Commit date
  parents: string[]; // Parent SHAs (one or two)
  isHead: boolean; // Is this the HEAD of the repo?
}

// Timeline Filters applied to the timeline
export interface TimelineFilters {
  since?: Date; // Filter commits since this date
  until?: Date; // Filter commits until this date
  author?: string; // Filter by author name/email
  search?: string; // Search in commit messages
  branch?: string; // Filter by branch name
}

// Scan data at a specific commit - same format as /api/git/scan
export interface ScanData {
  [nodeId: string]: TechConfig;
}

// Scan Cache - LRU cache for scans by SHA
export interface ScanCacheEntry {
  sha: string;
  data: ScanData;
  fetchedAt: number; // Timestamp when fetched
  expiresAt?: number; // Optional TTL (ms)
}

// Video Export Configuration
export interface VideoExportConfig {
  method: 'puppeteer' | 'renderTarget';
  resolution: '4K' | '1440p' | '1080p' | '720p';
  fps: 30 | 60;
  duration: number; // seconds
  format: 'mp4' | 'webm';
  startSha: string; // Starting commit SHA
  endSha: string; // Ending commit SHA (or null for single)
}

// Timeline Page State
export interface TimelineState {
  commits: TimelineCommit[];
  selectedCommit: string | null;
  isPlaying: boolean;
  playbackSpeed: number; // 0.5x, 1x, 2x, 5x
  dateRange: [Date, Date];
  authorFilter: string[];
  scanCache: ScanCacheEntry[];
  loadingScan: string | null; // SHA currently being scanned
  error: string | null;
}

// Git Log Result from API
export interface GitLogResult {
  commits: TimelineCommit[];
  dateRange: [Date, Date];
  total: number;
  hasMore: boolean;
}

// Author Information for visualization
export interface AuthorInfo {
  name: string;
  email: string;
  sha: string; // Commit SHA they contributed to
  color: string; // Hex color for visualization
  avatarUrl?: string; // GitHub avatar URL
  commitCount: number; // Number of commits by this author
}

// Diff between two commits
export interface CommitDiff {
  added: Set<string>; // Files added
  removed: Set<string>; // Files removed
  modified: Set<string>; // Files modified (content changed)
  renamed: Map<string, string>; // Renamed files (oldName -> newName)
}
