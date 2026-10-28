import React, { useEffect } from 'react';
import {
  HudOverlay,
  TourBadge,
  BeaconDot,
  WaypointInfo,
  WaypointLabel,
  WaypointDesc,
  DotsContainer,
  StepDot,
  ControlsGroup,
  HudButton,
} from './PresentationHud.style';
import type { TourWaypoint } from '@/components/canvas/PresentationMode';
import { useTranslation } from '@/i18n/I18nContext';

export interface PresentationHudProps {
  waypoint: TourWaypoint | null;
  index: number;
  total: number;
  isPaused: boolean;
  onTogglePause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onJump?: (index: number) => void;
  onClose: () => void;
}

export function PresentationHud({
  waypoint,
  index,
  total,
  isPaused,
  onTogglePause,
  onNext,
  onPrev,
  onJump,
  onClose,
}: PresentationHudProps) {
  const { t } = useTranslation();

  // Keyboard navigation for HUD: Space = pause/resume, ArrowRight = next, ArrowLeft = prev, Escape = stop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePause, onNext, onPrev, onClose]);

  const label = waypoint?.label || t('presentation.overview');
  const desc = waypoint?.description || t('presentation.navigating');

  return (
    <HudOverlay data-testid='presentation-hud' role='region' aria-label={t('presentation.regionAria')}>
      <TourBadge>
        <BeaconDot aria-hidden='true' />
        <svg
          width='14'
          height='14'
          viewBox='0 0 24 24'
          fill='none'
          stroke='#818cf8'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <path d='M23 7l-7 5 7 5V7z' />
          <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
        </svg>
      </TourBadge>

      <WaypointInfo>
        <WaypointLabel>
          <span>{label}</span>
          <span className='counter'>
            {index + 1} / {total}
          </span>
        </WaypointLabel>
        <WaypointDesc>{desc}</WaypointDesc>
      </WaypointInfo>

      {total > 1 && (
        <DotsContainer aria-label={t('presentation.stepIndicator')}>
          {Array.from({ length: total }).map((_, i) => (
            <StepDot
              key={`dot-${i}`}
              type='button'
              $active={i === index}
              onClick={() => onJump?.(i)}
              title={t('presentation.jump', { index: i + 1 })}
              aria-label={t('presentation.jump', { index: i + 1 })}
            />
          ))}
        </DotsContainer>
      )}

      <ControlsGroup>
        <HudButton
          type='button'
          onClick={onPrev}
          title={t('presentation.prevTitle')}
          aria-label={t('presentation.prev')}
        >
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <polyline points='15 18 9 12 15 6' />
          </svg>
        </HudButton>

        <HudButton
          type='button'
          $variant='primary'
          onClick={onTogglePause}
          title={isPaused ? t('presentation.resumeTitle') : t('presentation.pauseTitle')}
          aria-label={isPaused ? t('presentation.resume') : t('presentation.pause')}
          data-testid='presentation-pause-button'
        >
          {isPaused ? (
            <svg width='11' height='11' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <polygon points='5 3 19 12 5 21 5 3' />
            </svg>
          ) : (
            <svg width='11' height='11' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
              <rect x='6' y='4' width='4' height='16' />
              <rect x='14' y='4' width='4' height='16' />
            </svg>
          )}
        </HudButton>

        <HudButton
          type='button'
          onClick={onNext}
          title={t('presentation.nextTitle')}
          aria-label={t('presentation.next')}
        >
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <polyline points='9 18 15 12 9 6' />
          </svg>
        </HudButton>

        <HudButton
          type='button'
          $variant='danger'
          onClick={onClose}
          title={t('presentation.exitTitle')}
          aria-label={t('presentation.exit')}
          data-testid='presentation-close-button'
        >
          <svg
            width='11'
            height='11'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2.5'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <line x1='18' y1='6' x2='6' y2='18' />
            <line x1='6' y1='6' x2='18' y2='18' />
          </svg>
        </HudButton>
      </ControlsGroup>
    </HudOverlay>
  );
}

export default PresentationHud;
