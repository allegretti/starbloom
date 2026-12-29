import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import type { TechConfig } from '@/config/techIcons';
import { useTimeline } from '@/hooks/useTimeline';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';
import { DEFAULT_SETTINGS, type StarBloomSettings, useSettings } from '@/context/SettingsContext';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTranslation } from '@/i18n/I18nContext';
import {
  createPresetRange,
  EMPTY_TIMELINE_RANGE,
  sliceCommitsByRange,
  type TimelineRangePreset,
  type TimelineRangeState,
} from '@/lib/timelineRange';
import { buildTimelineSchedule, computeDefaultTimelineDuration, formatTimecode } from '@/lib/timelineSchedule';
import {
  AVATAR_UPCOMING_LOOKAHEAD,
  filterCommits,
  listAuthors,
  type TimelineFilter,
  type TimelineScanDetail,
} from '@/lib/timelineTypes';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { diffScans } from '@/lib/gitDiff';
import { isProjectPhysicsSettled } from '@/components/canvas/physicsControl';
import type { VideoCapabilitiesResponse } from '@/pages/api/video/capabilities.api';
import type { ActiveCommitOverlayInfo, StageCompositeContext } from '@/lib/videoOverlays';
import type { VideoRenderSpec } from '../../server/videoSpec.mjs';
import {
  DEFAULT_HUD_BG_BLUR,
  DEFAULT_HUD_BG_OPACITY,
  buildVideoExportFilename,
  clampStageRect,
  computeTechStackStats,
  createDefaultStageLayers,
  type ProjectCameraPreset,
  type StageHudType,
  type VideoResolution,
  type VideoSource,
  type VideoStageLayer,
} from '@/lib/videoStudioTypes';

export interface StarBloomVideoRenderBridge {
  status: 'preparing' | 'ready' | 'rendering' | 'processing' | 'done' | 'error';
  progress: { frame: number; totalFrames: number } | null;
  jobId: string | null;
  downloadUrl: string | null;
  error: string | null;
  start: () => Promise<void>;
}

declare global {
  interface Window {
    __starbloomVideoRender?: StarBloomVideoRenderBridge;
  }
}
import VideoCanvas from '@/components/canvas/VideoCanvas';
import { AVATAR_IDLE_FADE_TOTAL_SEC } from '@/components/canvas/UserParticles';
import {
  StageOverlayEditor,
  VideoScrubberBar,
  VideoToasts,
  VideoToolbar,
  type VideoToastItem,
} from '@/components/dom/VideoStudio';

interface PageProps {
  title: string;
}

const TIMELINE_STATE_KEY = 'starbloom:timeline-state';
const VIDEO_STAGE_PROJECTS_KEY = 'starbloom:video:stage:projects:v1';
const MAX_STORED_STAGE_PROJECTS = 20;
const VIDEO_EXPORT_PREFS_KEY = 'starbloom:video:prefs:v1';
const PROJECT_DURATION_CAP_SEC = 90;

function parseDraftLayers(parsed: unknown): { layers: VideoStageLayer[]; maxSeq: number } | null {
  try {
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const layers: VideoStageLayer[] = [];
    let maxSeq = 0;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<VideoStageLayer> & { kind?: string; id?: string };
      if (typeof obj.id !== 'string' || !obj.id) continue;
      const seqMatch = /^(?:text|logo)-(\d+)$/.exec(obj.id);
      if (seqMatch && seqMatch[1]) {
        maxSeq = Math.max(maxSeq, Number(seqMatch[1]) || 0);
      }
      const clamped = clampStageRect(
        {
          x: Number(obj.x) || 4,
          y: Number(obj.y) || 4,
          width: Number(obj.width) || 20,
          height: Number(obj.height) || 10,
        },
        4,
        4,
      );
      if (obj.kind === 'hud' && (obj.hudType === 'date' || obj.hudType === 'contrib' || obj.hudType === 'tech')) {
        layers.push({
          id: obj.id,
          kind: 'hud',
          hudType: obj.hudType,
          ...clamped,
          fontSize: Number(obj.fontSize) || 12,
          color: typeof obj.color === 'string' && obj.color ? obj.color : '#ec4899',
          opacity: Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 92,
          bgOpacity: Number.isFinite(Number(obj.bgOpacity)) ? Number(obj.bgOpacity) : DEFAULT_HUD_BG_OPACITY,
          bgBlur: Number.isFinite(Number(obj.bgBlur)) ? Number(obj.bgBlur) : DEFAULT_HUD_BG_BLUR,
          visible: obj.visible !== false,
        });
      } else if (obj.kind === 'logo') {
        layers.push({
          id: obj.id,
          kind: 'logo',
          ...clamped,
          src: typeof obj.src === 'string' && obj.src ? obj.src : undefined,
          label: typeof obj.label === 'string' && obj.label ? obj.label : 'StarBloom',
          fontSize: Number(obj.fontSize) || 14,
          color: typeof obj.color === 'string' && obj.color ? obj.color : '#ec4899',
          opacity: Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 96,
          visible: obj.visible !== false,
        });
      } else if (obj.kind === 'text') {
        layers.push({
          id: obj.id,
          kind: 'text',
          ...clamped,
          text: typeof obj.text === 'string' ? obj.text : 'Text',
          fontSize: Number(obj.fontSize) || 24,
          fontFamily:
            typeof obj.fontFamily === 'string' && obj.fontFamily ? obj.fontFamily : 'Inter, -apple-system, sans-serif',
          bold: obj.bold !== false,
          italic: Boolean(obj.italic),
          underline: Boolean(obj.underline),
          textAlign:
            obj.textAlign === 'left' ||
            obj.textAlign === 'center' ||
            obj.textAlign === 'right' ||
            obj.textAlign === 'justify'
              ? obj.textAlign
              : 'left',
          color: typeof obj.color === 'string' && obj.color ? obj.color : '#f8fafc',
          opacity: Number.isFinite(Number(obj.opacity)) ? Number(obj.opacity) : 100,
          visible: obj.visible !== false,
        });
      }
    }
    return layers.length > 0 ? { layers, maxSeq } : null;
  } catch {
    return null;
  }
}

