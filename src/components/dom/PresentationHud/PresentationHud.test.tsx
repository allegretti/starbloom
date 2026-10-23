import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PresentationHud from './PresentationHud';
import type { TourWaypoint } from '@/components/canvas/PresentationMode';

describe('PresentationHud', () => {
  const mockWaypoint: TourWaypoint = {
    id: 'deps',
    label: 'Dependencies',
    kind: 'dep',
    description: 'Production runtime packages & external modules',
    nodeId: 'deps',
  };

  it('renders waypoint label, description, and counter', () => {
    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={2}
        total={6}
        isPaused={false}
        onTogglePause={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId('presentation-hud')).toBeDefined();
    expect(screen.getByText('Dependencies')).toBeDefined();
    expect(screen.getByText('3 / 6')).toBeDefined();
    expect(screen.getByText('Production runtime packages & external modules')).toBeDefined();
  });

  it('calls onTogglePause when pause/resume button is clicked', () => {
    const pauseSpy = vi.fn();
    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={0}
        total={4}
        isPaused={false}
        onTogglePause={pauseSpy}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const pauseBtn = screen.getByTestId('presentation-pause-button');
    fireEvent.click(pauseBtn);
    expect(pauseSpy).toHaveBeenCalledTimes(1);
  });

  it('calls onNext and onPrev when navigation buttons are clicked', () => {
    const nextSpy = vi.fn();
    const prevSpy = vi.fn();
    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={1}
        total={4}
        isPaused={false}
        onTogglePause={vi.fn()}
        onNext={nextSpy}
        onPrev={prevSpy}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText('Next Cluster'));
    expect(nextSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Previous Cluster'));
    expect(prevSpy).toHaveBeenCalledTimes(1);
  });

  it('calls onJump when a step indicator dot is clicked', () => {
    const jumpSpy = vi.fn();
    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={0}
        total={3}
        isPaused={false}
        onTogglePause={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onJump={jumpSpy}
        onClose={vi.fn()}
      />,
    );

    const jumpDot = screen.getByLabelText('Jump to cluster 2');
    fireEvent.click(jumpDot);
    expect(jumpSpy).toHaveBeenCalledWith(1);
  });

  it('calls onClose when close button is clicked', () => {
    const closeSpy = vi.fn();
    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={0}
        total={4}
        isPaused={false}
        onTogglePause={vi.fn()}
        onNext={vi.fn()}
        onPrev={vi.fn()}
        onClose={closeSpy}
      />,
    );

    const closeBtn = screen.getByTestId('presentation-close-button');
    fireEvent.click(closeBtn);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('handles keyboard shortcuts (Space, ArrowRight, ArrowLeft, Escape)', () => {
    const pauseSpy = vi.fn();
    const nextSpy = vi.fn();
    const prevSpy = vi.fn();
    const closeSpy = vi.fn();

    render(
      <PresentationHud
        waypoint={mockWaypoint}
        index={0}
        total={4}
        isPaused={false}
        onTogglePause={pauseSpy}
        onNext={nextSpy}
        onPrev={prevSpy}
        onClose={closeSpy}
      />,
    );

    fireEvent.keyDown(window, { code: 'Space' });
    expect(pauseSpy).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(nextSpy).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(prevSpy).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
