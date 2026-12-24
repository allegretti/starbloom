import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import VideoPage from '@/pages/video';
import { I18nProvider } from '@/i18n/I18nContext';
import { SettingsProvider } from '@/context/SettingsContext';
import type { TimelineCommit } from '@/lib/timelineTypes';

let mockQuery: Record<string, string> = {};
const mockPush = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/video',
    query: mockQuery,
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
let mockCommitsList = mockCommits;
let mockIsRecording = false;
let mockIsProcessing = false;
let mockRenderProgress: { frame: number; totalFrames: number } | null = null;

vi.mock('@/hooks/useTimeline', () => ({
  useTimeline: () => ({
    commits: mockCommitsList,
    loading: mockLoading,
    isGit: mockIsGit,
  }),
}));

const mockStartRecording = vi.fn().mockReturnValue(true);
const mockStopRecording = vi.fn();
const mockStartFrameExactRender = vi.fn().mockResolvedValue(true);
const mockCancelRender = vi.fn();

vi.mock('@/hooks/useVideoRecorder', () => ({
  useVideoRecorder: () => ({
    isRecording: mockIsRecording,
    isProcessing: mockIsProcessing,
    isFrameExact: true,
    renderProgress: mockRenderProgress,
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
    mockQuery = {};
    mockIsGit = true;
    mockLoading = false;
    mockCommitsList = mockCommits;
    mockIsRecording = false;
    mockIsProcessing = false;
    mockRenderProgress = null;
    localStorage.clear();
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

  it('renders the compact macOS Preview toolbar, WYSIWYG Stage HUDs, read-only progress bar (no Play button), and pink Render Video button', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.getByRole('toolbar', { name: /video studio toolbar/i })).toBeDefined();
    expect(screen.getByTestId('video-stage-editor')).toBeDefined();

    // All Stage HUDs start disabled by default
    expect(screen.queryByTestId('stage-layer-hud-date')).toBeNull();
    expect(screen.queryByTestId('stage-layer-hud-contrib')).toBeNull();
    expect(screen.queryByTestId('stage-layer-hud-tech')).toBeNull();

    // Toggling HUD switches on mounts them cleanly
    fireEvent.click(screen.getByTestId('hud-switch-date'));
    fireEvent.click(screen.getByTestId('hud-switch-contrib'));
    fireEvent.click(screen.getByTestId('hud-switch-tech'));
    expect(screen.getByTestId('stage-layer-hud-date')).toBeDefined();
    expect(screen.getByTestId('stage-layer-hud-contrib')).toBeDefined();
    expect(screen.getByTestId('stage-layer-hud-tech')).toBeDefined();
    expect(screen.getAllByText(/Alice Dev/).length).toBeGreaterThanOrEqual(1);

    // No Play button; uses read-only progress bar
    expect(screen.queryByRole('button', { name: /play preview/i })).toBeNull();
    expect(screen.getByRole('progressbar', { name: /video render timeline progress/i })).toBeDefined();

    const renderBtn = screen.getByTestId('video-render-btn');
    expect(renderBtn.textContent).toContain('Render Video');
    expect(renderBtn.className).toContain('from-pink-500');
    expect(renderBtn.className).toContain('text-white');

    // In Project mode, Top Tech Stack reflects the repository projectScan
    fireEvent.click(screen.getByTestId('source-project-btn'));
    expect(screen.getByTestId('stage-layer-hud-tech').textContent).toContain('React');
  });

  it('supports smaller resolutions (480p, 720p) alongside 1080p and 4K via resolution dropdown', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const select = screen.getByTestId('resolution-select') as HTMLSelectElement;
    expect(select.value).toBe('1080p');
    fireEvent.change(select, { target: { value: '720p' } });
    expect(select.value).toBe('720p');
    fireEvent.change(select, { target: { value: '480p' } });
    expect(select.value).toBe('480p');
  });

  it('allows switching between Timeline and Project sources without showing camera preset selector', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(screen.queryByTestId('project-preset-select')).toBeNull();
    fireEvent.click(screen.getByTestId('source-project-btn'));
    expect(screen.queryByTestId('project-preset-select')).toBeNull();
  });

  it('adds text overlays, deselects when clicking empty stage space, and deletes with Backspace', async () => {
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

    // Clicking empty stage background deselects active layer and hides handles
    fireEvent.mouseDown(screen.getByTestId('video-stage-editor'));
    expect(screen.queryByTestId('resize-handle-nw')).toBeNull();

    // Re-select and delete with Backspace
    fireEvent.mouseDown(screen.getByTestId('stage-layer-text-1'));
    expect(screen.getByTestId('resize-handle-nw')).toBeDefined();
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();
    expect(screen.getByText(/Text removed/i)).toBeDefined();

    fireEvent.click(screen.getByTestId('toolbar-add-logo'));
    fireEvent.click(screen.getByTestId('insert-brand-logo-btn'));
    expect(screen.getByTestId('stage-layer-logo-2')).toBeDefined();
  });

  it('freezes toolbar and stage editing while rendering and unlocks when cancelled', async () => {
    let rerenderPage!: (ui: JSX.Element) => void;
    await act(async () => {
      const rendered = render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
      rerenderPage = rendered.rerender;
    });

    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('resize-handle-nw')).toBeDefined();

    // Simulate active render state
    mockIsRecording = true;
    mockRenderProgress = { frame: 10, totalFrames: 120 };
    await act(async () => {
      rerenderPage(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });
    const toolbar = screen.getByRole('toolbar', { name: /video studio toolbar/i });
    expect(toolbar.getAttribute('aria-disabled')).toBe('true');
    expect(screen.queryByTestId('resize-handle-nw')).toBeNull();

    const cancelBtn = screen.getByTestId('video-cancel-btn');
    fireEvent.click(cancelBtn);
    expect(mockCancelRender).toHaveBeenCalled();

    // Simulate unlocked after cancel
    mockIsRecording = false;
    mockRenderProgress = null;
    await act(async () => {
      rerenderPage(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });
    expect(toolbar.getAttribute('aria-disabled')).toBeNull();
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
    expect(screen.queryByTestId('stage-layer-hud-tech')).toBeNull();

    fireEvent.click(techSwitch);
    expect(screen.getByTestId('stage-layer-hud-tech')).toBeDefined();

    fireEvent.click(techSwitch);
    expect(screen.queryByTestId('stage-layer-hud-tech')).toBeNull();

    fireEvent.click(screen.getByTestId('toolbar-add-text'));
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
    expect(mockStartFrameExactRender.mock.calls[0]?.[0]?.durationSec).toBeGreaterThanOrEqual(7);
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

    fireEvent.click(screen.getByTestId('source-project-btn'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('video-render-btn'));
    });

    expect(screen.getByText(/not frame-exact/i)).toBeDefined();
    expect(mockStartRecording).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 60,
        format: 'webm',
        adaptivePerformance: false,
        skipServerExport: true,
        durationSec: expect.any(Number),
        onStepFrame: expect.any(Function),
        onStop: expect.any(Function),
      }),
    );
    const callOpts = mockStartRecording.mock.calls[0]?.[0];
    const projectCamEvents: unknown[] = [];
    const onProjectCam = (ev: Event) => projectCamEvents.push((ev as CustomEvent).detail);
    window.addEventListener('starbloom:videoprojectcamera', onProjectCam);
    try {
      await act(async () => {
        await callOpts?.onStepFrame?.(0, 60, 1 / 60);
      });
    } finally {
      window.removeEventListener('starbloom:videoprojectcamera', onProjectCam);
    }
    expect(projectCamEvents.length).toBeGreaterThan(0);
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

  it('starts static, renders frosted HUDs, emptyScene on commit 0, and loader while loading', async () => {
    const events: Array<{ sha?: string; emptyScene?: boolean; staticSnapshot?: boolean }> = [];
    const listener = (e: Event) => {
      events.push((e as CustomEvent).detail);
    };
    window.addEventListener('starbloom:timelinecommit', listener);

    mockLoading = true;
    const { rerender } = render(
      <I18nProvider>
        <VideoPage />
      </I18nProvider>,
    );

    expect(screen.getByTestId('video-stage-loader')).toBeDefined();
    fireEvent.click(screen.getByTestId('hud-switch-contrib'));
    const contribCard = screen.getByTestId('stage-layer-hud-contrib').firstElementChild as HTMLElement;
    expect(contribCard.style.backgroundColor).toBe('rgba(10, 14, 26, 0.82)');
    expect(contribCard.style.backdropFilter).toBe('blur(16px)');

    mockLoading = false;
    await act(async () => {
      rerender(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(events.some((ev) => ev.emptyScene === true)).toBe(true);

    // Filtered mid-history start (parents[0] present) requests staticSnapshot of parent commit
    events.length = 0;
    mockCommitsList = [mockCommits[1]!];
    await act(async () => {
      rerender(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect(events.some((ev) => ev.staticSnapshot === true && ev.sha === mockCommits[0]!.sha)).toBe(true);
    window.removeEventListener('starbloom:timelinecommit', listener);
  });

  it('hydrates VideoRenderSpec from ?specId=... and exposes window.__starbloomVideoRender bridge', async () => {
    mockQuery = { specId: 'spec_test_1', headless: '1' };
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url === '/api/video/spec?id=spec_test_1') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              specId: 'spec_test_1',
              spec: {
                source: 'project',
                preset: 'dolly',
                resolution: '720p',
                fps: 30,
                format: 'mp4',
                ref: 'HEAD',
                durationSec: 12,
                timeline: {
                  preset: 'all',
                  since: null,
                  until: null,
                  startSha: null,
                  endSha: null,
                  author: null,
                  query: '',
                },
                huds: { date: true, contrib: false, tech: true },
                overlays: [
                  {
                    id: 'cli-title',
                    kind: 'text',
                    text: 'Custom Headless Title',
                    x: 4,
                    y: 4,
                    width: 40,
                    height: 10,
                    fontSize: 28,
                    color: '#f8fafc',
                    opacity: 100,
                  },
                ],
              },
            }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect((screen.getByTestId('resolution-select') as HTMLSelectElement).value).toBe('720p');
    expect(screen.queryByTestId('project-preset-select')).toBeNull();
    expect(screen.queryByTestId('stage-layer-hud-contrib')).toBeNull();
    expect(screen.getByTestId('stage-layer-cli-title').textContent).toContain('Custom Headless Title');
    expect(window.__starbloomVideoRender?.status).toBe('ready');

    await act(async () => {
      await window.__starbloomVideoRender?.start();
    });
    expect(mockStartFrameExactRender).toHaveBeenCalledWith(
      expect.objectContaining({
        fps: 30,
        resolution: '720p',
        durationSec: 12,
        suppressDownload: true,
      }),
    );
  });

  it('updates Top Tech Stack dynamically from timelinescan events and starts Top Contributors empty in Timeline mode', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    fireEvent.click(screen.getByTestId('hud-switch-contrib'));
    fireEvent.click(screen.getByTestId('hud-switch-tech'));
    const contribHud = screen.getByTestId('stage-layer-hud-contrib');
    const techHud = screen.getByTestId('stage-layer-hud-tech');

    // Before playback begins (Frame 0), neither full-repo author nor full-repo projectScan leaks into Timeline HUDs
    expect(contribHud.textContent).not.toContain('Alice Dev');
    expect(contribHud.textContent).not.toContain('Bob Builder');
    expect(techHud.textContent).not.toContain('React');

    // Emit initial commit scan with only TypeScript
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('starbloom:timelinescan', {
          detail: {
            sha: mockCommits[0]!.sha,
            status: 'ready',
            scan: {
              'index.ts': { icon: 'typescript', color: '#3178c6', label: 'index.ts', kind: 'file' },
            },
          },
        }),
      );
    });

    expect(techHud.textContent).toContain('Typescript');
    expect(techHud.textContent).not.toContain('React');

    // Subsequent commit introduces React
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('starbloom:timelinescan', {
          detail: {
            sha: mockCommits[1]!.sha,
            status: 'ready',
            scan: {
              'index.ts': { icon: 'typescript', color: '#3178c6', label: 'index.ts', kind: 'file' },
              react: { icon: 'react', color: '#61dafb', label: 'react', kind: 'dep' },
              'react-dom': { icon: 'react', color: '#61dafb', label: 'react-dom', kind: 'dep' },
            },
          },
        }),
      );
    });

    expect(techHud.textContent).toContain('React');
    expect(techHud.textContent).toContain('Typescript');
  });

  it('exposes Background Opacity and Background Blur sliders when a Stage HUD is selected and applies spec.huds styles', async () => {
    mockQuery = { specId: 'spec_hud_style' };
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url.startsWith('/api/video/spec?id=spec_hud_style')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              spec: {
                source: 'timeline',
                preset: 'orbit',
                resolution: '1080p',
                fps: 60,
                format: 'mp4',
                ref: 'HEAD',
                timeline: {
                  preset: 'all',
                  since: null,
                  until: null,
                  startSha: null,
                  endSha: null,
                  author: null,
                  query: '',
                },
                huds: { date: true, contrib: true, tech: true, opacity: 85, bgOpacity: 35, bgBlur: 6 },
                overlays: [],
              },
            }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const dateLayer = screen.getByTestId('stage-layer-hud-date');
    expect(dateLayer.style.opacity).toBe('0.85');
    const cardEl = dateLayer.firstElementChild as HTMLElement;
    expect(cardEl.style.backgroundColor).toBe('rgba(10, 14, 26, 0.35)');
    expect(cardEl.style.backdropFilter).toBe('blur(6px)');

    fireEvent.mouseDown(dateLayer);
    fireEvent.click(screen.getByTestId('toolbar-opacity-trigger'));

    const bgOpacitySlider = screen.getByLabelText('Background opacity slider') as HTMLInputElement;
    const bgBlurSlider = screen.getByLabelText('Background blur slider') as HTMLInputElement;
    expect(bgOpacitySlider.value).toBe('35');
    expect(bgBlurSlider.value).toBe('6');

    fireEvent.change(bgOpacitySlider, { target: { value: '50' } });
    fireEvent.change(bgBlurSlider, { target: { value: '18' } });
    expect(cardEl.style.backgroundColor).toBe('rgba(10, 14, 26, 0.5)');
    expect(cardEl.style.backdropFilter).toBe('blur(18px)');
  });

  it('hydrates valid spec.settings keys, ignores unknown/mistyped keys, and lets top-level theme/bg take precedence', async () => {
    localStorage.clear();
    mockQuery = { specId: 'spec_settings_override' };
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url.startsWith('/api/video/spec?id=spec_settings_override')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              spec: {
                source: 'project',
                preset: 'orbit',
                resolution: '1080p',
                fps: 60,
                format: 'mp4',
                ref: 'HEAD',
                theme: 'light-studio',
                backgroundColor: '#e8ecf2',
                settings: {
                  themePreset: 'obsidian',
                  gridMode: 'floor',
                  starCount: 0,
                  showArchitectureMesh: 'not-a-boolean',
                  unknownSettingKey: 'ignored',
                },
                timeline: {
                  preset: 'all',
                  since: null,
                  until: null,
                  startSha: null,
                  endSha: null,
                  author: null,
                  query: '',
                },
                huds: { date: true, contrib: true, tech: true },
                overlays: [],
              },
            }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    await act(async () => {
      render(
        <I18nProvider>
          <SettingsProvider>
            <VideoPage />
          </SettingsProvider>
        </I18nProvider>,
      );
    });

    const persisted = JSON.parse(localStorage.getItem('starbloom:settings:v1') || '{}') as Record<string, unknown>;
    expect(persisted['gridMode']).toBe('floor');
    expect(persisted['starCount']).toBe(0);
    expect(persisted['themePreset']).toBe('light-studio');
    expect(persisted['backgroundColor']).toBe('#e8ecf2');
    expect(persisted['showArchitectureMesh']).not.toBe('not-a-boolean');
    expect(persisted).not.toHaveProperty('unknownSettingKey');
  });

  it('hydrates per-HUD position, size, color, fontSize, bgOpacity, and bgBlur from spec.huds', async () => {
    mockQuery = { specId: 'spec_per_hud' };
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url.startsWith('/api/video/spec?id=spec_per_hud')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              spec: {
                source: 'timeline',
                preset: 'orbit',
                resolution: '1080p',
                fps: 60,
                format: 'mp4',
                ref: 'HEAD',
                timeline: {
                  preset: 'all',
                  since: null,
                  until: null,
                  startSha: null,
                  endSha: null,
                  author: null,
                  query: '',
                },
                huds: {
                  date: {
                    visible: true,
                    x: 10,
                    y: 20,
                    width: 30,
                    height: 15,
                    color: '#38bdf8',
                    fontSize: 16,
                    opacity: 80,
                    bgOpacity: 25,
                    bgBlur: 4,
                  },
                  contrib: { visible: false },
                  tech: true,
                },
                overlays: [],
              },
            }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const dateLayer = screen.getByTestId('stage-layer-hud-date');
    expect(dateLayer.style.left).toBe('10%');
    expect(dateLayer.style.top).toBe('20%');
    expect(dateLayer.style.width).toBe('30%');
    expect(dateLayer.style.height).toBe('15%');
    expect(dateLayer.style.opacity).toBe('0.8');
    const cardEl = dateLayer.firstElementChild as HTMLElement;
    expect(cardEl.style.backgroundColor).toBe('rgba(10, 14, 26, 0.25)');
    expect(cardEl.style.backdropFilter).toBe('blur(4px)');
    expect(dateLayer.innerHTML).toContain('rgb(56, 189, 248)');
    // At jsdom's default 1024x768 viewport, the 16:9 stage scales 16px down to 12px
    expect(dateLayer.innerHTML).toContain('font-size: 12px');
    expect(screen.queryByTestId('stage-layer-hud-contrib')).toBeNull();
    expect(screen.getByTestId('stage-layer-hud-tech')).toBeDefined();
  });

  it('persists stage draft in localStorage, restores it on reload, and copies render spec JSON', async () => {
    localStorage.clear();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const firstRender = await act(async () =>
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      ),
    );

    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();

    // Persisted draft survives unmount/remount
    firstRender.unmount();
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByTestId('toolbar-copy-spec'));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = JSON.parse(writeText.mock.calls[0]?.[0] as string) as Record<string, any>;
    expect(copied['source']).toBe('timeline');
    expect(copied['huds']['date']).toEqual(expect.objectContaining({ visible: false, bgOpacity: 82, bgBlur: 16 }));
    expect(copied['overlays']).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'text-1', kind: 'text' })]),
    );
    expect(screen.getByText(/Render spec copied to clipboard/i)).toBeDefined();
  });

  it('isolates stage drafts per projectPath and defaults the first text overlay to projectTitle', async () => {
    localStorage.clear();
    let currentProject = { path: '/repo/gource', title: 'Gource' };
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
              scan: {},
              projectPath: currentProject.path,
              projectTitle: currentProject.title,
            }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    // 1. Open Project A (Gource) and add first text block -> defaults to "Gource"
    const gourceRender = await act(async () =>
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      ),
    );
    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('stage-layer-text-1').textContent).toContain('Gource');
    gourceRender.unmount();

    // 2. Open Project B (StarBloom) -> must NOT inherit "Gource" text layer
    currentProject = { path: '/repo/starbloom', title: 'StarBloom' };
    const starbloomRender = await act(async () =>
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      ),
    );
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();
    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('stage-layer-text-1').textContent).toContain('StarBloom');
    starbloomRender.unmount();

    // 3. Re-open Project A (Gource) -> restores its own "Gource" text layer
    currentProject = { path: '/repo/gource', title: 'Gource' };
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });
    expect(screen.getByTestId('stage-layer-text-1').textContent).toContain('Gource');
  });

  it('supports visible Undo, Redo, and Delete toolbar buttons', async () => {
    localStorage.clear();
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    const undoBtn = screen.getByTestId('toolbar-undo-btn') as HTMLButtonElement;
    const redoBtn = screen.getByTestId('toolbar-redo-btn') as HTMLButtonElement;
    const deleteBtn = screen.getByTestId('toolbar-delete-btn') as HTMLButtonElement;
    expect(undoBtn.disabled).toBe(true);
    expect(redoBtn.disabled).toBe(true);
    expect(deleteBtn.disabled).toBe(true);

    // Add text -> enables Undo & Delete
    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();
    expect(undoBtn.disabled).toBe(false);
    expect(deleteBtn.disabled).toBe(false);

    // Undo -> removes text and enables Redo
    fireEvent.click(undoBtn);
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();
    expect(redoBtn.disabled).toBe(false);

    // Redo -> restores text
    fireEvent.click(redoBtn);
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();

    // Delete -> removes text
    fireEvent.click(deleteBtn);
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();
  });

  it('supports Visual Git Diff source mode with diff-base selector and diff HUD summary', async () => {
    localStorage.clear();
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/video/capabilities') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hasFfmpeg: true, formats: ['mp4', 'webm'] }),
        });
      }
      if (url === '/api/git/branches') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ local: ['main', 'feat/diff'], remote: ['origin/main'] }),
        });
      }
      if (url.startsWith('/api/git/scan')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ scan: {} }),
        });
      }
      return Promise.reject(new Error(`Unexpected url: ${url}`));
    }) as typeof fetch;

    const diffBaseEvents: Array<{ base?: string | null }> = [];
    const listener = (e: Event) => diffBaseEvents.push((e as CustomEvent).detail);
    window.addEventListener('starbloom:diffbasechange', listener);

    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('source-diff-btn'));
    });

    const select = screen.getByTestId('diff-base-select') as HTMLSelectElement;
    expect(select.value).toBe('main');
    expect(diffBaseEvents.some((e) => e.base === 'main')).toBe(true);

    await act(async () => {
      fireEvent.change(select, { target: { value: 'HEAD~1' } });
    });
    expect(diffBaseEvents.some((e) => e.base === 'HEAD~1')).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByTestId('hud-switch-date'));
      window.dispatchEvent(
        new CustomEvent('starbloom:diffresult', {
          detail: { baseRef: 'HEAD~1', added: 3, modified: 2, removed: 1 },
        }),
      );
    });
    expect(screen.getByTestId('stage-layer-hud-date').textContent).toContain('Diff: HEAD~1 → HEAD');
    expect(screen.getByTestId('stage-layer-hud-date').textContent).toContain('+3 · ~2 · −1');
    window.removeEventListener('starbloom:diffbasechange', listener);
  });

  it('supports inline text editing (without deselecting on click) and Cmd+Z / Cmd+Shift+Z undo & redo', async () => {
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    fireEvent.click(screen.getByTestId('toolbar-add-text'));
    const textLayer = screen.getByTestId('stage-layer-text-1');
    const textNode = textLayer.firstElementChild as HTMLElement;
    expect(textNode.textContent).toBe('Architecture Highlights');

    // Double-click enters controlled textarea edit mode and removes select-none
    fireEvent.doubleClick(textNode);
    expect(textLayer.className).toContain('select-text');
    const textInput = screen.getByTestId('stage-text-input-text-1') as HTMLTextAreaElement;
    expect(textInput.value).toBe('Architecture Highlights');

    // Clicking inside while editing must NOT exit edit mode or deselect
    fireEvent.mouseDown(textInput);
    expect(screen.getByTestId('stage-text-input-text-1')).toBeDefined();

    // Edit text and click empty stage space — must commit (never revert to default!)
    fireEvent.change(textInput, { target: { value: 'My Custom Title' } });
    fireEvent.mouseDown(screen.getByTestId('video-stage-editor'));
    expect(screen.queryByTestId('stage-text-input-text-1')).toBeNull();
    expect(screen.getByTestId('stage-layer-text-1').textContent).toBe('My Custom Title');

    // Exported render layers receive the edited text
    await act(async () => {
      fireEvent.click(screen.getByTestId('video-render-btn'));
    });
    const renderArg = mockStartFrameExactRender.mock.calls[0]?.[0];
    const exportedTextLayer = renderArg.getStageLayers().find((l: any) => l.id === 'text-1');
    expect(exportedTextLayer.text).toBe('My Custom Title');

    // Undo text edit with Cmd+Z
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(screen.getByTestId('stage-layer-text-1').textContent).toBe('Architecture Highlights');
    expect(screen.getByText('Undone')).toBeDefined();

    // Redo text edit with Cmd+Shift+Z
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(screen.getByTestId('stage-layer-text-1').textContent).toBe('My Custom Title');
    expect(screen.getByText('Redone')).toBeDefined();

    // Undo twice removes the added text layer
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(screen.queryByTestId('stage-layer-text-1')).toBeNull();

    // Redo restores the added text layer
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(screen.getByTestId('stage-layer-text-1')).toBeDefined();
  });

  it('labels both fps buttons consistently (30fps / 60fps) and persists resolution and fps in localStorage', async () => {
    const first = await act(async () =>
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      ),
    );

    const fps30 = screen.getByTestId('fps-30-btn');
    const fps60 = screen.getByTestId('fps-60-btn');
    expect(fps30.textContent).toBe('30fps');
    expect(fps60.textContent).toBe('60fps');

    const resSelect = screen.getByTestId('resolution-select') as HTMLSelectElement;
    fireEvent.change(resSelect, { target: { value: '4k' } });
    fireEvent.click(fps30);

    first.unmount();
    await act(async () => {
      render(
        <I18nProvider>
          <VideoPage />
        </I18nProvider>,
      );
    });

    expect((screen.getByTestId('resolution-select') as HTMLSelectElement).value).toBe('4k');
    expect(screen.getByTestId('fps-30-btn').className).toContain('bg-pink-500');
  });
});