function readProjectStageDraft(projectKey: string): { layers: VideoStageLayer[]; maxSeq: number } | null {
  try {
    const raw = localStorage.getItem(VIDEO_STAGE_PROJECTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as unknown;
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    return parseDraftLayers((map as Record<string, unknown>)[projectKey]);
  } catch {
    return null;
  }
}

function writeProjectStageDraft(projectKey: string, layers: VideoStageLayer[]): void {
  try {
    let map: Record<string, unknown> = {};
    const raw = localStorage.getItem(VIDEO_STAGE_PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        map = { ...(parsed as Record<string, unknown>) };
      }
    }
    delete map[projectKey];
    map[projectKey] = layers;
    const keys = Object.keys(map);
    if (keys.length > MAX_STORED_STAGE_PROJECTS) {
      for (const oldKey of keys.slice(0, keys.length - MAX_STORED_STAGE_PROJECTS)) {
        delete map[oldKey];
      }
    }
    localStorage.setItem(VIDEO_STAGE_PROJECTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors (e.g. huge embedded image)
  }
}

function waitForScanReady(
  targetSha: string,
  isCancelled: () => boolean,
  timeoutMs = 10000,
): Promise<Record<string, TechConfig> | null> {
  if (!targetSha || isCancelled()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (scan: Record<string, TechConfig> | null = null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('starbloom:timelinescan', onScan);
      clearTimeout(timer);
      resolve(scan);
    };
    const onScan = (event: Event) => {
      const detail = (event as CustomEvent<TimelineScanDetail>).detail;
      if (detail?.sha === targetSha && (detail.status === 'ready' || detail.status === 'error')) {
        finish(detail.status === 'ready' ? (detail.scan ?? null) : null);
      }
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    window.addEventListener('starbloom:timelinescan', onScan);
  });
}

export default function VideoPage() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const { settings, surfaceMode, updateMultiple } = useSettings();
  const { isInitialComplete } = useDiagnostics();

  // Git ref & Timeline slice inherited from /timeline session state or spec
  const [ref, setRef] = useState<string>('HEAD');
  const [inheritedRange, setInheritedRange] = useState<TimelineRangeState>(() => ({ ...EMPTY_TIMELINE_RANGE }));
  const [inheritedFilter, setInheritedFilter] = useState<TimelineFilter>({
    author: null,
    excludedAuthors: [],
    query: '',
  });

  // Headless automation & URL spec state
  const [isHeadless, setIsHeadless] = useState(false);
  const [specLoaded, setSpecLoaded] = useState(true);
  const [hasSpecId, setHasSpecId] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [durationOverrideSec, setDurationOverrideSec] = useState<number | null>(null);
  const [renderResult, setRenderResult] = useState<{
    done: boolean;
    jobId: string | null;
    downloadUrl: string | null;
    error: string | null;
  }>({ done: false, jobId: null, downloadUrl: null, error: null });

  // Video studio source & specs
  const [source, setSource] = useState<VideoSource>('timeline');
  const [diffBase, setDiffBase] = useState<string>('HEAD~1');
  const diffBaseExplicitRef = useRef(false);
  const selfBranchEmitRef = useRef(false);
  const [diffBaseOptions, setDiffBaseOptions] = useState<string[]>(['HEAD~1', 'main']);
  const [diffCounts, setDiffCounts] = useState<{ added: number; modified: number; removed: number } | null>(null);
  const [projectPreset, setProjectPreset] = useState<ProjectCameraPreset>('orbit');
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);
  const [resolution, setResolution] = useState<VideoResolution>('1080p');

  // Capabilities check (FFmpeg availability for MP4 + frame-exact assembly)
  const [capabilitiesLoaded, setCapabilitiesLoaded] = useState(false);
  const [capabilities, setCapabilities] = useState<VideoCapabilitiesResponse>({
    hasFfmpeg: false,
    formats: ['webm'],
  });

  useEffect(() => {
    fetch('/api/video/capabilities', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VideoCapabilitiesResponse | null) => {
        if (data) {
          setCapabilities(data);
          if (!data.hasFfmpeg) setFormat('webm');
        }
      })
      .catch(() => undefined)
      .finally(() => setCapabilitiesLoaded(true));
  }, []);

  useEffect(() => {
    fetch('/api/git/branches', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { local?: string[]; remote?: string[] } | null) => {
        if (!data) return;
        const opts = Array.from(new Set(['HEAD~1', ...(data.local ?? []), ...(data.remote ?? [])])).filter(Boolean);
        if (opts.length > 0) setDiffBaseOptions(opts);
        const preferred = opts.find((b) => b === 'main' || b === 'master');
        if (preferred && !diffBaseExplicitRef.current) {
          setDiffBase((prev) => (prev === 'HEAD~1' ? preferred : prev));
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const headlessParam = (router.query['headless'] as string | undefined) ?? search?.get('headless') ?? undefined;
    if (headlessParam === '1' || headlessParam === 'true') {
      setIsHeadless(true);
    }

    const qSource = (router.query['source'] as string | undefined) ?? search?.get('source') ?? undefined;
    if (qSource === 'project' || qSource === 'timeline' || qSource === 'diff') setSource(qSource);

    if (qRef) {
      setRef(qRef === 'WORKTREE' && qSource !== 'diff' ? 'HEAD' : qRef);
    }

    const qDiffBase = (router.query['diffBase'] as string | undefined) ?? search?.get('diffBase') ?? undefined;
    if (qDiffBase) {
      diffBaseExplicitRef.current = true;
      setDiffBase(qDiffBase);
      setDiffBaseOptions((prev) => (prev.includes(qDiffBase) ? prev : [qDiffBase, ...prev]));
    }

    const qPreset = (router.query['preset'] as string | undefined) ?? search?.get('preset') ?? undefined;
    if (qPreset === 'orbit' || qPreset === 'dolly' || qPreset === 'topdown') setProjectPreset(qPreset);

    const qRes = (router.query['resolution'] as string | undefined) ?? search?.get('resolution') ?? undefined;
    if (qRes === '480p' || qRes === '720p' || qRes === '1080p' || qRes === '4k') setResolution(qRes);

    const qFps = Number((router.query['fps'] as string | undefined) ?? search?.get('fps') ?? '');
    if (qFps === 30 || qFps === 60) setFps(qFps);

    const qFmt = (router.query['format'] as string | undefined) ?? search?.get('format') ?? undefined;
    if (qFmt === 'mp4' || qFmt === 'webm') setFormat(qFmt);
  }, [router.query]);

  useEffect(() => {
    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const specId = (router.query['specId'] as string | undefined) ?? search?.get('specId') ?? undefined;
    setHasSpecId(Boolean(specId));

    if (!specId) {
      setSpecLoaded(true);
      try {
        const raw = sessionStorage.getItem(TIMELINE_STATE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { range?: TimelineRangeState; filter?: TimelineFilter };
          if (parsed.range) setInheritedRange(parsed.range);
          if (parsed.filter) {
            setInheritedFilter({
              author: parsed.filter.author ?? null,
              excludedAuthors: Array.isArray(parsed.filter.excludedAuthors) ? parsed.filter.excludedAuthors : [],
              query: parsed.filter.query ?? '',
            });
          }
        }
      } catch {
        // Ignore malformed session data
      }
      const headlessFlag = (router.query['headless'] as string | undefined) ?? search?.get('headless') ?? undefined;
      if (headlessFlag !== '1' && headlessFlag !== 'true') {
        try {
          const rawPrefs = localStorage.getItem(VIDEO_EXPORT_PREFS_KEY);
          if (rawPrefs) {
            const prefs = JSON.parse(rawPrefs) as { resolution?: string; fps?: number; format?: string };
            const qRes = (router.query['resolution'] as string | undefined) ?? search?.get('resolution');
            const qFps = (router.query['fps'] as string | undefined) ?? search?.get('fps');
            const qFmt = (router.query['format'] as string | undefined) ?? search?.get('format');
            if (
              !qRes &&
              (prefs.resolution === '480p' ||
                prefs.resolution === '720p' ||
                prefs.resolution === '1080p' ||
                prefs.resolution === '4k')
            ) {
              setResolution(prefs.resolution);
            }
            if (!qFps && (prefs.fps === 30 || prefs.fps === 60)) {
              setFps(prefs.fps);
            }
            if (!qFmt && (prefs.format === 'mp4' || prefs.format === 'webm')) {
              setFormat(prefs.format);
            }
          }
        } catch {
          // Ignore malformed export prefs
        }
      }
      return;
    }

    let cancelled = false;
    setSpecLoaded(false);
    fetch(`/api/video/spec?id=${encodeURIComponent(specId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { spec?: VideoRenderSpec } | null) => {
        if (cancelled || !payload?.spec) return;
        const spec = payload.spec;
        setSource(spec.source);
        setProjectPreset(spec.preset);
        setResolution(spec.resolution);
        setFps(spec.fps);
        setFormat(spec.format);
        setRef(spec.ref === 'WORKTREE' && spec.source !== 'diff' ? 'HEAD' : spec.ref || 'HEAD');
        if (spec.diffBase) {
          diffBaseExplicitRef.current = true;
          setDiffBase(spec.diffBase);
          setDiffBaseOptions((prev) => (prev.includes(spec.diffBase!) ? prev : [spec.diffBase!, ...prev]));
        }
        setDurationOverrideSec(typeof spec.durationSec === 'number' ? spec.durationSec : null);

        if (spec.timeline) {
          const baseRange = createPresetRange((spec.timeline.preset ?? 'all') as TimelineRangePreset);
          setInheritedRange({
            ...baseRange,
            since: spec.timeline.since ?? baseRange.since,
            until: spec.timeline.until ?? baseRange.until,
            startSha: spec.timeline.startSha ?? null,
            endSha: spec.timeline.endSha ?? null,
          });
          setInheritedFilter({
            author: spec.timeline.author ?? null,
            query: spec.timeline.query ?? '',
          });
        }

        const settingsPatch: Partial<StarBloomSettings> = {};
        if (spec.settings && typeof spec.settings === 'object' && !Array.isArray(spec.settings)) {
          for (const [rawKey, value] of Object.entries(spec.settings)) {
            if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, rawKey)) continue;
            const key = rawKey as keyof StarBloomSettings;
            if (typeof value === typeof DEFAULT_SETTINGS[key]) {
              Object.assign(settingsPatch, { [key]: value });
            }
          }
        }
        if (spec.theme) settingsPatch.themePreset = spec.theme;
        if (spec.backgroundColor) settingsPatch.backgroundColor = spec.backgroundColor;
        if (Object.keys(settingsPatch).length > 0) {
          updateMultiple(settingsPatch);
        }

        setLayers(() => {
          const baseHuds = createDefaultStageLayers().map((layer) => {
            if (layer.kind !== 'hud') return layer;
            const hudEntry = spec.huds?.[layer.hudType];
            if (hudEntry && typeof hudEntry === 'object') {
              const clamped = clampStageRect(
                {
                  x: hudEntry.x ?? layer.x,
                  y: hudEntry.y ?? layer.y,
                  width: hudEntry.width ?? layer.width,
                  height: hudEntry.height ?? layer.height,
                },
                4,
                4,
              );
              return {
                ...layer,
                ...clamped,
                visible: hudEntry.visible !== false,
                ...(typeof hudEntry.color === 'string' && hudEntry.color ? { color: hudEntry.color } : {}),
                ...(typeof hudEntry.fontSize === 'number' ? { fontSize: hudEntry.fontSize } : {}),
                ...(typeof hudEntry.opacity === 'number'
                  ? { opacity: hudEntry.opacity }
                  : typeof spec.huds?.opacity === 'number'
                    ? { opacity: spec.huds.opacity }
                    : {}),
                ...(typeof hudEntry.bgOpacity === 'number'
                  ? { bgOpacity: hudEntry.bgOpacity }
                  : typeof spec.huds?.bgOpacity === 'number'
                    ? { bgOpacity: spec.huds.bgOpacity }
                    : {}),
                ...(typeof hudEntry.bgBlur === 'number'
                  ? { bgBlur: hudEntry.bgBlur }
                  : typeof spec.huds?.bgBlur === 'number'
                    ? { bgBlur: spec.huds.bgBlur }
                    : {}),
              };
            }
            return {
              ...layer,
              visible: Boolean(hudEntry),
              ...(typeof spec.huds?.opacity === 'number' ? { opacity: spec.huds.opacity } : {}),
              ...(typeof spec.huds?.bgOpacity === 'number' ? { bgOpacity: spec.huds.bgOpacity } : {}),
              ...(typeof spec.huds?.bgBlur === 'number' ? { bgBlur: spec.huds.bgBlur } : {}),
            };
          });
          const customOverlays: VideoStageLayer[] = (spec.overlays ?? []).map((ov, idx) => {
            const clamped = clampStageRect(ov, 4, 4);
            if (ov.kind === 'logo') {
              return {
                id: ov.id || `spec-logo-${idx + 1}`,
                kind: 'logo',
                ...clamped,
                src: ov.src,
                label: ov.label || 'StarBloom',
                fontSize: ov.fontSize || 14,
                color: ov.color || '#ec4899',
                opacity: ov.opacity ?? 96,
                visible: true,
              };
            }
            return {
              id: ov.id || `spec-text-${idx + 1}`,
              kind: 'text',
              ...clamped,
              text: ov.text || 'StarBloom',
              fontSize: ov.fontSize || 24,
              fontFamily: ov.fontFamily || 'Inter, -apple-system, sans-serif',
              bold: ov.bold !== false,
              italic: Boolean(ov.italic),
              underline: Boolean(ov.underline),
              textAlign: ov.textAlign || 'left',
              color: ov.color || '#f8fafc',
              opacity: ov.opacity ?? 100,
              visible: true,
            };
          });
          return [...baseHuds, ...customOverlays];
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRenderResult({
            done: false,
            jobId: null,
            downloadUrl: null,
            error: err instanceof Error ? err.message : 'Failed loading render spec',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setSpecLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [router.query, updateMultiple]);

  // Timeline data & schedule parity with TimelinePage
  const { commits, loading: timelineLoading, isGit } = useTimeline(ref);
  const rangedCommits = useMemo(() => sliceCommitsByRange(commits, inheritedRange), [commits, inheritedRange]);
  const filteredCommits = useMemo(
    () => filterCommits(rangedCommits, inheritedFilter),
    [rangedCommits, inheritedFilter],
  );
  const allContributors = useMemo(() => listAuthors(filteredCommits), [filteredCommits]);

  const effectiveDurationSec =
    durationOverrideSec ??
    (settings.timelineDurationAuto
      ? computeDefaultTimelineDuration(filteredCommits.length)
      : settings.timelineDurationSec);

  const schedule = useMemo(
    () =>
      buildTimelineSchedule(filteredCommits, {
        durationSec: effectiveDurationSec,
        pacing: settings.timelineTimePacing,
        idleSkip: settings.timelineIdleSkip,
        idleSkipHours: settings.timelineIdleSkipHours,
      }),
    [
      filteredCommits,
      effectiveDurationSec,
      settings.timelineTimePacing,
      settings.timelineIdleSkip,
      settings.timelineIdleSkipHours,
    ],
  );

  // Project scan & live Timeline scan data for Top Tech Stack HUD + per-project draft identity
  const [projectScan, setProjectScan] = useState<Record<string, TechConfig> | null>(null);
  const [timelineScan, setTimelineScan] = useState<Record<string, TechConfig> | null>(null);
  const [projectKey, setProjectKey] = useState<string | null>(null);
  const [projectTitle, setProjectTitle] = useState<string>('');
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/git/scan?ref=${encodeURIComponent(ref)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scan?: Record<string, TechConfig>; projectPath?: string; projectTitle?: string } | null) => {
        if (cancelled) return;
        if (data?.scan) setProjectScan(data.scan);
        if (typeof data?.projectTitle === 'string' && data.projectTitle.trim()) {
          setProjectTitle(data.projectTitle.trim());
        }
        if (data?.projectPath) {
          setProjectKey(data.projectPath);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setProjectKey((prev) => prev ?? '__default__');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [ref]);

  useStarBloomEvent<Record<string, TechConfig>>('starbloom:scandata', (scan) => {
    if (scan) setProjectScan(scan);
  });

  const baselineScanRef = useRef<{ sha: string | null; scan: Record<string, TechConfig> | null }>({
    sha: null,
    scan: null,
  });

  useStarBloomEvent<TimelineScanDetail>('starbloom:timelinescan', (detail) => {
    if (detail?.status === 'ready' && detail.scan) {
      setTimelineScan(detail.scan);
      if (baselineScanRef.current.sha && detail.sha === baselineScanRef.current.sha) {
        baselineScanRef.current = { sha: detail.sha, scan: detail.scan };
      }
    }
  });

  const projectTechStack = useMemo(() => computeTechStackStats(projectScan), [projectScan]);
  const timelineTechStack = useMemo(() => computeTechStackStats(timelineScan), [timelineScan]);

  // Frame 0 / Render Timeline cursor state (strictly static until Render Video)
  const [hasStartedRender, setHasStartedRender] = useState(false);
  const [preparingBaseline, setPreparingBaseline] = useState(false);
  const [renderSec, setRenderSec] = useState(0);
  const [activeBucketIndex, setActiveBucketIndex] = useState<number | null>(null);
  const [timelineActionTotals, setTimelineActionTotals] = useState<{
    added: number;
    modified: number;
    removed: number;
  } | null>(null);
  const cumulativeActionsRef = useRef({ added: 0, modified: 0, removed: 0 });
  const prevCommitScanRef = useRef<Record<string, TechConfig> | null>(null);

  const activeContributors = useMemo(() => {
    if (source !== 'timeline') return allContributors;
    if (activeBucketIndex === null) return [];
    const commitIdx = schedule.buckets[activeBucketIndex]?.commitIndex ?? -1;
    if (commitIdx < 0) return [];
    return listAuthors(filteredCommits.slice(0, commitIdx + 1));
  }, [source, allContributors, activeBucketIndex, schedule.buckets, filteredCommits]);

  const activeTechStack = source === 'timeline' ? timelineTechStack : projectTechStack;

  useStarBloomEvent<{ preparing?: boolean }>('starbloom:timelinebaseline', (detail) => {
    setPreparingBaseline(Boolean(detail?.preparing));
  });

  // Sync VideoCanvas & HomeTree with active source, preset, ref, and diffBase
  const syncVideoCanvasSource = useCallback(() => {
    emit('starbloom:videosource', { source, preset: projectPreset });
    if (source === 'diff') {
      selfBranchEmitRef.current = true;
      emit('starbloom:branchchange', { ref });
      selfBranchEmitRef.current = false;
      emit('starbloom:diffbasechange', { base: diffBase });
    } else if (source === 'project') {
      selfBranchEmitRef.current = true;
      emit('starbloom:branchchange', { ref });
      selfBranchEmitRef.current = false;
      emit('starbloom:diffbasechange', { base: null });
    }
  }, [source, projectPreset, ref, diffBase]);

  useEffect(() => {
    syncVideoCanvasSource();
  }, [syncVideoCanvasSource]);

  useStarBloomEvent('starbloom:videorequest', () => {
    syncVideoCanvasSource();
  });

  useStarBloomEvent('starbloom:treedatarequest', () => {
    if (source === 'diff' || source === 'project') {
      syncVideoCanvasSource();
    }
  });

  useStarBloomEvent<{ ref?: string }>('starbloom:branchchange', (detail) => {
    if (selfBranchEmitRef.current || !detail?.ref) return;
    setRef(detail.ref === 'WORKTREE' && source !== 'diff' ? 'HEAD' : detail.ref);
  });

  useStarBloomEvent<{ baseRef?: string; added?: number; removed?: number; modified?: number }>(
    'starbloom:diffresult',
    (detail) => {
      if (detail) {
        setDiffCounts({
          added: Number(detail.added) || 0,
          modified: Number(detail.modified) || 0,
          removed: Number(detail.removed) || 0,
        });
      }
    },
  );

  const windowBaselineSha = filteredCommits[0]?.parents[0] ?? null;

  useEffect(() => {
    baselineScanRef.current = { sha: windowBaselineSha, scan: null };
  }, [windowBaselineSha]);

  const preWindowBaselineCommit = useMemo(() => {
    if (!windowBaselineSha) return null;
    return (
      commits.find((c) => c.sha === windowBaselineSha) ?? {
        sha: windowBaselineSha,
        shortSha: windowBaselineSha.slice(0, 7),
        message: 'Initial baseline snapshot',
        authorName: '',
        authorEmail: '',
        date: filteredCommits[0]?.date ?? '',
        parents: [],
      }
    );
  }, [windowBaselineSha, commits, filteredCommits]);

  // Paint deterministic Frame 0 whenever idle (emptyScene at root commit, or staticSnapshot of baseline parent)
  const emitInitialFrame = useCallback(() => {
    if (source !== 'timeline' || timelineLoading || hasStartedRender) return;
    if (filteredCommits.length === 0) {
      setPreparingBaseline(false);
      emit('starbloom:timelinecommit', { sha: '', emptyScene: true, resetHistory: true });
      return;
    }
    if (windowBaselineSha) {
      setPreparingBaseline(true);
      emit('starbloom:timelinecommit', {
        sha: windowBaselineSha,
        staticSnapshot: true,
        resetHistory: true,
        speed: 1,
      });
    } else {
      setPreparingBaseline(false);
      emit('starbloom:timelinecommit', {
        sha: '',
        emptyScene: true,
        resetHistory: true,
      });
    }
  }, [source, timelineLoading, hasStartedRender, filteredCommits.length, windowBaselineSha]);

  useEffect(() => {
    emitInitialFrame();
  }, [emitInitialFrame]);

  useStarBloomEvent('starbloom:timelinerequest', () => {
    emitInitialFrame();
  });

  // Freeform WYSIWYG Stage Layers & Stage HUDs (clamped strictly inside bounds)
  const [layers, setLayers] = useState<VideoStageLayer[]>(() => createDefaultStageLayers());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<VideoToastItem[]>([]);
  const toastSeqRef = useRef(0);
  const layerSeqRef = useRef(1);
  const renderCancelledRef = useRef(false);
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const pastRef = useRef<VideoStageLayer[][]>([]);
  const futureRef = useRef<VideoStageLayer[][]>([]);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const MAX_HISTORY_STEPS = 50;

  const syncHistoryState = useCallback(() => {
    setHistoryState({
      canUndo: pastRef.current.length > 0,
      canRedo: futureRef.current.length > 0,
    });
  }, []);

  // Hydrate per-project stage draft once project identity is known (interactive sessions only)
  useEffect(() => {
    if (!projectKey || hasSpecId || isHeadless) return;
    const draft = readProjectStageDraft(projectKey);
    if (draft) {
      setLayers(draft.layers);
      layerSeqRef.current = Math.max(1, draft.maxSeq + 1);
    } else {
      setLayers(createDefaultStageLayers());
      layerSeqRef.current = 1;
    }
    pastRef.current = [];
    futureRef.current = [];
    syncHistoryState();
    setDraftHydrated(true);
  }, [projectKey, hasSpecId, isHeadless, syncHistoryState]);

  const commitLayers = useCallback(
    (updater: (prev: VideoStageLayer[]) => VideoStageLayer[]) => {
      const prev = layersRef.current;
      const next = updater(prev);
      if (next === prev) return;
      pastRef.current.push(prev);
      if (pastRef.current.length > MAX_HISTORY_STEPS) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      layersRef.current = next;
      setLayers(next);
      syncHistoryState();
    },
    [syncHistoryState],
  );

  const pushToast = useCallback((message: string, variant: VideoToastItem['variant'] = 'info') => {
    const id = `toast-${++toastSeqRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  // Persist stage layout draft per project across reloads/tab switches (interactive sessions only)
  useEffect(() => {
    if (!draftHydrated || !projectKey || hasSpecId || isHeadless) return;
    writeProjectStageDraft(projectKey, layers);
  }, [layers, draftHydrated, projectKey, hasSpecId, isHeadless]);

  // Persist export preferences (resolution, fps, format) across reloads/tab switches
  useEffect(() => {
    if (!draftHydrated || hasSpecId || isHeadless) return;
    try {
      localStorage.setItem(VIDEO_EXPORT_PREFS_KEY, JSON.stringify({ resolution, fps, format }));
    } catch {
      // Ignore storage errors
    }
  }, [resolution, fps, format, draftHydrated, hasSpecId, isHeadless]);

  const handleCopySpec = useCallback(async () => {
    const huds: Record<string, Record<string, unknown>> = {};
    const overlays: Record<string, unknown>[] = [];
    for (const layer of layers) {
      if (layer.kind === 'hud') {
        huds[layer.hudType] = {
          visible: layer.visible,
          x: layer.x,
          y: layer.y,
          width: layer.width,
          height: layer.height,
          color: layer.color,
          fontSize: layer.fontSize,
          opacity: layer.opacity,
          bgOpacity: layer.bgOpacity,
          bgBlur: layer.bgBlur,
        };
      } else if (layer.visible) {
        overlays.push(
          layer.kind === 'logo'
            ? {
                id: layer.id,
                kind: 'logo',
                x: layer.x,
                y: layer.y,
                width: layer.width,
                height: layer.height,
                color: layer.color,
                opacity: layer.opacity,
                label: layer.label,
                ...(layer.src ? { src: layer.src } : {}),
              }
            : {
                id: layer.id,
                kind: 'text',
                x: layer.x,
                y: layer.y,
                width: layer.width,
                height: layer.height,
                text: layer.text,
                fontSize: layer.fontSize,
                fontFamily: layer.fontFamily,
                bold: layer.bold,
                italic: layer.italic,
                underline: layer.underline,
                textAlign: layer.textAlign,
                color: layer.color,
                opacity: layer.opacity,
              },
        );
      }
    }

    const settingsOverrides: Record<string, unknown> = {};
    for (const rawKey of Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[]) {
      if (rawKey === 'themePreset' || rawKey === 'backgroundColor') continue;
      if (settings[rawKey] !== DEFAULT_SETTINGS[rawKey]) {
        settingsOverrides[rawKey] = settings[rawKey];
      }
    }

    const specPayload: Record<string, unknown> = {
      source,
      ...(source === 'project' ? { preset: projectPreset } : {}),
      resolution,
      fps,
      format,
      ref,
      ...(source === 'diff' ? { diffBase } : {}),
      ...(durationOverrideSec !== null ? { durationSec: durationOverrideSec } : {}),
      theme: settings.themePreset,
      ...(settings.backgroundColor ? { backgroundColor: settings.backgroundColor } : {}),
      ...(Object.keys(settingsOverrides).length > 0 ? { settings: settingsOverrides } : {}),
      ...(source === 'timeline'
        ? {
            timeline: {
              preset: inheritedRange.preset,
              since: inheritedRange.since,
              until: inheritedRange.until,
              startSha: inheritedRange.startSha,
              endSha: inheritedRange.endSha,
              author: inheritedFilter.author ?? null,
              query: inheritedFilter.query,
            },
          }
        : {}),
      huds,
      overlays,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(specPayload, null, 2));
      pushToast(t('video.toastSpecCopied'), 'success');
    } catch {
      pushToast(t('video.toastSpecCopyFailed'), 'warning');
    }
  }, [
    layers,
    source,
    projectPreset,
    resolution,
    fps,
    format,
    ref,
    diffBase,
    durationOverrideSec,
    settings,
    inheritedRange,
    inheritedFilter,
    pushToast,
    t,
  ]);

  const hudVisibility = useMemo<Record<StageHudType, boolean>>(() => {
    const map: Record<StageHudType, boolean> = { date: false, contrib: false, tech: false };
    for (const layer of layers) {
      if (layer.kind === 'hud') map[layer.hudType] = layer.visible;
    }
    return map;
  }, [layers]);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedId && l.visible) ?? null,
    [layers, selectedId],
  );

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<VideoStageLayer>) => {
      commitLayers((prev) => {
        let changed = false;
        const next = prev.map((layer) => {
          if (layer.id !== id) return layer;
          const merged = { ...layer, ...patch } as VideoStageLayer;
          const clamped = clampStageRect(merged, 4, 4);
          const updated = { ...merged, ...clamped } as VideoStageLayer;
          const same = Object.keys(updated).every(
            (k) => updated[k as keyof VideoStageLayer] === layer[k as keyof VideoStageLayer],
          );
          if (same) return layer;
          changed = true;
          return updated;
        });
        return changed ? next : prev;
      });
    },
    [commitLayers],
  );

  const handleUpdateSelectedLayer = useCallback(
    (patch: Partial<VideoStageLayer>) => {
      if (!selectedId) return;
      handleUpdateLayer(selectedId, patch);
    },
    [selectedId, handleUpdateLayer],
  );

  const handleAddText = useCallback(() => {
    const n = layerSeqRef.current++;
    const id = `text-${n}`;
    const hasTextLayer = layersRef.current.some((layer) => layer.kind === 'text');
    const offset = ((n - 1) * 4) % 24;
    const clamped = clampStageRect({ x: 5 + offset, y: 8 + offset, width: 28, height: 10 }, 10, 6);
    const nextLayer: VideoStageLayer = {
      id,
      kind: 'text',
      ...clamped,
      fontSize: hasTextLayer ? 22 : 28,
      fontFamily: 'Inter, -apple-system, sans-serif',
      bold: true,
      italic: false,
      underline: false,
      textAlign: 'left',
      color: surfaceMode === 'light' ? '#0f172a' : '#f8fafc',
      opacity: 100,
      visible: true,
      text: !hasTextLayer && projectTitle ? projectTitle : 'Architecture Highlights',
    };
    commitLayers((prev) => [...prev, nextLayer]);
    setSelectedId(id);
    pushToast(t('video.toastTextAdded'), 'success');
  }, [commitLayers, surfaceMode, projectTitle, pushToast, t]);

  const handleAddBrandLogo = useCallback(() => {
    const n = layerSeqRef.current++;
    const id = `logo-${n}`;
    const clamped = clampStageRect({ x: 4, y: 5, width: 14, height: 8 }, 5, 4);
    const nextLayer: VideoStageLayer = {
      id,
      kind: 'logo',
      ...clamped,
      fontSize: 14,
      color: '#ec4899',
      opacity: 96,
      visible: true,
      label: 'StarBloom',
    };
    commitLayers((prev) => [...prev, nextLayer]);
    setSelectedId(id);
    pushToast(t('video.toastBrandLogoAdded'), 'success');
  }, [commitLayers, pushToast, t]);

  const handleUploadLogoDataUrl = useCallback(
    (dataUrl: string, label: string) => {
      const n = layerSeqRef.current++;
      const id = `logo-${n}`;
      const clamped = clampStageRect({ x: 4, y: 5, width: 12, height: 10 }, 5, 4);
      const nextLayer: VideoStageLayer = {
        id,
        kind: 'logo',
        ...clamped,
        src: dataUrl,
        label,
        fontSize: 14,
        color: '#ec4899',
        opacity: 100,
        visible: true,
      };
      commitLayers((prev) => [...prev, nextLayer]);
      setSelectedId(id);
      pushToast(t('video.toastLogoAdded', { label }), 'success');
    },
    [commitLayers, pushToast, t],
  );

  const handleToggleHud = useCallback(
    (hudType: StageHudType) => {
      const hudNames: Record<StageHudType, string> = {
        date: 'Date & Commit HUD',
        contrib: 'Top Contributors HUD',
        tech: 'Top Tech Stack HUD',
      };
      let nextSelectedId: string | null | undefined;
      let toastMsg: string | null = null;
      commitLayers((prev) =>
        prev.map((layer) => {
          if (layer.kind !== 'hud' || layer.hudType !== hudType) return layer;
          const nextVisible = !layer.visible;
          if (!nextVisible && selectedId === layer.id) {
            nextSelectedId = null;
          } else if (nextVisible) {
            nextSelectedId = layer.id;
          }
          toastMsg = `${hudNames[hudType]} ${nextVisible ? 'shown' : 'hidden'}`;
          return { ...layer, visible: nextVisible };
        }),
      );
      if (nextSelectedId !== undefined) setSelectedId(nextSelectedId);
      if (toastMsg) pushToast(toastMsg, 'info');
    },
    [commitLayers, selectedId, pushToast],
  );

  const handleDeleteOrHideLayer = useCallback(
    (layer: VideoStageLayer) => {
      if (layer.kind === 'hud') {
        const names: Record<StageHudType, string> = {
          date: 'Date & Commit HUD',
          contrib: 'Top Contributors HUD',
          tech: 'Top Tech Stack HUD',
        };
        commitLayers((prev) => prev.map((l) => (l.id === layer.id ? { ...l, visible: false } : l)));
        setSelectedId(null);
        pushToast(`${names[layer.hudType]} hidden`, 'info');
      } else {
        const label = layer.kind === 'logo' ? t('video.toastLogoRemoved') : t('video.toastTextRemoved');
        commitLayers((prev) => prev.filter((l) => l.id !== layer.id));
        setSelectedId(null);
        pushToast(label, 'info');
      }
    },
    [commitLayers, pushToast, t],
  );

  const handleUndo = useCallback(() => {
    const prevSnapshot = pastRef.current.pop();
    if (!prevSnapshot) return;
    futureRef.current.push(layersRef.current);
    layersRef.current = prevSnapshot;
    setLayers(prevSnapshot);
    syncHistoryState();
    setSelectedId((cur) => (cur && prevSnapshot.some((l) => l.id === cur && l.visible) ? cur : null));
    pushToast(t('video.toastUndone'), 'info');
  }, [pushToast, syncHistoryState, t]);

  const handleRedo = useCallback(() => {
    const nextSnapshot = futureRef.current.pop();
    if (!nextSnapshot) return;
    const prevSnapshot = layersRef.current;
    pastRef.current.push(prevSnapshot);
    layersRef.current = nextSnapshot;
    setLayers(nextSnapshot);
    syncHistoryState();
    setSelectedId((cur) => {
      if (cur && nextSnapshot.some((l) => l.id === cur && l.visible)) return cur;
      const restored = nextSnapshot.find((l) => l.visible && !prevSnapshot.some((p) => p.id === l.id && p.visible));
      return restored ? restored.id : null;
    });
    pushToast(t('video.toastRedone'), 'info');
  }, [pushToast, syncHistoryState, t]);

  const activeRenderingBucket = activeBucketIndex !== null ? (schedule.buckets[activeBucketIndex] ?? null) : null;
  const activeRenderingCommit = activeRenderingBucket?.commit ?? null;
  const hudCommit = activeRenderingCommit ?? preWindowBaselineCommit ?? filteredCommits[0] ?? null;

  const activeCommitOverlay: ActiveCommitOverlayInfo | null = useMemo(() => {
    if (source === 'diff') {
      return {
        date: '',
        shortSha: `${diffBase} → ${ref}`,
        authorName: diffCounts
          ? `+${diffCounts.added} · ~${diffCounts.modified} · −${diffCounts.removed}`
          : 'Visual Git Diff',
        message: `Diff: ${diffBase} → ${ref}`,
      };
    }
    return hudCommit
      ? {
          date: hudCommit.date,
          shortSha: hudCommit.shortSha,
          authorName:
            activeRenderingBucket && activeRenderingBucket.authors.length > 1
              ? activeRenderingBucket.authors.join(', ')
              : hudCommit.authorName,
          message: hudCommit.message,
          ...(source === 'timeline' && timelineActionTotals ? { actionTotals: timelineActionTotals } : {}),
        }
      : null;
  }, [source, diffCounts, diffBase, ref, hudCommit, timelineActionTotals]);

  const stageHudLabels = useMemo(
    () => ({
      dateCommit: t('video.hud.dateCommit'),
      topContributors: t('video.hud.topContributors'),
      topTechStack: t('video.hud.topTechStack'),
      liveStage: t('video.hud.liveStage'),
      timelineReplay: t('video.hud.timelineReplay'),
    }),
    [t],
  );

  const isFrameExactRenderingRef = useRef(false);
  const stageContextRef = useRef<StageCompositeContext>({
    surfaceMode,
    activeCommit: activeCommitOverlay,
    contributors: activeContributors,
    techStack: activeTechStack,
    locale,
    timeFormat: settings.timeFormat,
    hudLabels: stageHudLabels,
  });
  stageContextRef.current.surfaceMode = surfaceMode;
  stageContextRef.current.locale = locale;
  stageContextRef.current.timeFormat = settings.timeFormat;
  stageContextRef.current.hudLabels = stageHudLabels;
  if (!isFrameExactRenderingRef.current) {
    stageContextRef.current = {
      surfaceMode,
      activeCommit: activeCommitOverlay,
      contributors: activeContributors,
      techStack: activeTechStack,
      locale,
      timeFormat: settings.timeFormat,
      hudLabels: stageHudLabels,
    };
  }

  // Recorder & Frame-exact offline renderer
  const {
    isRecording,
    isProcessing,
    renderProgress,
    encodeProgress,
    startRecording,
    stopRecording,
    startFrameExactRender,
    cancelRender,
  } = useVideoRecorder();

  const outroTailSec =
    source === 'timeline' ? Math.max(AVATAR_IDLE_FADE_TOTAL_SEC, settings.timelineBeamDuration ?? 0) + 1 : 0;

  const isTreeSource = source === 'project' || source === 'diff';
  const hasExplicitProjectDuration = durationOverrideSec !== null;
  const totalDurationSec = isTreeSource
    ? (durationOverrideSec ?? PROJECT_DURATION_CAP_SEC)
    : Math.max(1, schedule.durationSec || effectiveDurationSec) + outroTailSec;

  const handleRenderClick = useCallback(async () => {
    if (isRecording || isProcessing) return;

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    renderCancelledRef.current = false;
    setRenderResult({ done: false, jobId: null, downloadUrl: null, error: null });
    setSelectedId(null);
    setHasStartedRender(true);
    setRenderSec(0);

    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = buildVideoExportFilename(projectTitle, source, dateStr, capabilities.hasFfmpeg ? format : 'webm');

    let lastEmittedBucketIdx = -1;
    cumulativeActionsRef.current = { added: 0, modified: 0, removed: 0 };
    if (source === 'timeline') {
      if (!windowBaselineSha) {
        prevCommitScanRef.current = {};
      } else if (baselineScanRef.current.sha === windowBaselineSha && baselineScanRef.current.scan) {
        prevCommitScanRef.current = baselineScanRef.current.scan;
      } else {
        prevCommitScanRef.current = null;
      }
    } else {
      prevCommitScanRef.current = null;
    }
    setTimelineActionTotals(null);

    const stepFrame = async (frame: number, totalFrames: number, dtSec: number) => {
      const currentSec = frame * dtSec;
      setRenderSec(currentSec);

      if (isTreeSource) {
        const progress = totalFrames > 1 ? frame / (totalFrames - 1) : 1;
        emit('starbloom:videoprojectcamera', { preset: projectPreset, progress });
        return;
      }

      if (schedule.buckets.length === 0) return;

      let bucketIdx = Math.max(0, lastEmittedBucketIdx);
      while (bucketIdx + 1 < schedule.buckets.length && schedule.buckets[bucketIdx + 1]!.startSec <= currentSec) {
        bucketIdx += 1;
      }

      if (bucketIdx !== lastEmittedBucketIdx) {
        lastEmittedBucketIdx = bucketIdx;
        const bucket = schedule.buckets[bucketIdx];
        if (!bucket) return;

        setActiveBucketIndex(bucketIdx);
        const c = bucket.commit;
        const nextBucket = schedule.buckets[bucketIdx + 1];

        const upcomingAuthors: string[] = [];
        const seenAuthors = new Set<string>();
        const upcomingSlice = filteredCommits.slice(
          bucket.commitIndex + 1,
          bucket.commitIndex + 1 + AVATAR_UPCOMING_LOOKAHEAD,
        );
        for (const uc of upcomingSlice) {
          const name = uc.authorName?.trim();
          if (name && !seenAuthors.has(name)) {
            seenAuthors.add(name);
            upcomingAuthors.push(name);
          }
        }

        const intervalSec = Math.max(0, bucket.endSec - bucket.startSec);
        const minBeamDurationSec = Math.max(0, intervalSec - 1);

        const bucketContributors = listAuthors(filteredCommits.slice(0, bucket.commitIndex + 1));
        stageContextRef.current = {
          ...stageContextRef.current,
          activeCommit: {
            date: c.date,
            shortSha: c.shortSha,
            authorName: bucket.authors.length > 1 ? bucket.authors.join(', ') : c.authorName,
            message: c.message,
          },
          contributors: bucketContributors,
        };

        const readyPromise = waitForScanReady(c.sha, () => renderCancelledRef.current);
        emit('starbloom:timelinecommit', {
          sha: c.sha,
          nextSha: nextBucket?.commit.sha,
          authorName: c.authorName,
          authorEmail: c.authorEmail,
          authors: bucket.authorInfos,
          upcomingAuthors,
          minBeamDurationSec,
          baselineSha: bucketIdx === 0 ? windowBaselineSha : undefined,
          resetHistory: bucketIdx === 0 ? true : undefined,
          speed: 1,
        });
        const commitScan = await readyPromise;
        if (commitScan !== null) {
          if (prevCommitScanRef.current !== null) {
            const delta = diffScans(prevCommitScanRef.current, commitScan, c.sha);
            const nextTotals = {
              added: cumulativeActionsRef.current.added + delta.added.size,
              modified: cumulativeActionsRef.current.modified + delta.modified.size,
              removed: cumulativeActionsRef.current.removed + delta.removed.size,
            };
            cumulativeActionsRef.current = nextTotals;
            setTimelineActionTotals(nextTotals);
            stageContextRef.current = {
              ...stageContextRef.current,
              activeCommit: stageContextRef.current.activeCommit
                ? { ...stageContextRef.current.activeCommit, actionTotals: nextTotals }
                : stageContextRef.current.activeCommit,
            };
          }
          prevCommitScanRef.current = commitScan;

          const bucketTechStack = computeTechStackStats(commitScan);
          stageContextRef.current = {
            ...stageContextRef.current,
            techStack: bucketTechStack,
          };
          setTimelineScan(commitScan);
        }
      }
    };

    if (source === 'timeline') {
      emit('starbloom:timelineplay', { playing: true });
    }

    const stopWhenSettled = isTreeSource && !hasExplicitProjectDuration ? () => isProjectPhysicsSettled() : undefined;

    if (capabilities.hasFfmpeg) {
      pushToast(`Rendering ${resolution.toUpperCase()} @ ${fps}fps (${source})…`, 'success');
      isFrameExactRenderingRef.current = true;

      try {
        const ok = await startFrameExactRender({
          fps,
          format,
          resolution,
          durationSec: totalDurationSec,
          explicitDuration: isTreeSource ? hasExplicitProjectDuration : undefined,
          stopWhenSettled,
          settledTailSec: 2.5,
          fileName: filename,
          suppressDownload: isHeadless,
          getStageLayers: () => layersRef.current,
          getStageContext: () => stageContextRef.current,
          onStepFrame: stepFrame,
          onComplete: ({ jobId, downloadUrl }) => {
            setRenderResult({ done: true, jobId, downloadUrl, error: null });
          },
          onError: (msg) => {
            setRenderResult({ done: false, jobId: null, downloadUrl: null, error: msg });
            pushToast(`Render failed: ${msg}`, 'warning');
          },
        });

        if (ok && !renderCancelledRef.current) {
          pushToast('Video exported cleanly!', 'success');
        }
      } finally {
        isFrameExactRenderingRef.current = false;
        emit('starbloom:timelineplay', { playing: false });
        setActiveBucketIndex(null);
        setTimelineActionTotals(null);
        setHasStartedRender(false);
        setRenderSec(0);
      }
      return;
    }

    // Fallback when FFmpeg is not installed: realtime MediaRecorder (non frame-exact) + warning toast
    pushToast('FFmpeg not found — recording in realtime WebM (not frame-exact)', 'warning');
    const started = startRecording({
      fps,
      format: 'webm',
      resolution,
      durationSec: totalDurationSec,
      explicitDuration: isTreeSource ? hasExplicitProjectDuration : undefined,
      stopWhenSettled,
      settledTailSec: 2.5,
      fileName: filename,
      adaptivePerformance: false,
      skipServerExport: true,
      getStageLayers: () => layersRef.current,
      getStageContext: () => stageContextRef.current,
      onStepFrame: stepFrame,
      onComplete: () => {
        if (!renderCancelledRef.current) {
          pushToast('Video exported cleanly!', 'success');
        }
      },
      onStop: () => {
        emit('starbloom:timelineplay', { playing: false });
        setActiveBucketIndex(null);
        setTimelineActionTotals(null);
        setHasStartedRender(false);
        setRenderSec(0);
      },
    });
    if (!started) {
      emit('starbloom:timelineplay', { playing: false });
      setActiveBucketIndex(null);
      setTimelineActionTotals(null);
      setHasStartedRender(false);
      setRenderSec(0);
    }
  }, [
    isRecording,
    isProcessing,
    source,
    isTreeSource,
    capabilities.hasFfmpeg,
    format,
    resolution,
    fps,
    totalDurationSec,
    hasExplicitProjectDuration,
    startFrameExactRender,
    projectPreset,
    projectTitle,
    schedule.buckets,
    filteredCommits,
    windowBaselineSha,
    isHeadless,
    pushToast,
    startRecording,
  ]);

  const handleCancelRender = useCallback(() => {
    renderCancelledRef.current = true;
    cancelRender();
    stopRecording();
    emit('starbloom:timelineplay', { playing: false });
    setActiveBucketIndex(null);
    setTimelineActionTotals(null);
    setHasStartedRender(false);
    setRenderSec(0);
    pushToast(t('video.toastRenderCancelled'), 'info');
  }, [cancelRender, stopRecording, pushToast, t]);

  const isLocked = isRecording || isProcessing;

  // Stage Undo / Redo (Cmd+Z / Ctrl+Z, Cmd+Shift+Z / Ctrl+Shift+Z / Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName))) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (pastRef.current.length === 0) return;
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.metaKey)) {
        if (futureRef.current.length === 0) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, handleUndo, handleRedo]);
  const isTimelineDisabled = source === 'timeline' && !timelineLoading && (!isGit || filteredCommits.length === 0);
  const isTreeDataReady = source === 'diff' ? projectScan !== null && diffCounts !== null : projectScan !== null;
  const isPreparingInitialFrame =
    !specLoaded ||
    (source === 'timeline' && !hasStartedRender && (timelineLoading || preparingBaseline)) ||
    (isTreeSource && !hasStartedRender && (!isInitialComplete || !isTreeDataReady));

  // Expose live headless automation bridge on window
  const renderClickRef = useRef(handleRenderClick);
  renderClickRef.current = handleRenderClick;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let status: StarBloomVideoRenderBridge['status'] = 'ready';
    if (
      !specLoaded ||
      !capabilitiesLoaded ||
      (source === 'timeline' && !hasStartedRender && (timelineLoading || preparingBaseline)) ||
      (isTreeSource && !hasStartedRender && (!isInitialComplete || !isTreeDataReady))
    ) {
      status = 'preparing';
    } else if (isRecording) {
      status = 'rendering';
    } else if (isProcessing) {
      status = 'processing';
    } else if (renderResult.error) {
      status = 'error';
    } else if (renderResult.done) {
      status = 'done';
    }

    window.__starbloomVideoRender = {
      status,
      progress: renderProgress,
      jobId: renderResult.jobId,
      downloadUrl: renderResult.downloadUrl,
      error: renderResult.error,
      start: () => renderClickRef.current(),
    };

    return () => {
      delete window.__starbloomVideoRender;
    };
  }, [
    specLoaded,
    capabilitiesLoaded,
    source,
    isTreeSource,
    hasStartedRender,
    timelineLoading,
    preparingBaseline,
    isInitialComplete,
    isTreeDataReady,
    isRecording,
    isProcessing,
    renderProgress,
    renderResult,
  ]);

  return (
    <>
      <VideoToolbar
        source={source}
        onSourceChange={(next) => {
          setSource(next);
          setActiveBucketIndex(null);
          setTimelineActionTotals(null);
          if (next === 'diff') setDiffCounts(null);
          setHasStartedRender(false);
          setRenderSec(0);
          pushToast(`Source: ${next === 'project' ? 'Project' : next === 'diff' ? 'Diff' : 'Timeline'}`, 'info');
        }}
        diffBase={diffBase}
        diffBaseOptions={diffBaseOptions}
        onDiffBaseChange={(base) => {
          diffBaseExplicitRef.current = true;
          setDiffBase(base);
          setDiffCounts(null);
          pushToast(`Diff base: ${base}`, 'info');
        }}
        onCopySpec={handleCopySpec}
        projectPreset={projectPreset}
        onProjectPresetChange={setProjectPreset}
        onAddText={handleAddText}
        onAddBrandLogo={handleAddBrandLogo}
        onUploadLogoDataUrl={handleUploadLogoDataUrl}
        hudVisibility={hudVisibility}
        onToggleHud={handleToggleHud}
        canUndo={historyState.canUndo}
        canRedo={historyState.canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onDeleteSelected={selectedLayer ? () => handleDeleteOrHideLayer(selectedLayer) : undefined}
        selectedLayer={selectedLayer}
        onUpdateSelectedLayer={handleUpdateSelectedLayer}
        resolution={resolution}
        onResolutionChange={setResolution}
        fps={fps}
        onFpsChange={setFps}
        format={format}
        onFormatChange={setFormat}
        hasFfmpeg={capabilities.hasFfmpeg}
        locked={isLocked}
        surfaceMode={surfaceMode}
      />

      <StageOverlayEditor
        layers={layers}
        selectedId={selectedId}
        onSelectLayer={setSelectedId}
        onUpdateLayer={handleUpdateLayer}
        onDeleteOrHideLayer={handleDeleteOrHideLayer}
        activeCommit={activeCommitOverlay}
        contributors={activeContributors}
        techStack={activeTechStack}
        locked={isLocked}
        isHeadless={isHeadless}
        surfaceMode={surfaceMode}
      />

      {isPreparingInitialFrame && (
        <div
          role='status'
          data-testid='video-stage-loader'
          className='pointer-events-none fixed inset-x-0 top-[92px] bottom-[92px] z-[84] flex items-center justify-center'>
          <div className='inline-flex items-center gap-2.5 rounded-full border border-pink-400/35 bg-[rgba(13,14,18,0.9)] px-4 py-2 text-xs font-medium text-pink-100 shadow-2xl backdrop-blur-xl'>
            <span
              aria-hidden='true'
              className='h-3.5 w-3.5 animate-spin rounded-full border-2 border-pink-400/30 border-t-pink-300'
            />
            <span>
              {preparingBaseline
                ? t('video.preparingFirstFrame')
                : source === 'project'
                  ? t('video.loadingProject')
                  : source === 'diff'
                    ? t('video.loadingDiff')
                    : t('video.loadingTimeline')}
            </span>
          </div>
        </div>
      )}

      {isTimelineDisabled && (
        <div
          data-testid='video-nogit-banner'
          className='fixed top-[104px] left-1/2 z-[40] -translate-x-1/2 rounded-lg border border-amber-400/35 bg-slate-950/90 px-4 py-2 text-xs text-amber-200 shadow-xl backdrop-blur-md'>
          {t('video.noGitBanner')}
        </div>
      )}

      <VideoScrubberBar
        progressValue={renderSec}
        maxValue={totalDurationSec}
        currentTimeLabel={formatTimecode(renderSec)}
        totalTimeLabel={
          isTreeSource && durationOverrideSec === null ? t('video.autoSettled') : formatTimecode(totalDurationSec)
        }
        isRendering={isRecording}
        isProcessing={isProcessing}
        renderProgress={renderProgress}
        encodeProgress={encodeProgress}
        onRenderClick={handleRenderClick}
        onCancelRender={handleCancelRender}
        disabled={isTimelineDisabled || isPreparingInitialFrame}
        surfaceMode={surfaceMode}
      />

      <VideoToasts toasts={toasts} surfaceMode={surfaceMode} />
    </>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Video Studio — StarBloom' } };
};

VideoPage.canvas = () => <VideoCanvas />;
