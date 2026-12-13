import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import VideoPage from '@/pages/video';
import { I18nProvider } from '@/i18n/I18nContext';
import type { TimelineCommit } from '@/lib/timelineTypes';

const mockPush = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/video',
    query: {},
    push: mockPush,
  }),
}));

vi.mock('@/components/canvas/VideoCanvas', () => ({
  default: () => <div data-testid='mock-video-canvas' />,
}));

const mockCommits: TimelineCommit[] = [
  {
    sha: '1111111111111111111111111111111111111111',
    shortSha: '1111111',
    message: 'Initial commit',
    authorName: 'Alice Dev',
    authorEmail: 'alice@example.com',
    date: '2026-01-01T12:00:00Z',
    parents: [],
  },
  {
    sha: '2222222222222222222222222222222222222222',
    shortSha: '2222222',
    message: 'Feature commit',
    authorName: 'Bob Builder',
    authorEmail: 'bob@example.com',
    date: '2026-01-02T12:00:00Z',
    parents: ['1111111111111111111111111111111111111111'],
  },
];

let mockIsGit = true;
let mockLoading = false;

vi.mock('@/hooks/useTimeline', () => ({
  useTimeline: () => ({
    commits: mockCommits,
    loading: mockLoading,
    isGit: mockIsGit,
  }),
  useTimelinePlayback: () => ({
    index: 0,
    setIndex: vi.fn(),
    isPlaying: false,
    setIsPlaying: vi.fn(),
    speed: 1,
    setSpeed: vi.fn(),
  }),
}));

const mockStartRecording = vi.fn().mockReturnValue(true);
const mockStopRecording = vi.fn();
const mockStartFrameExactRender = vi.fn().mockResolvedValue(true);
const mockCancelRender = vi.fn();

vi.mock('@/hooks/useVideoRecorder', () => ({
  useVideoRecorder: () => ({
    isRecording: false,
    isProcessing: false,
    isFrameExact: true,
    renderProgress: null,
    durationSec: 0,
    startRecording: mockStartRecording,
    stopRecording: mockStopRecording,
    startFrameExactRender: mockStartFrameExactRender,
    cancelRender: mockCancelRender,
  }),
}));

describe('VideoPage Studio (/video)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsGit = true;
    mockLoading = false;
    sessionStorage.clear();

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              scan: {
                react: { icon: 'react', color: '#61dafb', label: 'react', kind: 'dep' },
              },
            }),
        });
      }
      return Promise.reject(new Error('Unknown url'));
    }) as typeof fetch;
  });

  it('renders the compact macOS Preview toolbar, WYSIWYG Stage HUDs, and Render Video button', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByRole('toolbar', { name: /video studio toolbar/i })).toBeDefined();
    expect(screen.getByTestId('video-stage-editor')).toBeDefined();
    expect(screen.getByTestId('stage-layer-hud-date')).toBeDefined();
    expect(screen.getByTestId('stage-layer-hud-contrib')).toBeDefined();
    expect(screen.getByTestId('stage-layer-hud-tech')).toBeDefined();
    expect(screen.getAllByText(/Alice Dev/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('stage-layer-hud-tech').textContent).toContain('React');

    const renderBtn = screen.getByTestId('video-render-btn');
    expect(renderBtn.textContent).toContain('Render Video');
    expect(renderBtn.className).toContain('from-pink-500');
    expect(renderBtn.className).toContain('text-white');
  });

  it('allows switching between Timeline and Project sources (showing preset only for Project)', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.queryByTestId('project-preset-select')).toBeNull();
    fireEvent.click(screen.getByTestId('source-project-btn'));
    expect(screen.getByTestId('project-preset-select')).toBeDefined();
  });

  it('adds text & boxless logo overlays and deletes them with Backspace + floating toast', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();
    expect(screen.getByTestId('resize-handle-nw')).toBeDefined();
    expect(screen.getByTestId('resize-handle-se')).toBeDefined();

    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();
    expect(screen.getByText(/Text removed/i)).toBeDefined();

    fireEvent.click(screen.getByTestId('toolbar-add-logo'));
    fireEvent.click(screen.getByTestId('insert-brand-logo-btn'));
    expect(screen.getByTestId('stage-layer-logo-2')).toBeDefined();
  });

  it('toggles Stage HUD visibility from toolbar switches and opens Aa typography popover', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const techSwitch = screen.getByTestId('hud-switch-tech');
    fireEvent.click(techSwitch);
    expect(screen.queryByTestId('stage-layer-hud-tech')).toBeNull();

    // Re-enable and verify Aa typography + opacity popovers open
    fireEvent.click(techSwitch);
    expect(screen.getByTestId('stage-layer-hud-tech')).toBeDefined();

    fireEvent.click(screen.getByTestId('toolbar-font-trigger'));
    expect(screen.getByLabelText('Font Family')).toBeDefined();
    expect(screen.getByLabelText('Bold')).toBeDefined();
    expect(screen.getByLabelText(/Align Center/i)).toBeDefined();

    fireEvent.click(screen.getByTestId('toolbar-opacity-trigger'));
    expect(screen.getByLabelText('Opacity slider')).toBeDefined();
  });

  it('runs deterministic frame-exact render when FFmpeg is available', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('video-render-btn'));
    });

    expect(mockStartFrameExactRender).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 60,
        format: 'mp4',
        resolution: '1080p',
      }),
    );
  });

  it('shows warning toast and falls back to realtime WebM when FFmpeg is unavailable', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: false, formats: ['webm'] }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error('Unknown url'));
    }) as typeof fetch;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('video-render-btn'));
    });

    expect(screen.getByText(/not frame-exact/i)).toBeDefined();
    expect(mockStartRecording).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 60,
        format: 'webm',
        adaptivePerformance: false,
      }),
    );
  });

  it('shows non-blocking switch-to-Project hint when Git history is missing', async () => {
    mockIsGit = false;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByTestId('video-nogit-banner')).toBeDefined();
    fireEvent.click(screen.getByTestId('source-project-btn'));
    expect(screen.queryByTestId('video-nogit-banner')).toBeNull();
  });
});
