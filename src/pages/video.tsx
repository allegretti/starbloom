import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GetStaticProps } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTimeline, useTimelinePlayback } from '@/hooks/useTimeline';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';
import { filterCommits, listAuthors, type TimelineScanDetail } from '@/lib/timelineTypes';
import TimelineTree from '@/components/canvas/TimelineTree';
import { RecordingHud } from '@/components/dom/VideoExport/RecordingHud';
import { VideoIcon, RefreshCwIcon } from '@/components/dom/NavIcons';
import { StudioPanel } from '@/components/dom/StudioPanel';
import { getPreviousPath } from '@/lib/navigationHistory';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';
import type { VideoCapabilitiesResponse } from '@/pages/api/video/capabilities.api';

interface PageProps {
  title: string;
}

export default function VideoPage() {
  const { t } = useTranslation();
  const router = useRouter();

  // Git & timeline state
  const [ref, setRef] = useState<string>('HEAD');
  useEffect(() => {
    const qRef = router.query['ref'] as string | undefined;
    if (qRef) setRef(qRef === 'WORKTREE' ? 'HEAD' : qRef);
  }, [router.query]);

  const handleClose = useCallback(() => {
    void router.push(getPreviousPath('/video'));
  }, [router]);

  const { commits, loading: timelineLoading, isGit } = useTimeline(ref);
  const authors = useMemo(() => listAuthors(commits), [commits]);
  const filteredCommits = useMemo(() => filterCommits(commits, { author: null, query: '' }), [commits]);

  // Video configuration state
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);
  const [resolution, setResolution] = useState<'1080p' | '4k'>('1080p');
  const [adaptivePerformance, setAdaptivePerformance] = useState(true);
  const [showTitleCard, setShowTitleCard] = useState(true);
  const [projectTitle, setProjectTitle] = useState('StarBloom');
  const [projectSubtitle, setProjectSubtitle] = useState('Living 3D Universe • Codebase Evolution');
  const [customLogo, setCustomLogo] = useState('');
  const [showAuthors, setShowAuthors] = useState(true);
  const [showDate, setShowDate] = useState(true);
  const [hasCopiedHint, setHasCopiedHint] = useState(false);

  // Intro title card visibility during render
  const [isIntroActive, setIsIntroActive] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Capabilities check (FFmpeg)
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
          if (!data.hasFfmpeg) {
            setFormat('webm');
          }
        }
      })
      .catch(() => undefined);
  }, []);

  // Set default project title from repository name or scan
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const seg = window.location.pathname.split('/')[1];
      const ignoredRoutes = new Set(['video', 'timeline', 'diagnostics', 'settings']);
      const detected = (seg && !ignoredRoutes.has(seg) ? seg : '') || document.title.replace(' — StarBloom', '');
      if (detected && !ignoredRoutes.has(detected) && detected !== 'StarBloom') {
        setProjectTitle(detected);
      }
    }
  }, []);

  const [readySha, setReadySha] = useState<string | null>(null);
  const readyIndex = useMemo(() => {
    if (!readySha) return null;
    const idx = filteredCommits.findIndex((c) => c.sha === readySha);
    return idx >= 0 ? idx : null;
  }, [readySha, filteredCommits]);

  useStarBloomEvent<TimelineScanDetail>('starbloom:timelinescan', (detail) => {
    if (detail?.status === 'ready') {
      setReadySha(detail.sha);
    }
  });

  // Playback engine
  const { index, setIndex, isPlaying, setIsPlaying, speed, setSpeed } = useTimelinePlayback(
    filteredCommits.length,
    readyIndex,
    true,
  );

  const activeCommit = filteredCommits[index] ?? null;

  // Broadcast current playback speed to the 3D canvas
  useEffect(() => {
    emit('starbloom:timelinespeed', { speed });
  }, [speed]);

  // Broadcast play/pause transitions so 3D timeline camera follow can resume on Play
  useEffect(() => {
    emit('starbloom:timelineplay', { playing: isPlaying });
  }, [isPlaying]);

  // Broadcast active commit to 3D canvas
  useEffect(() => {
    if (activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        nextSha: filteredCommits[index + 1]?.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  }, [activeCommit, filteredCommits, index, speed]);

  // Respond when canvas requests current commit
  useStarBloomEvent('starbloom:timelinerequest', () => {
    if (activeCommit) {
      emit('starbloom:timelinecommit', {
        sha: activeCommit.sha,
        nextSha: filteredCommits[index + 1]?.sha,
        authorName: activeCommit.authorName,
        authorEmail: activeCommit.authorEmail,
        speed,
      });
    }
  });

  // Video recording hook
  const { isRecording, isProcessing, durationSec, startRecording, stopRecording } = useVideoRecorder();

  // Auto-stop recording when playback reaches end of timeline
  useEffect(() => {
    if (isRecording && index >= filteredCommits.length - 1 && filteredCommits.length > 0) {
      const timer = setTimeout(() => {
        stopRecording();
        setIsPlaying(false);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isRecording, index, filteredCommits.length, stopRecording, setIsPlaying]);

  const oldestDate = filteredCommits[0]?.date ? filteredCommits[0].date.slice(0, 10) : '';
  const newestDate = filteredCommits[filteredCommits.length - 1]?.date
    ? filteredCommits[filteredCommits.length - 1]!.date.slice(0, 10)
    : '';

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) setCustomLogo(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const overlaysRef = useRef({
    isIntroActive,
    showTitleCard,
    projectTitle,
    projectSubtitle,
    customLogo,
    commitsCount: filteredCommits.length,
    dateRange: oldestDate && newestDate ? `${oldestDate} — ${newestDate}` : '',
    showDate,
    activeCommit,
    showAuthors,
    topAuthors: authors.slice(0, 3).map((a) => ({ name: a.name, count: a.count })),
  });

  useEffect(() => {
    overlaysRef.current = {
      isIntroActive,
      showTitleCard,
      projectTitle,
      projectSubtitle,
      customLogo,
      commitsCount: filteredCommits.length,
      dateRange: oldestDate && newestDate ? `${oldestDate} — ${newestDate}` : '',
      showDate,
      activeCommit,
      showAuthors,
      topAuthors: authors.slice(0, 3).map((a) => ({ name: a.name, count: a.count })),
    };
  }, [
    isIntroActive,
    showTitleCard,
    projectTitle,
    projectSubtitle,
    customLogo,
    filteredCommits.length,
    oldestDate,
    newestDate,
    showDate,
    activeCommit,
    showAuthors,
    authors,
  ]);

  const countTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const introTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRenderTimers = useCallback(() => {
    if (countTimerRef.current !== null) {
      clearInterval(countTimerRef.current);
      countTimerRef.current = null;
    }
    if (startTimerRef.current !== null) {
      clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    if (introTimerRef.current !== null) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearRenderTimers(), [clearRenderTimers]);

  // Execute rendering flow: Countdown -> Title Card (2s) -> Playback & Record -> Auto Stop
  const handleStartRender = useCallback(() => {
    if (isRecording || isProcessing) return;

    clearRenderTimers();
    // Reset playback to start
    setIndex(0);
    setIsPlaying(false);
    setCountdown(3);

    countTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          if (countTimerRef.current !== null) {
            clearInterval(countTimerRef.current);
            countTimerRef.current = null;
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    startTimerRef.current = setTimeout(() => {
      startTimerRef.current = null;
      // Start recording canvas
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const filename = `${projectTitle.toLowerCase().replace(/[^a-z0-9_-]/gi, '_')}-evolution-${dateStr}.${format}`;

      const started = startRecording({
        fps,
        format,
        resolution,
        fileName: filename,
        adaptivePerformance,
        getOverlays: () => overlaysRef.current,
      });

      if (!started) return;

      if (showTitleCard) {
        setIsIntroActive(true);
        introTimerRef.current = setTimeout(() => {
          introTimerRef.current = null;
          setIsIntroActive(false);
          setIsPlaying(true);
        }, 2200);
      } else {
        setIsPlaying(true);
      }
    }, 3000);
  }, [
    isRecording,
    isProcessing,
    clearRenderTimers,
    setIndex,
    setIsPlaying,
    projectTitle,
    format,
    resolution,
    startRecording,
    fps,
    adaptivePerformance,
    showTitleCard,
  ]);

  const handleStopRender = useCallback(() => {
    clearRenderTimers();
    stopRecording();
    setIsPlaying(false);
    setIsIntroActive(false);
    setCountdown(null);
  }, [clearRenderTimers, stopRecording, setIsPlaying]);

  const installCmd = capabilities.installCommand || 'brew install ffmpeg';

  const handleCopyFfmpegHint = () => {
    navigator.clipboard?.writeText(installCmd);
    setHasCopiedHint(true);
    setTimeout(() => setHasCopiedHint(false), 2000);
  };

  if (isGit === false) {
    return (
      <div className='absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center pointer-events-auto'>
        <div className='flex max-w-md flex-col items-center gap-4 rounded-2xl border border-white/10 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl'>
          <div className='flex h-12 w-12 items-center justify-center rounded-xl bg-pink-500/15 text-pink-400'>
            <VideoIcon size={24} />
          </div>
          <div className='flex flex-col gap-1.5'>
            <h2 className='text-lg font-semibold text-white'>{t('video.noGitTitle')}</h2>
            <p className='text-sm text-white/60 leading-relaxed'>{t('video.noGitDesc')}</p>
          </div>
          <Link href='/' passHref legacyBehavior>
            <a className='inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'>
              {t('timeline.backToProject')}
            </a>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className='pointer-events-none fixed inset-x-0 bottom-[44px] top-[60px] z-30 flex justify-end px-3 max-md:bottom-[40px] max-md:top-[56px] max-md:px-1.5'>
        <div className='pointer-events-none flex flex-1 items-end p-2 max-md:hidden'>
          <div className='inline-flex select-none items-center gap-2 rounded-full border border-white/10 bg-[var(--starbloom-bg,rgba(15,23,42,0.78))] px-3.5 py-1.5 text-xs font-medium text-white/80 shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-[14px]'>
            <span className='h-2 w-2 rounded-full bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.8)]' />
            <span>{t('nav.video')}</span>
            <span className='text-[0.7rem] text-white/45'>{t('settings.resizeHint')}</span>
          </div>
        </div>

        <StudioPanel
          storageKey='starbloom:video:panel-width'
          color='pink'
          defaultWidthRatio={0.42}
          dataTestId='video-panel'
          ariaLabel={t('video.studioTitle')}
          className='border border-white/[0.12] bg-[rgba(14,17,26,0.88)] text-[var(--starbloom-text,#f8fafc)] shadow-[-12px_0_44px_rgba(0,0,0,0.65)] backdrop-blur-[24px]'>
          <div className='flex flex-shrink-0 items-center justify-between border-b border-white/[0.08] bg-slate-900/60 px-5 py-3.5'>
            <div className='flex min-w-0 items-center gap-3'>
              <div className='flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-pink-500/30 bg-pink-500/[0.18] text-pink-400'>
                <VideoIcon size={18} />
              </div>
              <div className='min-w-0'>
                <h1 className='m-0 truncate text-base font-bold tracking-tight text-white'>{t('video.studioTitle')}</h1>
                <p className='m-0 truncate text-[0.74rem] text-slate-400'>{t('video.studioSubtitle')}</p>
              </div>
            </div>
            <button
              type='button'
              onClick={handleClose}
              aria-label={t('common.close')}
              title={t('common.close')}
              data-testid='video-close-button'
              className='group flex h-7 w-7 flex-shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition-all duration-150 hover:border-white/20 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-400'>
              <svg
                width='13'
                height='13'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.2'
                strokeLinecap='round'
                strokeLinejoin='round'>
                <line x1='18' y1='6' x2='6' y2='18' />
                <line x1='6' y1='6' x2='18' y2='18' />
              </svg>
            </button>
          </div>

          <div className='custom-scrollbar flex-1 overflow-y-auto px-4 py-4'>
            <div className='flex flex-col gap-5 text-[12.5px] text-slate-200'>
              {/* 1. Title Card & Branding */}
              <div className='flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5'>
                <div className='flex items-center justify-between'>
                  <span className='font-semibold text-slate-100 flex items-center gap-1.5'>
                    <span>🏷️</span> {t('video.titleCard')}
                  </span>
                  <label className='relative inline-flex items-center cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={showTitleCard}
                      onChange={(e) => setShowTitleCard(e.target.checked)}
                      className='sr-only peer'
                    />
                    <div className="w-8 h-4.5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-pink-500"></div>
                  </label>
                </div>

                {showTitleCard && (
                  <div className='flex flex-col gap-2 mt-1'>
                    <div className='flex flex-col gap-1'>
                      <label className='text-[11px] text-slate-400'>{t('video.projectTitle')}</label>
                      <input
                        type='text'
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder='StarBloom'
                        className='rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-white focus:border-pink-500/50 focus:outline-none'
                      />
                    </div>
                    <div className='flex flex-col gap-1'>
                      <label className='text-[11px] text-slate-400'>{t('video.projectSubtitle')}</label>
                      <input
                        type='text'
                        value={projectSubtitle}
                        onChange={(e) => setProjectSubtitle(e.target.value)}
                        placeholder='Software Evolution'
                        className='rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-white focus:border-pink-500/50 focus:outline-none'
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Custom Logo */}
              <div className='flex flex-col gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5'>
                <div className='flex items-center justify-between'>
                  <label className='font-semibold text-slate-100 flex items-center gap-1.5'>
                    <span>🏢</span> {t('video.customLogo')}
                  </label>
                  {customLogo && (
                    <button
                      type='button'
                      onClick={() => setCustomLogo('')}
                      className='text-[11px] text-pink-400 hover:text-pink-300 transition cursor-pointer'>
                      {t('video.clearLogo')}
                    </button>
                  )}
                </div>

                <div className='flex items-center gap-2'>
                  <input
                    type='text'
                    value={customLogo}
                    onChange={(e) => setCustomLogo(e.target.value)}
                    placeholder={t('video.customLogoPlaceholder')}
                    className='flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-white focus:border-pink-500/50 focus:outline-none'
                  />
                  <button
                    type='button'
                    onClick={() => fileInputRef.current?.click()}
                    className='flex-shrink-0 cursor-pointer rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/15 transition'
                    title={t('video.uploadLogo')}>
                    📁 {t('video.uploadLogo')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type='file'
                    accept='image/*'
                    className='hidden'
                    onChange={handleLogoFileUpload}
                  />
                </div>

                {customLogo && (
                  <div className='flex items-center gap-2 rounded-lg bg-white/5 p-2'>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={customLogo}
                      alt='Logo preview'
                      className='h-7 w-7 rounded object-contain bg-white/10 p-0.5'
                    />
                    <span className='truncate font-mono text-[10.5px] text-slate-300'>
                      {customLogo.slice(0, 35)}...
                    </span>
                  </div>
                )}

                <span className='text-[10.5px] text-emerald-400/80 flex items-center gap-1 mt-0.5'>
                  <span>✓</span> {t('video.watermarkFree')}
                </span>
              </div>

              {/* 3. Overlays */}
              <div className='flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5'>
                <span className='font-semibold text-slate-100 flex items-center gap-1.5'>
                  <span>🎛️</span> {t('video.overlays')}
                </span>
                <div className='flex items-center justify-between'>
                  <span className='text-xs text-slate-300'>{t('video.authorLeaderboard')}</span>
                  <label className='relative inline-flex items-center cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={showAuthors}
                      onChange={(e) => setShowAuthors(e.target.checked)}
                      className='sr-only peer'
                    />
                    <div className="w-8 h-4.5 bg-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-pink-500"></div>
                  </label>
                </div>
                <div className='flex items-center justify-between'>
                  <span className='text-xs text-slate-300'>{t('video.dateStamp')}</span>
                  <label className='relative inline-flex items-center cursor-pointer'>
                    <input
                      type='checkbox'
                      checked={showDate}
                      onChange={(e) => setShowDate(e.target.checked)}
                      className='sr-only peer'
                    />
                    <div className="w-8 h-4.5 bg-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-pink-500"></div>
                  </label>
                </div>
              </div>

              {/* 4. Format & FFmpeg */}
              <div className='flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5'>
                <div className='flex items-center justify-between'>
                  <span className='font-semibold text-slate-100 flex items-center gap-1.5'>
                    <span>⚙️</span> {t('video.quality')}
                  </span>
                  {capabilities.hasFfmpeg ? (
                    <span className='inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-400'>
                      <span>✓</span> {t('video.ffmpegReady')}
                    </span>
                  ) : (
                    <span className='inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-medium text-amber-300'>
                      <span>⚠</span> {t('video.ffmpegMissing')}
                    </span>
                  )}
                </div>

                {/* Format selection */}
                <div className='grid grid-cols-2 gap-1.5'>
                  <button
                    type='button'
                    onClick={() => setFormat('mp4')}
                    disabled={!capabilities.hasFfmpeg}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-lg border p-2 text-left transition',
                      format === 'mp4'
                        ? 'border-pink-500/60 bg-pink-500/15 text-white font-medium shadow-[0_0_12px_rgba(236,72,153,0.2)]'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10',
                      !capabilities.hasFfmpeg && 'opacity-40 cursor-not-allowed',
                    )}>
                    <span className='text-[12px] font-semibold'>MP4 (H.264)</span>
                    <span className='text-[10px] text-slate-400'>Keynote • PPT • LinkedIn</span>
                  </button>
                  <button
                    type='button'
                    onClick={() => setFormat('webm')}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-lg border p-2 text-left transition',
                      format === 'webm'
                        ? 'border-pink-500/60 bg-pink-500/15 text-white font-medium shadow-[0_0_12px_rgba(236,72,153,0.2)]'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10',
                    )}>
                    <span className='text-[12px] font-semibold'>WebM</span>
                    <span className='text-[10px] text-slate-400'>Web &amp; Browsers</span>
                  </button>
                </div>

                {!capabilities.hasFfmpeg && (
                  <div className='flex flex-col gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/5 p-2 text-[11px] text-amber-200/90 leading-relaxed'>
                    <span>{t('video.ffmpegInstallHint')}</span>
                    <div className='flex items-center justify-between rounded bg-black/40 px-2 py-1 font-mono text-[10.5px] text-emerald-400'>
                      <span>{installCmd}</span>
                      <button
                        type='button'
                        onClick={handleCopyFfmpegHint}
                        className='cursor-pointer text-slate-400 hover:text-white transition'>
                        {hasCopiedHint ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Framerate & Resolution */}
                <div className='flex items-center justify-between pt-1'>
                  <span className='text-xs text-slate-300'>{t('video.fps')}</span>
                  <div className='flex gap-1'>
                    <button
                      type='button'
                      onClick={() => setFps(60)}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs font-semibold transition',
                        fps === 60 ? 'bg-pink-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white',
                      )}>
                      60 FPS
                    </button>
                    <button
                      type='button'
                      onClick={() => setFps(30)}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs font-semibold transition',
                        fps === 30 ? 'bg-pink-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white',
                      )}>
                      30 FPS
                    </button>
                  </div>
                </div>

                <div className='flex items-center justify-between'>
                  <span className='text-xs text-slate-300'>{t('video.resolution')}</span>
                  <div className='flex gap-1'>
                    <button
                      type='button'
                      onClick={() => setResolution('1080p')}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs font-semibold transition',
                        resolution === '1080p'
                          ? 'bg-pink-500 text-white'
                          : 'bg-white/5 text-slate-400 hover:text-white',
                      )}>
                      1080p
                    </button>
                    <button
                      type='button'
                      onClick={() => setResolution('4k')}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs font-semibold transition',
                        resolution === '4k' ? 'bg-pink-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white',
                      )}>
                      4K
                    </button>
                  </div>
                </div>

                {/* Adaptive 60 FPS Engine Toggle */}
                <div className='flex flex-col gap-1 border-t border-white/[0.06] pt-2'>
                  <div className='flex items-center justify-between'>
                    <div className='flex flex-col pr-2'>
                      <span className='text-xs font-medium text-slate-200 flex items-center gap-1'>
                        <span>⚡</span> {t('video.adaptiveMode')}
                      </span>
                      <span className='text-[10px] text-slate-400 leading-snug'>{t('video.adaptiveModeDesc')}</span>
                    </div>
                    <label className='relative inline-flex items-center cursor-pointer flex-shrink-0'>
                      <input
                        type='checkbox'
                        aria-label={t('video.adaptiveMode')}
                        checked={adaptivePerformance}
                        onChange={(e) => setAdaptivePerformance(e.target.checked)}
                        className='sr-only peer'
                      />
                      <div className="w-8 h-4.5 bg-white/10 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-pink-500"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* 5. Speed controls */}
              <div className='flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5'>
                <span className='font-semibold text-slate-100 flex items-center gap-1.5'>
                  <span>⏱️</span> Speed
                </span>
                <div className='flex gap-1'>
                  {([0.5, 1, 2, 5] as const).map((s) => (
                    <button
                      key={s}
                      type='button'
                      onClick={() => setSpeed(s)}
                      className={cn(
                        'rounded px-2 py-0.5 text-xs font-semibold transition',
                        speed === s ? 'bg-pink-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white',
                      )}>
                      {s}×
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sticky action footer — always reachable while the settings scroll */}
          <div className='flex flex-shrink-0 flex-col gap-2 border-t border-white/[0.08] bg-slate-900/70 px-4 py-3.5'>
            {!isRecording && !isProcessing ? (
              <button
                type='button'
                onClick={handleStartRender}
                disabled={timelineLoading || filteredCommits.length === 0}
                className='flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 py-3 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(236,72,153,0.35)] transition-all hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed'>
                <VideoIcon size={16} />
                <span>{t('video.startRender')}</span>
              </button>
            ) : isRecording ? (
              <button
                type='button'
                onClick={handleStopRender}
                className='flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(239,68,68,0.4)] transition-all hover:scale-[1.02] hover:bg-red-600 active:scale-[0.98]'>
                <span>⏹</span>
                <span>{t('video.stopRender')}</span>
              </button>
            ) : (
              <div className='flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-white'>
                <RefreshCwIcon size={14} className='animate-spin text-pink-400' />
                <span>{t('video.encoding')}</span>
              </div>
            )}
          </div>
        </StudioPanel>
      </div>

      {/* 2. Recording HUD Overlay */}
      {isRecording && <RecordingHud durationSec={durationSec} fps={fps} onStop={handleStopRender} />}

      {/* 3. Countdown Overlay */}
      {countdown !== null && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none animate-fade-in'>
          <div className='flex flex-col items-center gap-3'>
            <span className='font-mono text-7xl font-bold text-pink-400 drop-shadow-[0_0_24px_rgba(236,72,153,0.8)] animate-bounce'>
              {countdown}
            </span>
            <span className='text-sm font-medium text-white/80'>{t('video.replayNotice')}</span>
          </div>
        </div>
      )}

      {/* 4. Cinematic Title Card Banner Overlay */}
      {showTitleCard && (isIntroActive || (!isRecording && !isProcessing)) && (
        <div
          data-testid='video-title-card'
          className={cn(
            'fixed top-20 left-8 z-30 max-w-sm rounded-2xl border border-white/15 bg-slate-900/80 p-5 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-[20px] transition-all duration-500 pointer-events-none select-none',
            isIntroActive ? 'scale-105 opacity-100' : 'opacity-85 hover:opacity-100',
          )}>
          <div className='flex items-center gap-3'>
            {customLogo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={customLogo}
                alt='Custom Logo'
                className='h-10 w-10 flex-shrink-0 rounded-lg object-contain bg-white/5 p-1'
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className='flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-pink-500/20 text-pink-400 border border-pink-500/30'>
                <VideoIcon size={20} />
              </div>
            )}
            <div className='flex flex-col overflow-hidden'>
              <h2 className='text-base font-bold tracking-tight text-white truncate'>{projectTitle}</h2>
              <span className='text-xs text-slate-300/80 truncate'>{projectSubtitle}</span>
            </div>
          </div>
          {(oldestDate || filteredCommits.length > 0) && (
            <div className='mt-3 flex items-center justify-between border-t border-white/[0.08] pt-2 font-mono text-[11px] text-slate-400'>
              <span>{filteredCommits.length} commits</span>
              <span>
                {oldestDate} — {newestDate}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 5. Author Leaderboard Overlay */}
      {showAuthors && authors.length > 0 && (
        <div
          data-testid='video-authors-overlay'
          className='fixed bottom-24 left-8 z-30 flex flex-col gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-3 shadow-lg backdrop-blur-md pointer-events-none select-none max-w-xs'>
          <span className='font-mono text-[10.5px] font-semibold uppercase tracking-wider text-slate-400'>
            Top Contributors
          </span>
          <div className='flex flex-col gap-1'>
            {authors.slice(0, 3).map((author) => (
              <div key={author.name} className='flex items-center justify-between gap-3 text-xs'>
                <span className='truncate text-slate-200'>{author.name}</span>
                <span className='font-mono text-[11px] text-pink-400/90 font-semibold'>{author.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Active Commit Date Stamp Overlay */}
      {showDate && activeCommit && (
        <div
          data-testid='video-date-overlay'
          className='fixed bottom-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/15 bg-black/60 px-4 py-1.5 font-mono text-xs text-white shadow-xl backdrop-blur-md pointer-events-none select-none'>
          <span className='h-2 w-2 rounded-full bg-emerald-400 animate-pulse' />
          <span>{activeCommit.date ? activeCommit.date.slice(0, 10) : ''}</span>
          <span className='text-slate-400'>•</span>
          <span className='text-slate-300'>{activeCommit.shortSha}</span>
          <span className='text-slate-400'>•</span>
          <span className='text-slate-300 truncate max-w-[200px]'>{activeCommit.authorName}</span>
        </div>
      )}
    </>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Video Studio — StarBloom' } };
};

VideoPage.canvas = () => <TimelineTree />;
