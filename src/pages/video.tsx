import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import type { TechConfig } from '@/config/techIcons';
import { useTimeline } from '@/hooks/useTimeline';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';
import { DEFAULT_SETTINGS, type StarBloomSettings, useSettings } from '@/context/SettingsContext';
import { useDiagnostics } from '@/context/DiagnosticsContext';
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
import { isProjectPhysicsSettled } from '@/components/canvas/physicsControl';
import type { VideoCapabilitiesResponse } from '@/pages/api/video/capabilities.api';
import type { ActiveCommitOverlayInfo, StageCompositeContext } from '@/lib/videoOverlays';
import type { VideoRenderSpec } from '../../server/videoSpec.mjs';
import {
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
const PROJECT_DURATION_CAP_SEC = 90;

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
  const { settings, surfaceMode, updateMultiple } = useSettings();
  const { isInitialComplete } = useDiagnostics();

  // Git ref & Timeline slice inherited from /timeline session state or spec
  const [ref, setRef] = useState<string>('HEAD');
  const [inheritedRange, setInheritedRange] = useState<TimelineRangeState>(() => ({ ...EMPTY_TIMELINE_RANGE }));
  const [inheritedFilter, setInheritedFilter] = useState<TimelineFilter>({ author: null, query: '' });

  // Headless automation & URL spec state
  const [isHeadless, setIsHeadless] = useState(false);
  const [specLoaded, setSpecLoaded] = useState(true);
  const [durationOverrideSec, setDurationOverrideSec] = useState<number | null>(null);
  const [renderResult, setRenderResult] = useState<{
    done: boolean;
    jobId: string | null;
    downloadUrl: string | null;
    error: string | null;
  }>({ done: false, jobId: null, downloadUrl: null, error: null });

  // Video studio source & specs
  const [source, setSource] = useState<VideoSource>('timeline');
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
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);

    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const headlessParam = (router.query['headless'] as string | undefined) ?? search?.get('headless') ?? undefined;
    if (headlessParam === '1' || headlessParam === 'true') {
      setIsHeadless(true);
    }

    const qSource = (router.query['source'] as string | undefined) ?? search?.get('source') ?? undefined;
    if (qSource === 'project' || qSource === 'timeline') setSource(qSource);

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

    if (!specId) {
      setSpecLoaded(true);
      try {
        const raw = sessionStorage.getItem(TIMELINE_STATE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { range?: TimelineRangeState; filter?: TimelineFilter };
        if (parsed.range) setInheritedRange(parsed.range);
        if (parsed.filter) setInheritedFilter(parsed.filter);
      } catch {
        // Ignore malformed session data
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
        setRef(spec.ref === 'WORKTREE' ? 'HEAD' : spec.ref || 'HEAD');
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
              visible: hudEntry !== false,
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

  // Project scan & live Timeline scan data for Top Tech Stack HUD
  const [projectScan, setProjectScan] = useState<Record<string, TechConfig> | null>(null);
  const [timelineScan, setTimelineScan] = useState<Record<string, TechConfig> | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/git/scan?ref=${encodeURIComponent(ref)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { scan?: Record<string, TechConfig> } | null) => {
        if (!cancelled && data?.scan) setProjectScan(data.scan);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ref]);

  useStarBloomEvent<Record<string, TechConfig>>('starbloom:scandata', (scan) => {
    if (scan) setProjectScan(scan);
  });

  useStarBloomEvent<TimelineScanDetail>('starbloom:timelinescan', (detail) => {
    if (detail?.status === 'ready' && detail.scan) {
      setTimelineScan(detail.scan);
    }
  });

  const projectTechStack = useMemo(() => computeTechStackStats(projectScan), [projectScan]);
  const timelineTechStack = useMemo(() => computeTechStackStats(timelineScan), [timelineScan]);

  // Frame 0 / Render Timeline cursor state (strictly static until Render Video)
  const [hasStartedRender, setHasStartedRender] = useState(false);
  const [preparingBaseline, setPreparingBaseline] = useState(false);
  const [renderSec, setRenderSec] = useState(0);
  const [activeBucketIndex, setActiveBucketIndex] = useState<number | null>(null);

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

  // Sync VideoCanvas with active source & preset
  useEffect(() => {
    emit('starbloom:videosource', { source, preset: projectPreset });
  }, [source, projectPreset]);

  const windowBaselineSha = filteredCommits[0]?.parents[0] ?? null;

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
      emit('starbloom:timelinecommit', { sha: '', emptyScene: true, resetHistory: true });
      return;
    }
    if (windowBaselineSha) {
      emit('starbloom:timelinecommit', {
        sha: windowBaselineSha,
        staticSnapshot: true,
        resetHistory: true,
        speed: 1,
      });
    } else {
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

  const pushToast = useCallback((message: string, variant: VideoToastItem['variant'] = 'info') => {
    const id = `toast-${++toastSeqRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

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

  const handleUpdateLayer = useCallback((id: string, patch: Partial<VideoStageLayer>) => {
    setLayers((prev) =>
      prev.map((layer) => {
        if (layer.id !== id) return layer;
        const merged = { ...layer, ...patch } as VideoStageLayer;
        const clamped = clampStageRect(merged, 4, 4);
        return { ...merged, ...clamped };
      }),
    );
  }, []);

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
    const offset = ((n - 1) * 4) % 24;
    const clamped = clampStageRect({ x: 5 + offset, y: 8 + offset, width: 28, height: 10 }, 10, 6);
    const nextLayer: VideoStageLayer = {
      id,
      kind: 'text',
      ...clamped,
      fontSize: 22,
      fontFamily: 'Inter, -apple-system, sans-serif',
      bold: true,
      italic: false,
      underline: false,
      textAlign: 'left',
      color: surfaceMode === 'light' ? '#0f172a' : '#f8fafc',
      opacity: 100,
      visible: true,
      text: 'Architecture Highlights',
    };
    setLayers((prev) => [...prev, nextLayer]);
    setSelectedId(id);
    pushToast('Text block added', 'success');
  }, [surfaceMode, pushToast]);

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
    setLayers((prev) => [...prev, nextLayer]);
    setSelectedId(id);
    pushToast('StarBloom logo added', 'success');
  }, [pushToast]);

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
      setLayers((prev) => [...prev, nextLayer]);
      setSelectedId(id);
      pushToast(`Logo "${label}" added`, 'success');
    },
    [pushToast],
  );

  const handleToggleHud = useCallback(
    (hudType: StageHudType) => {
      const hudNames: Record<StageHudType, string> = {
        date: 'Date & Commit HUD',
        contrib: 'Top Contributors HUD',
        tech: 'Top Tech Stack HUD',
      };
      setLayers((prev) =>
        prev.map((layer) => {
          if (layer.kind !== 'hud' || layer.hudType !== hudType) return layer;
          const nextVisible = !layer.visible;
          if (!nextVisible && selectedId === layer.id) {
            setSelectedId(null);
          } else if (nextVisible) {
            setSelectedId(layer.id);
          }
          pushToast(`${hudNames[hudType]} ${nextVisible ? 'shown' : 'hidden'}`, 'info');
          return { ...layer, visible: nextVisible };
        }),
      );
    },
    [selectedId, pushToast],
  );

  const handleDeleteOrHideLayer = useCallback(
    (layer: VideoStageLayer) => {
      if (layer.kind === 'hud') {
        const names: Record<StageHudType, string> = {
          date: 'Date & Commit HUD',
          contrib: 'Top Contributors HUD',
          tech: 'Top Tech Stack HUD',
        };
        setLayers((prev) => prev.map((l) => (l.id === layer.id ? { ...l, visible: false } : l)));
        setSelectedId(null);
        pushToast(`${names[layer.hudType]} hidden`, 'info');
      } else {
        const label = layer.kind === 'logo' ? 'Logo removed' : 'Text removed';
        setLayers((prev) => prev.filter((l) => l.id !== layer.id));
        setSelectedId(null);
        pushToast(label, 'info');
      }
    },
    [pushToast],
  );

  // Refs for frame compositor
  const layersRef = useRef(layers);
  layersRef.current = layers;

  const activeRenderingCommit =
    activeBucketIndex !== null ? (schedule.buckets[activeBucketIndex]?.commit ?? null) : null;
  const hudCommit = activeRenderingCommit ?? preWindowBaselineCommit ?? filteredCommits[0] ?? null;

  const activeCommitOverlay: ActiveCommitOverlayInfo | null = useMemo(
    () =>
      hudCommit
        ? {
            date: hudCommit.date,
            shortSha: hudCommit.shortSha,
            authorName: hudCommit.authorName,
            message: hudCommit.message,
          }
        : null,
    [hudCommit],
  );

  const isFrameExactRenderingRef = useRef(false);
  const stageContextRef = useRef<StageCompositeContext>({
    surfaceMode,
    activeCommit: activeCommitOverlay,
    contributors: activeContributors,
    techStack: activeTechStack,
  });
  stageContextRef.current.surfaceMode = surfaceMode;
  if (!isFrameExactRenderingRef.current) {
    stageContextRef.current = {
      surfaceMode,
      activeCommit: activeCommitOverlay,
      contributors: activeContributors,
      techStack: activeTechStack,
    };
  }

  // Recorder & Frame-exact offline renderer
  const {
    isRecording,
    isProcessing,
    renderProgress,
    startRecording,
    stopRecording,
    startFrameExactRender,
    cancelRender,
  } = useVideoRecorder();

  const outroTailSec =
    source === 'timeline' ? Math.max(AVATAR_IDLE_FADE_TOTAL_SEC, settings.timelineBeamDuration ?? 0) + 1 : 0;

  const hasExplicitProjectDuration = durationOverrideSec !== null;
  const totalDurationSec =
    source === 'project'
      ? (durationOverrideSec ?? PROJECT_DURATION_CAP_SEC)
      : Math.max(1, schedule.durationSec || effectiveDurationSec) + outroTailSec;

  const handleRenderClick = useCallback(async () => {
    if (isRecording || isProcessing) return;

    renderCancelledRef.current = false;
    setRenderResult({ done: false, jobId: null, downloadUrl: null, error: null });
    setSelectedId(null);
    setHasStartedRender(true);
    setRenderSec(0);

    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `starbloom-${source}-${dateStr}.${capabilities.hasFfmpeg ? format : 'webm'}`;

    if (capabilities.hasFfmpeg) {
      pushToast(`Rendering ${resolution.toUpperCase()} @ ${fps}fps (${source})…`, 'success');
      if (source === 'timeline') {
        emit('starbloom:timelineplay', { playing: true });
      }

      let lastEmittedBucketIdx = -1;
      isFrameExactRenderingRef.current = true;

      try {
        const ok = await startFrameExactRender({
          fps,
          format,
          resolution,
          durationSec: totalDurationSec,
          explicitDuration: source === 'project' ? hasExplicitProjectDuration : undefined,
          stopWhenSettled:
            source === 'project' && !hasExplicitProjectDuration ? () => isProjectPhysicsSettled() : undefined,
          settledTailSec: 2.5,
          fileName: filename,
          suppressDownload: isHeadless,
          getStageLayers: () => layersRef.current,
          getStageContext: () => stageContextRef.current,
          onStepFrame: async (frame, totalFrames, dtSec) => {
            const currentSec = frame * dtSec;
            setRenderSec(currentSec);

            if (source === 'project') {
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
                  authorName: c.authorName,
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
                upcomingAuthors,
                minBeamDurationSec,
                baselineSha: bucketIdx === 0 ? windowBaselineSha : undefined,
                resetHistory: bucketIdx === 0 ? true : undefined,
                speed: 1,
              });
              const commitScan = await readyPromise;
              if (commitScan !== null) {
                const bucketTechStack = computeTechStackStats(commitScan);
                stageContextRef.current = {
                  ...stageContextRef.current,
                  techStack: bucketTechStack,
                };
                setTimelineScan(commitScan);
              }
            }
          },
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
        setHasStartedRender(false);
        setRenderSec(0);
      }
      return;
    }

    // Fallback when FFmpeg is not installed: realtime MediaRecorder (non frame-exact) + warning toast
    pushToast('FFmpeg not found — recording in realtime WebM (not frame-exact)', 'warning');
    if (source === 'timeline' && schedule.buckets[0]) {
      const first = schedule.buckets[0];
      setActiveBucketIndex(0);
      emit('starbloom:timelineplay', { playing: true });
      emit('starbloom:timelinecommit', {
        sha: first.commit.sha,
        nextSha: schedule.buckets[1]?.commit.sha,
        authorName: first.commit.authorName,
        authorEmail: first.commit.authorEmail,
        baselineSha: windowBaselineSha,
        resetHistory: true,
        speed: 1,
      });
    }
    startRecording({
      fps,
      format: 'webm',
      resolution,
      fileName: filename,
      adaptivePerformance: false,
      getStageLayers: () => layersRef.current,
      getStageContext: () => stageContextRef.current,
    });
  }, [
    isRecording,
    isProcessing,
    source,
    capabilities.hasFfmpeg,
    format,
    resolution,
    fps,
    totalDurationSec,
    hasExplicitProjectDuration,
    startFrameExactRender,
    projectPreset,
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
    setHasStartedRender(false);
    setRenderSec(0);
    pushToast('Render cancelled', 'info');
  }, [cancelRender, stopRecording, pushToast]);

  const isLocked = isRecording || isProcessing;
  const isTimelineDisabled = source === 'timeline' && !timelineLoading && (!isGit || filteredCommits.length === 0);
  const isPreparingInitialFrame =
    !specLoaded ||
    (source === 'timeline' && !hasStartedRender && (timelineLoading || preparingBaseline)) ||
    (source === 'project' && !hasStartedRender && !isInitialComplete);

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
      (source === 'project' && !hasStartedRender && !isInitialComplete)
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
    hasStartedRender,
    timelineLoading,
    preparingBaseline,
    isInitialComplete,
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
          setHasStartedRender(false);
          setRenderSec(0);
          pushToast(`Source: ${next === 'project' ? 'Project' : 'Timeline'}`, 'info');
        }}
        projectPreset={projectPreset}
        onProjectPresetChange={setProjectPreset}
        onAddText={handleAddText}
        onAddBrandLogo={handleAddBrandLogo}
        onUploadLogoDataUrl={handleUploadLogoDataUrl}
        hudVisibility={hudVisibility}
        onToggleHud={handleToggleHud}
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
            <span>{preparingBaseline ? 'Preparing first frame…' : 'Loading Timeline…'}</span>
          </div>
        </div>
      )}

      {isTimelineDisabled && (
        <div
          data-testid='video-nogit-banner'
          className='fixed top-[104px] left-1/2 z-[40] -translate-x-1/2 rounded-lg border border-amber-400/35 bg-slate-950/90 px-4 py-2 text-xs text-amber-200 shadow-xl backdrop-blur-md'>
          Git history unavailable here — switch source to <strong>Project</strong> to record the project starbloom.
        </div>
      )}

      <VideoScrubberBar
        progressValue={renderSec}
        maxValue={totalDurationSec}
        currentTimeLabel={formatTimecode(renderSec)}
        totalTimeLabel={
          source === 'project' && durationOverrideSec === null ? 'Auto (Settled)' : formatTimecode(totalDurationSec)
        }
        isRendering={isRecording}
        isProcessing={isProcessing}
        renderProgress={renderProgress}
        onRenderClick={handleRenderClick}
        onCancelRender={handleCancelRender}
        disabled={isTimelineDisabled}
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
