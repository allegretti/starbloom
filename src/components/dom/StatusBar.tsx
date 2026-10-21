import React, { useEffect, useState } from 'react';
import {
  StatusBarWrapper,
  StatusLeft,
  StatusRight,
  MetricBadge,
  StatusDivider,
  PhysicsButton,
  PhysicsPip,
  ZoomGroup,
  ZoomButton,
  ZoomScrubber,
  PresetSelect,
  FitButton,
} from './StatusBar.style';
import { unfreezePhysics } from '@/components/canvas/physicsControl';

export interface GraphMetricsDetail {
  nodesCount: number;
  linksCount: number;
  isPhysicsFrozen: boolean;
  fitDistance: number;
}

export interface CameraDistanceDetail {
  distance: number;
}

export interface CameraZoomDetail {
  type: 'fit' | 'preset' | 'scrub' | 'step';
  value?: number;
}

export function StatusBar() {
  const [metrics, setMetrics] = useState<GraphMetricsDetail>({
    nodesCount: 0,
    linksCount: 0,
    isPhysicsFrozen: false,
    fitDistance: 25,
  });

  const [currentDistance, setCurrentDistance] = useState<number>(25);

  useEffect(() => {
    const handleMetrics = (event: Event) => {
      const detail = (event as CustomEvent<GraphMetricsDetail>).detail;
      if (detail) {
        setMetrics((prev) => ({
          ...prev,
          nodesCount: detail.nodesCount ?? prev.nodesCount,
          linksCount: detail.linksCount ?? prev.linksCount,
          isPhysicsFrozen: detail.isPhysicsFrozen ?? prev.isPhysicsFrozen,
          fitDistance: detail.fitDistance && detail.fitDistance > 0 ? detail.fitDistance : prev.fitDistance,
        }));
      }
    };

    const handleDistance = (event: Event) => {
      const detail = (event as CustomEvent<CameraDistanceDetail>).detail;
      if (detail?.distance) {
        setCurrentDistance(detail.distance);
      }
    };

    window.addEventListener('grove:graphmetrics', handleMetrics);
    window.addEventListener('grove:cameradistance', handleDistance);
    return () => {
      window.removeEventListener('grove:graphmetrics', handleMetrics);
      window.removeEventListener('grove:cameradistance', handleDistance);
    };
  }, []);

  // Keyboard navigation for zoom & fit: F = fit, + / = = zoom in, - / _ = zoom out
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleFit();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomStep(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomStep(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fitDist = metrics.fitDistance > 0 ? metrics.fitDistance : 25;
  const rawPercent = Math.round((fitDist / (currentDistance > 0 ? currentDistance : 25)) * 100);
  const zoomPercent = Math.max(12, Math.min(1000, rawPercent));

  const handleZoomStep = (direction: number) => {
    window.dispatchEvent(
      new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
        detail: { type: 'step', value: direction },
      }),
    );
  };

  const handleFit = () => {
    window.dispatchEvent(new CustomEvent('grove:fitcamera'));
    window.dispatchEvent(
      new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
        detail: { type: 'fit' },
      }),
    );
  };

  const handlePresetSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'fit') {
      handleFit();
    } else {
      const targetPercent = Number(val);
      if (!isNaN(targetPercent) && targetPercent > 0) {
        window.dispatchEvent(
          new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
            detail: { type: 'preset', value: targetPercent },
          }),
        );
      }
    }
  };

  const handleScrubberMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    let lastX = e.clientX;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - lastX;
      lastX = moveEvent.clientX;
      if (dx !== 0) {
        window.dispatchEvent(
          new CustomEvent<CameraZoomDetail>('grove:camerazoom', {
            detail: { type: 'scrub', value: dx },
          }),
        );
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleTogglePhysics = () => {
    unfreezePhysics();
  };

  return (
    <StatusBarWrapper
      data-testid='status-bar'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <StatusLeft>
        <MetricBadge title='Active visible nodes in the grove'>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='12' cy='12' r='3' />
            <circle cx='19' cy='5' r='2' />
            <circle cx='5' cy='19' r='2' />
            <path d='M10.4 10.4 6.4 17.6' />
            <path d='M13.6 13.6 17.6 6.4' />
          </svg>
          <strong>{metrics.nodesCount}</strong> nodes
        </MetricBadge>

        <MetricBadge title='Active connections in the grove'>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
            <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
          </svg>
          <strong>{metrics.linksCount}</strong> links
        </MetricBadge>

        <StatusDivider />

        <PhysicsButton
          type='button'
          onClick={handleTogglePhysics}
          title={
            metrics.isPhysicsFrozen
              ? 'Physics engine settled (frozen to save CPU). Click to re-agitate simulation.'
              : 'Physics engine actively computing repulsion and springs.'
          }
        >
          <PhysicsPip $active={!metrics.isPhysicsFrozen} />
          <span>{metrics.isPhysicsFrozen ? 'Physics Settled' : 'Physics Active'}</span>
        </PhysicsButton>
      </StatusLeft>

      <StatusRight>
        <ZoomGroup>
          <ZoomButton type='button' onClick={() => handleZoomStep(-1)} title='Zoom Out (-)' aria-label='Zoom Out'>
            <svg
              width='12'
              height='12'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.5'
              strokeLinecap='round'
              aria-hidden='true'
            >
              <line x1='5' y1='12' x2='19' y2='12' />
            </svg>
          </ZoomButton>

          <ZoomScrubber
            onMouseDown={handleScrubberMouseDown}
            title='Click & drag horizontally to scrub zoom'
            role='slider'
            aria-valuenow={zoomPercent}
            aria-label='Zoom percentage scrubber'
          >
            {zoomPercent}%
          </ZoomScrubber>

          <PresetSelect aria-label='Scale presets' value='' onChange={handlePresetSelect} title='Zoom Presets'>
            <option value='' disabled hidden>
              ▾
            </option>
            <option value='fit'>Fit Screen (F)</option>
            <option value='12'>12%</option>
            <option value='25'>25%</option>
            <option value='50'>50%</option>
            <option value='75'>75%</option>
            <option value='100'>100%</option>
            <option value='150'>150%</option>
            <option value='200'>200%</option>
            <option value='300'>300%</option>
            <option value='500'>500%</option>
            <option value='1000'>1000%</option>
          </PresetSelect>

          <ZoomButton type='button' onClick={() => handleZoomStep(1)} title='Zoom In (+)' aria-label='Zoom In'>
            <svg
              width='12'
              height='12'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.5'
              strokeLinecap='round'
              aria-hidden='true'
            >
              <line x1='12' y1='5' x2='12' y2='19' />
              <line x1='5' y1='12' x2='19' y2='12' />
            </svg>
          </ZoomButton>
        </ZoomGroup>

        <FitButton type='button' onClick={handleFit} title='Fit grove to screen (Shortcut: F)'>
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <path d='M8 3H5a2 2 0 0 0-2 2v3' />
            <path d='M21 8V5a2 2 0 0 0-2-2h-3' />
            <path d='M3 16v3a2 2 0 0 0 2 2h3' />
            <path d='M16 21h3a2 2 0 0 0 2-2v-3' />
          </svg>
          <span>Fit Screen</span>
        </FitButton>
      </StatusRight>
    </StatusBarWrapper>
  );
}

export default StatusBar;
