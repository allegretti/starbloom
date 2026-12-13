import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GetStaticProps } from 'next';
import { useRouter } from 'next/router';
import type { TechConfig } from '@/config/techIcons';
import { useTimeline, useTimelinePlayback } from '@/hooks/useTimeline';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';
import { useSettings } from '@/context/SettingsContext';
import { EMPTY_TIMELINE_RANGE, sliceCommitsByRange, type TimelineRangeState } from '@/lib/timelineRange';
import { filterCommits, listAuthors, type TimelineFilter, type TimelineScanDetail } from '@/lib/timelineTypes';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import type { VideoCapabilitiesResponse } from '@/pages/api/video/capabilities.api';
import type { ActiveCommitOverlayInfo, StageCompositeContext } from '@/lib/videoOverlays';
import {
  clampStageRect,
  computeTechStackStats,
  createDefaultStageLayers,
  type ProjectCameraPreset,
  type StageHudType,
  type VideoSource,
  type VideoStageLayer,
} from '@/lib/videoStudioTypes';
import VideoCanvas from '@/components/canvas/VideoCanvas';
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
const PROJECT_DURATION_SEC = 15;

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function VideoPage() {
  const router = useRouter();
  const { surfaceMode } = useSettings();

  // Git ref & Timeline slice inherited from /timeline session state
  const [ref, setRef] = useState<string>('HEAD');
  const [inheritedRange, setInheritedRange] = useState<TimelineRangeState>(() => ({ ...EMPTY_TIMELINE_RANGE }));
  const [inheritedFilter, setInheritedFilter] = useState<TimelineFilter>({ author: null, query: '' });

  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(TIMELINE_STATE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { range?: TimelineRangeState; filter?: TimelineFilter };
      if (parsed.range) setInheritedRange(parsed.range);
      if (parsed.filter) setInheritedFilter(parsed.filter);
    } catch {
      // Ignore malformed session data
    }
  }, []);

  // Video studio source & specs
  const [source, setSource] = useState<VideoSource>('timeline');
  const [projectPreset, setProjectPreset] = useState<ProjectCameraPreset>('orbit');
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);
  const [resolution, setResolution] = useState<'1080p' | '4k'>('1080p');

  // Capabilities check (FFmpeg availability for MP4 + frame-exact assembly)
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
      .catch(() => undefined);
  }, []);

  // Timeline data (with inherited filter/range from Timeline tab)
  const { commits, loading: timelineLoading, isGit } = useTimeline(ref);
  const rangedCommits = useMemo(() => sliceCommitsByRange(commits, inheritedRange), [commits, inheritedRange]);
  const filteredCommits = useMemo(
    () => filterCommits(rangedCommits, inheritedFilter),
    [rangedCommits, inheritedFilter],
  );
  const contributors = useMemo(() => listAuthors(filteredCommits), [filteredCommits]);

  // Project scan data for Top Tech Stack HUD
  const [projectScan, setProjectScan] = useState<Record<string, TechConfig> | null>(null);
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

  const techStack = useMemo(() => computeTechStackStats(projectScan), [projectScan]);

  // Ready SHA tracking for Timeline playback
  const [readySha, setReadySha] = useState<string | null>(null);
  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = filteredCommits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, filteredCommits]);

  useStarBloomEvent<TimelineScanDetail>('starbloom:timelinescan', (detail) => {
    if (detail?.status === 'ready') setReadySha(detail.sha);
  });

  const { index, setIndex, isPlaying, setIsPlaying, speed } = useTimelinePlayback(
    filteredCommits.length,
    readyIndex,
    source === 'timeline',
  );

  // Project mode scrubber progress (0..PROJECT_DURATION_SEC)
  const [projectSec, setProjectSec] = useState(0);
  const [projectPlaying, setProjectPlaying] = useState(false);

  // Sync VideoCanvas with active source & preset
  useEffect(() => {
    emit('starbloom:videosource', { source, preset: projectPreset });
  }, [source, projectPreset]);

  useEffect(() => {
    if (source === 'timeline') {
      emit('starbloom:timelineplay', { playing: isPlaying });
    } else {
      emit('starbloom:videoprojectplay', { playing: projectPlaying });
    }
  }, [source, isPlaying, projectPlaying]);

  const activeCommit = filteredCommits[index] ?? null;

  useEffect(() => {
    if (source === 'timeline' && activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        nextSha: filteredCommits[index + 1]?.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  }, [source, activeCommit, filteredCommits, index, speed]);

  useStarBloomEvent('starbloom:timelinerequest', () => {
    if (source === 'timeline' && activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        nextSha: filteredCommits[index + 1]?.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  });

  // Project preview loop timer
  useEffect(() => {
    if (source !== 'project' || !projectPlaying) return;
    const timer = setInterval(() => {
      setProjectSec((prev) => {
        const next = (prev + 0.1) % PROJECT_DURATION_SEC;
        return Number(next.toFixed(1));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [source, projectPlaying]);

  // Freeform WYSIWYG Stage Layers & Stage HUDs (clamped strictly inside bounds)
  const [layers, setLayers] = useState<VideoStageLayer[]>(() => createDefaultStageLayers());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<VideoToastItem[]>([]);
  const toastSeqRef = useRef(0);
  const layerSeqRef = useRef(1);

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

  const activeCommitOverlay: ActiveCommitOverlayInfo | null = useMemo(
    () =>
      activeCommit
        ? {
            date: activeCommit.date,
            shortSha: activeCommit.shortSha,
            authorName: activeCommit.authorName,
            message: activeCommit.message,
          }
        : null,
    [activeCommit],
  );

  const stageContextRef = useRef<StageCompositeContext>({
    surfaceMode,
    activeCommit: activeCommitOverlay,
    contributors,
    techStack,
  });
  stageContextRef.current = {
    surfaceMode,
    activeCommit: activeCommitOverlay,
    contributors,
    techStack,
  };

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

  const timelineTotalSec = Math.max(10, Math.round(filteredCommits.length * 0.4));
  const timelineCurrentSec =
    filteredCommits.length > 1 ? Math.round((index / (filteredCommits.length - 1)) * timelineTotalSec) : 0;

  const handleRenderClick = useCallback(async () => {
    if (isRecording || isProcessing) return;

    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `starbloom-${source}-${dateStr}.${capabilities.hasFfmpeg ? format : 'webm'}`;

    if (capabilities.hasFfmpeg) {
      pushToast(`Rendering ${resolution.toUpperCase()} @ ${fps}fps (${source})…`, 'success');
      const durationSec = source === 'project' ? PROJECT_DURATION_SEC : timelineTotalSec;
      let lastEmittedIdx = -1;

      const ok = await startFrameExactRender({
        fps,
        format,
        resolution,
        durationSec,
        fileName: filename,
        getStageLayers: () => layersRef.current,
        getStageContext: () => stageContextRef.current,
        onStepFrame: (frame, totalFrames) => {
          const progress = totalFrames > 1 ? frame / (totalFrames - 1) : 1;
          if (source === 'project') {
            setProjectSec(Number((progress * PROJECT_DURATION_SEC).toFixed(1)));
            emit('starbloom:videoprojectcamera', { preset: projectPreset, progress });
          } else if (filteredCommits.length > 0) {
            const commitIdx = Math.min(filteredCommits.length - 1, Math.floor(progress * filteredCommits.length));
            if (commitIdx !== lastEmittedIdx) {
              lastEmittedIdx = commitIdx;
              const c = filteredCommits[commitIdx];
              if (c) {
                setIndex(commitIdx);
                stageContextRef.current = {
                  ...stageContextRef.current,
                  activeCommit: {
                    date: c.date,
                    shortSha: c.shortSha,
                    authorName: c.authorName,
                    message: c.message,
                  },
                };
                emit('starbloom:timelinecommit', {
                  sha: c.sha,
                  nextSha: filteredCommits[commitIdx + 1]?.sha,
                  authorName: c.authorName,
                  authorEmail: c.authorEmail,
                  speed,
                });
              }
            }
          }
        },
        onError: (msg) => {
          pushToast(`Render failed: ${msg}`, 'warning');
        },
      });

      if (ok) {
        pushToast('Video exported cleanly!', 'success');
      }
      return;
    }

    // Fallback when FFmpeg is not installed: realtime MediaRecorder (non frame-exact) + warning toast
    pushToast('FFmpeg not found — recording in realtime WebM (not frame-exact)', 'warning');
    if (source === 'timeline') {
      setIndex(0);
      setIsPlaying(true);
    } else {
      setProjectSec(0);
      setProjectPlaying(true);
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
    timelineTotalSec,
    startFrameExactRender,
    projectPreset,
    filteredCommits,
    setIndex,
    speed,
    pushToast,
    setIsPlaying,
    startRecording,
  ]);

  const handleTogglePlay = useCallback(() => {
    if (source === 'timeline') {
      setIsPlaying((prev) => !prev);
    } else {
      setProjectPlaying((prev) => !prev);
    }
  }, [source, setIsPlaying]);

  const handleScrub = useCallback(
    (val: number) => {
      if (source === 'timeline') {
        setIsPlaying(false);
        setIndex(Math.max(0, Math.min(filteredCommits.length - 1, Math.round(val))));
      } else {
        setProjectPlaying(false);
        const clampedSec = Math.max(0, Math.min(PROJECT_DURATION_SEC, val));
        setProjectSec(clampedSec);
        emit('starbloom:videoprojectcamera', {
          preset: projectPreset,
          progress: clampedSec / PROJECT_DURATION_SEC,
        });
      }
    },
    [source, setIsPlaying, setIndex, filteredCommits.length, projectPreset],
  );

  const handleCancelRender = useCallback(() => {
    cancelRender();
    stopRecording();
    setIsPlaying(false);
    setProjectPlaying(false);
    pushToast('Render cancelled', 'info');
  }, [cancelRender, stopRecording, setIsPlaying, pushToast]);

  const isTimelineDisabled = source === 'timeline' && !timelineLoading && (!isGit || filteredCommits.length === 0);

  return (
    <>
      <VideoToolbar
        source={source}
        onSourceChange={(next) => {
          setSource(next);
          setIsPlaying(false);
          setProjectPlaying(false);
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
        surfaceMode={surfaceMode}
      />

      <StageOverlayEditor
        layers={layers}
        selectedId={selectedId}
        onSelectLayer={setSelectedId}
        onUpdateLayer={handleUpdateLayer}
        onDeleteOrHideLayer={handleDeleteOrHideLayer}
        activeCommit={activeCommitOverlay}
        contributors={contributors}
        techStack={techStack}
        surfaceMode={surfaceMode}
      />

      {isTimelineDisabled && (
        <div
          data-testid='video-nogit-banner'
          className='fixed top-[104px] left-1/2 z-[40] -translate-x-1/2 rounded-lg border border-amber-400/35 bg-slate-950/90 px-4 py-2 text-xs text-amber-200 shadow-xl backdrop-blur-md'>
          Git history unavailable here — switch source to <strong>Project</strong> to record the project starbloom.
        </div>
      )}

      <VideoScrubberBar
        isPlaying={source === 'timeline' ? isPlaying : projectPlaying}
        onTogglePlay={handleTogglePlay}
        progressValue={source === 'timeline' ? index : projectSec}
        maxValue={source === 'timeline' ? Math.max(1, filteredCommits.length - 1) : PROJECT_DURATION_SEC}
        onScrub={handleScrub}
        currentTimeLabel={source === 'timeline' ? formatClock(timelineCurrentSec) : formatClock(projectSec)}
        totalTimeLabel={source === 'timeline' ? formatClock(timelineTotalSec) : formatClock(PROJECT_DURATION_SEC)}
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
