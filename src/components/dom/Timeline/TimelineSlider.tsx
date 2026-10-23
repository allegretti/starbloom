import React, { useEffect, useRef } from 'react';
import type { TimelineCommit } from '@/lib/timelineTypes';
import { TIMELINE_SPEEDS, type TimelineSpeed } from '@/hooks/useTimeline';
import {
  Dock,
  DockHeader,
  ShaChip,
  CommitMessage,
  Meta,
  ScanState,
  Controls,
  TransportButton,
  Range,
  SpeedSelect,
  RangeEnds,
} from './Timeline.style';

interface TimelineSliderProps {
  currentCommit: TimelineCommit | null;
  currentIndex: number;
  totalCount: number;
  scanStatus: 'loading' | 'ready' | 'error' | 'idle';
  isPlaying: boolean;
  speed: TimelineSpeed;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
  onSeek: (index: number) => void;
  onSpeedChange: (speed: TimelineSpeed) => void;
  oldestDate?: string;
  newestDate?: string;
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function TimelineSlider({
  currentCommit,
  currentIndex,
  totalCount,
  scanStatus,
  isPlaying,
  speed,
  onTogglePlay,
  onStep,
  onSeek,
  onSpeedChange,
  oldestDate,
  newestDate,
}: TimelineSliderProps) {
  const rangeRef = useRef<HTMLInputElement | null>(null);

  const max = Math.max(totalCount - 1, 0);
  const progressPercent = max > 0 ? `${(currentIndex / max) * 100}%` : '0%';

  // Update live CSS property for native range background fill
  useEffect(() => {
    if (rangeRef.current) {
      rangeRef.current.style.setProperty('--progress', progressPercent);
    }
  }, [progressPercent]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onStep(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onStep(1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onSeek(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        onSeek(max);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePlay, onStep, onSeek, max]);

  const statusLabel =
    scanStatus === 'loading'
      ? 'Scanning commit tree...'
      : scanStatus === 'ready'
        ? '3D Tree ready'
        : scanStatus === 'error'
          ? 'Scan failed'
          : 'Idle';

  return (
    <Dock aria-label='Timeline Playback Controls'>
      <DockHeader>
        <ScanState $state={scanStatus} title={statusLabel} aria-label={statusLabel} />
        {currentCommit ? (
          <>
            <ShaChip>{currentCommit.shortSha}</ShaChip>
            <CommitMessage title={currentCommit.message}>{currentCommit.message || 'Untitled commit'}</CommitMessage>
            <Meta>
              {currentCommit.authorName} · {formatDate(currentCommit.date)}
            </Meta>
          </>
        ) : (
          <CommitMessage>No commit selected</CommitMessage>
        )}
      </DockHeader>

      <Controls>
        <TransportButton
          type='button'
          onClick={() => onStep(-1)}
          disabled={currentIndex <= 0}
          title='Previous commit (←)'
          aria-label='Previous commit'
        >
          <svg width='13' height='13' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <polygon points='19,20 9,12 19,4' />
            <line x1='5' y1='4' x2='5' y2='20' stroke='currentColor' strokeWidth='3' />
          </svg>
        </TransportButton>

        <TransportButton
          type='button'
          $primary
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause playback (Space)' : 'Play timeline (Space)'}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <rect x='6' y='4' width='4' height='16' />
              <rect x='14' y='4' width='4' height='16' />
            </svg>
          ) : (
            <svg width='14' height='14' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <polygon points='6,4 20,12 6,20' />
            </svg>
          )}
        </TransportButton>

        <TransportButton
          type='button'
          onClick={() => onStep(1)}
          disabled={currentIndex >= max}
          title='Next commit (→)'
          aria-label='Next commit'
        >
          <svg width='13' height='13' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
            <polygon points='5,4 15,12 5,20' />
            <line x1='19' y1='4' x2='19' y2='20' stroke='currentColor' strokeWidth='3' />
          </svg>
        </TransportButton>

        <Range
          ref={rangeRef}
          min={0}
          max={max}
          value={currentIndex}
          onChange={(e) => onSeek(Number(e.target.value))}
          disabled={totalCount <= 1}
          aria-label='Timeline scrub slider'
          aria-valuetext={
            currentCommit
              ? `Commit ${currentIndex + 1} of ${totalCount}: ${currentCommit.message}`
              : `Commit ${currentIndex + 1} of ${totalCount}`
          }
        />

        <SpeedSelect
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value) as TimelineSpeed)}
          aria-label='Playback speed'
          title='Playback speed'
        >
          {TIMELINE_SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </SpeedSelect>
      </Controls>

      <RangeEnds aria-hidden='true'>
        <span>{formatDate(oldestDate)}</span>
        <span>
          Commit {totalCount > 0 ? currentIndex + 1 : 0} of {totalCount}
        </span>
        <span>{formatDate(newestDate)}</span>
      </RangeEnds>
    </Dock>
  );
}

export default TimelineSlider;
