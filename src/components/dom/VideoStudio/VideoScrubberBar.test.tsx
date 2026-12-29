import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VideoScrubberBar } from './VideoScrubberBar';
import { I18nProvider } from '@/i18n/I18nContext';

function renderBar(overrides: Partial<React.ComponentProps<typeof VideoScrubberBar>> = {}) {
  return render(
    <I18nProvider>
      <VideoScrubberBar
        progressValue={0}
        maxValue={100}
        currentTimeLabel='0:00'
        totalTimeLabel='0:10'
        isRendering={false}
        isProcessing={false}
        renderProgress={null}
        onRenderClick={vi.fn()}
        onCancelRender={vi.fn()}
        {...overrides}
      />
    </I18nProvider>,
  );
}

describe('VideoScrubberBar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders Render Video button without spinner when idle', () => {
    renderBar();

    const btn = screen.getByTestId('video-render-btn') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    expect(btn.textContent).toContain('Render Video');
    expect(screen.queryByTestId('video-encoding-spinner')).toBeNull();
    expect(screen.queryByTestId('video-encoding-dots')).toBeNull();
    expect(screen.queryByTestId('video-render-progress-bar')).toBeNull();
  });

  it('shows a bottom progress bar scaling 0-50% during frame rendering and 50-100% during encoding', () => {
    const { rerender } = renderBar({
      isRendering: true,
      renderProgress: { frame: 50, totalFrames: 100 },
    });

    expect((screen.getByTestId('video-render-progress-bar') as HTMLElement).style.width).toBe('25%');

    rerender(
      <I18nProvider>
        <VideoScrubberBar
          progressValue={100}
          maxValue={100}
          currentTimeLabel='0:10'
          totalTimeLabel='0:10'
          isRendering={true}
          isProcessing={false}
          renderProgress={{ frame: 100, totalFrames: 100 }}
          onRenderClick={vi.fn()}
          onCancelRender={vi.fn()}
        />
      </I18nProvider>,
    );
    expect((screen.getByTestId('video-render-progress-bar') as HTMLElement).style.width).toBe('50%');

    rerender(
      <I18nProvider>
        <VideoScrubberBar
          progressValue={100}
          maxValue={100}
          currentTimeLabel='0:10'
          totalTimeLabel='0:10'
          isRendering={false}
          isProcessing={true}
          renderProgress={null}
          encodeProgress={75}
          onRenderClick={vi.fn()}
          onCancelRender={vi.fn()}
        />
      </I18nProvider>,
    );
    expect((screen.getByTestId('video-render-progress-bar') as HTMLElement).style.width).toBe('75%');

    rerender(
      <I18nProvider>
        <VideoScrubberBar
          progressValue={100}
          maxValue={100}
          currentTimeLabel='0:10'
          totalTimeLabel='0:10'
          isRendering={false}
          isProcessing={true}
          renderProgress={null}
          encodeProgress={100}
          onRenderClick={vi.fn()}
          onCancelRender={vi.fn()}
        />
      </I18nProvider>,
    );
    expect((screen.getByTestId('video-render-progress-bar') as HTMLElement).style.width).toBe('100%');
  });

  it('shows a spinner and cycles ellipsis dots while encoding without shifting width', () => {
    vi.useFakeTimers();
    renderBar({ isProcessing: true });

    const btn = screen.getByTestId('video-render-btn') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByTestId('video-encoding-spinner')).toBeTruthy();

    const dots = screen.getByTestId('video-encoding-dots');
    expect(dots.textContent).toBe('.');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(dots.textContent).toBe('..');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(dots.textContent).toBe('...');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(dots.textContent).toBe('.');
  });
});
