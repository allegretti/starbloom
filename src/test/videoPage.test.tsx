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

// Mock TimelineTree canvas component
vi.mock('@/components/canvas/TimelineTree', () => ({
  default: () => <div data-testid='mock-timeline-tree' />,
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
    setIsPlaying: vi.fn(),
    speed: 1,
    setSpeed: vi.fn(),
  }),
}));

const mockStartRecording = vi.fn().mockReturnValue(true);
const mockStopRecording = vi.fn();

vi.mock('@/hooks/useVideoRecorder', () => ({
  useVideoRecorder: () => ({
    isRecording: false,
    isProcessing: false,
    durationSec: 0,
    startRecording: mockStartRecording,
    stopRecording: mockStopRecording,
  }),
}));

describe('VideoPage Studio (/video)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsGit = true;
    mockLoading = false;

    // Mock fetch for video capabilities
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      return Promise.reject(new Error('Unknown url'));
    }) as any;
  });

  it('renders the Video Studio sidebar and controls', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    // Header and section titles
    expect(screen.getByRole('complementary', { name: /video studio/i })).toBeDefined();
    expect(screen.getByText(/Title Card/i)).toBeDefined();
    expect(screen.getByText(/Custom Logo/i)).toBeDefined();
    expect(screen.getByText(/Video Overlays/i)).toBeDefined();
    expect(screen.getByText(/Quality & Resolution/i)).toBeDefined();
    expect(screen.getByText(/Render Video/i)).toBeDefined();
  });

  it('allows customizing title, subtitle and custom logo', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const titleInput = screen.getByPlaceholderText('Node Grove') as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: 'My Awesome Project' } });
    expect(titleInput.value).toBe('My Awesome Project');

    const subtitleInput = screen.getByPlaceholderText('Software Evolution') as HTMLInputElement;
    fireEvent.change(subtitleInput, { target: { value: 'From Genesis to Production' } });
    expect(subtitleInput.value).toBe('From Genesis to Production');

    const logoInput = screen.getByPlaceholderText(/e\.g\. \/logo\.svg/i) as HTMLInputElement;
    fireEvent.change(logoInput, { target: { value: 'https://company.org/logo.png' } });
    expect(logoInput.value).toBe('https://company.org/logo.png');
  });

  it('allows toggling framerate (FPS) and resolution options', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const fps30Btn = screen.getByRole('button', { name: '30 FPS' });
    const fps60Btn = screen.getByRole('button', { name: '60 FPS' });
    fireEvent.click(fps30Btn);
    expect(fps30Btn.className).toContain('bg-pink-500');

    fireEvent.click(fps60Btn);
    expect(fps60Btn.className).toContain('bg-pink-500');

    const res4kBtn = screen.getByRole('button', { name: '4K' });
    const res1080pBtn = screen.getByRole('button', { name: '1080p' });
    fireEvent.click(res4kBtn);
    expect(res4kBtn.className).toContain('bg-pink-500');

    fireEvent.click(res1080pBtn);
    expect(res1080pBtn.className).toContain('bg-pink-500');
  });

  it('renders author leaderboard and date overlays by default', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const authorsOverlay = screen.getByTestId('video-authors-overlay');
    expect(authorsOverlay).toBeDefined();
    expect(authorsOverlay.textContent).toContain('Alice Dev');
    expect(authorsOverlay.textContent).toContain('Bob Builder');
    expect(screen.getByTestId('video-date-overlay')).toBeDefined();
  });

  it('shows friendly brew hint badge when FFmpeg is not available', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: false, formats: ['webm'] }),
        });
      }
      return Promise.reject(new Error('Unknown url'));
    }) as any;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByText(/FFmpeg not detected/i)).toBeDefined();
    expect(screen.getByText(/brew install ffmpeg/i)).toBeDefined();
  });

  it('renders friendly empty state when outside of a git repository', async () => {
    mockIsGit = false;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByText(/Git Repository Required/i)).toBeDefined();
    expect(screen.getByText(/Video generation visualizes commit history/i)).toBeDefined();
  });

  it('triggers recording flow when clicking Start Recording', async () => {
    vi.useFakeTimers();

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const startBtn = screen.getByText(/Render Video/i);
    await act(async () => {
      fireEvent.click(startBtn);
    });

    // Advance 3 seconds countdown
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });

    expect(mockStartRecording).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 60,
        format: 'mp4',
        adaptivePerformance: true,
      }),
    );

    vi.useRealTimers();
  });

  it('allows toggling Adaptive 60 FPS performance mode', async () => {
    vi.useFakeTimers();

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByText(/Adaptive 60 FPS Mode/i)).toBeDefined();

    // Toggle off adaptive mode
    const adaptiveCheckbox = screen.getByRole('checkbox', { name: /Adaptive 60 FPS Mode/i });
    fireEvent.click(adaptiveCheckbox);

    const startBtn = screen.getByText(/Render Video/i);
    await act(async () => {
      fireEvent.click(startBtn);
    });

    await act(async () => {
      vi.advanceTimersByTime(3100);
    });

    expect(mockStartRecording).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 60,
        format: 'mp4',
        adaptivePerformance: false,
      }),
    );

    vi.useRealTimers();
  });
});
