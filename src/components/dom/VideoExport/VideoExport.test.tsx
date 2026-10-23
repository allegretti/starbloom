import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RecordingHud, formatDuration } from './RecordingHud';
import { VideoExportModal } from './VideoExportModal';

describe('formatDuration', () => {
  it('formats seconds into mm:ss correctly', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(5)).toBe('00:05');
    expect(formatDuration(59)).toBe('00:59');
    expect(formatDuration(60)).toBe('01:00');
    expect(formatDuration(75)).toBe('01:15');
    expect(formatDuration(3600)).toBe('60:00');
  });
});

describe('RecordingHud', () => {
  it('renders recording hud with time, fps badge, and stop button', () => {
    const handleStop = vi.fn();
    render(<RecordingHud durationSec={12} fps={60} onStop={handleStop} />);

    expect(screen.getByTestId('recording-hud')).toBeDefined();
    expect(screen.getByTestId('recording-timer').textContent).toBe('REC 00:12');
    expect(screen.getByText('60 FPS')).toBeDefined();

    const stopBtn = screen.getByTestId('stop-recording-button');
    fireEvent.click(stopBtn);
    expect(handleStop).toHaveBeenCalledTimes(1);
  });
});

describe('VideoExportModal', () => {
  it('returns null when not open', () => {
    const { container } = render(<VideoExportModal isOpen={false} onClose={vi.fn()} onStart={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders modal options and controls when open', () => {
    const handleClose = vi.fn();
    const handleStart = vi.fn();

    render(<VideoExportModal isOpen={true} onClose={handleClose} onStart={handleStart} />);

    expect(screen.getByTestId('video-export-dialog')).toBeDefined();
    expect(screen.getByText('Export Scene Video')).toBeDefined();
    expect(screen.getByTestId('format-mp4-button')).toBeDefined();
    expect(screen.getByTestId('format-webm-button')).toBeDefined();
    expect(screen.getByTestId('fps-60-button')).toBeDefined();
    expect(screen.getByTestId('fps-30-button')).toBeDefined();
  });

  it('allows switching format and fps before starting', () => {
    const handleClose = vi.fn();
    const handleStart = vi.fn();

    render(<VideoExportModal isOpen={true} onClose={handleClose} onStart={handleStart} />);

    // Switch to WebM and 30 FPS
    fireEvent.click(screen.getByTestId('format-webm-button'));
    fireEvent.click(screen.getByTestId('fps-30-button'));

    // Click Start Recording
    fireEvent.click(screen.getByTestId('confirm-start-record-button'));

    expect(handleStart).toHaveBeenCalledWith({
      format: 'webm',
      fps: 30,
    });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('defaults to MP4 at 60 FPS', () => {
    const handleClose = vi.fn();
    const handleStart = vi.fn();

    render(<VideoExportModal isOpen={true} onClose={handleClose} onStart={handleStart} />);

    fireEvent.click(screen.getByTestId('confirm-start-record-button'));

    expect(handleStart).toHaveBeenCalledWith({
      format: 'mp4',
      fps: 60,
    });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape key press or close button click', () => {
    const handleClose = vi.fn();
    render(<VideoExportModal isOpen={true} onClose={handleClose} onStart={vi.fn()} />);

    fireEvent.click(screen.getByTestId('close-modal-button'));
    expect(handleClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(2);
  });
});
