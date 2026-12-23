import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  drawRoundedRect,
  drawIntroTitleCard,
  drawPersistentLogo,
  drawDateStamp,
  drawAuthorLeaderboard,
  compositeVideoFrame,
  compositeStageLayers,
  fitTextWithEllipsis,
  formatCommitDateTime,
  type VideoOverlayRenderOptions,
} from '../lib/videoOverlays';

function createMockContext(width = 1920, height = 1080) {
  const canvas = { width, height } as HTMLCanvasElement;
  const ctx = {
    canvas,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 100 })),
    drawImage: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    filter: 'none',
  } as unknown as CanvasRenderingContext2D;
  return { ctx, canvas };
}

describe('videoOverlays', () => {
  let mockCtx: CanvasRenderingContext2D;

  beforeEach(() => {
    mockCtx = createMockContext().ctx;
  });

  describe('drawRoundedRect', () => {
    it('uses fallback bezier curves when native roundRect is unavailable', () => {
      drawRoundedRect(mockCtx, 10, 20, 100, 50, 8);
      expect(mockCtx.beginPath).toHaveBeenCalled();
      expect(mockCtx.moveTo).toHaveBeenCalled();
      expect(mockCtx.quadraticCurveTo).toHaveBeenCalled();
      expect(mockCtx.closePath).toHaveBeenCalled();
    });

    it('delegates to native ctx.roundRect when available', () => {
      const nativeCtx = {
        ...mockCtx,
        roundRect: vi.fn(),
      } as unknown as CanvasRenderingContext2D;

      drawRoundedRect(nativeCtx, 10, 20, 100, 50, 8);
      expect(nativeCtx.beginPath).toHaveBeenCalled();
      expect((nativeCtx as any).roundRect).toHaveBeenCalledWith(10, 20, 100, 50, 8);
    });
  });

  describe('drawIntroTitleCard', () => {
    it('renders project title, subtitle, and stats on the card', () => {
      const options: VideoOverlayRenderOptions = {
        projectTitle: 'My Project',
        projectSubtitle: 'Evolution in 3D',
        commitsCount: 42,
        dateRange: '2025-01-01 — 2026-10-31',
      };

      drawIntroTitleCard(mockCtx, 1920, 1080, options);

      expect(mockCtx.save).toHaveBeenCalled();
      expect(mockCtx.fillText).toHaveBeenCalledWith('My Project', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith('Evolution in 3D', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith(
        '42 commits • 2025-01-01 — 2026-10-31',
        expect.any(Number),
        expect.any(Number),
      );
      expect(mockCtx.restore).toHaveBeenCalled();
    });

    it('renders custom logo inside the title card when provided', () => {
      const mockImg = {
        complete: true,
        naturalWidth: 200,
        naturalHeight: 200,
      } as unknown as HTMLImageElement;

      const options: VideoOverlayRenderOptions = {
        projectTitle: 'Logo Test',
        customLogoImg: mockImg,
      };

      drawIntroTitleCard(mockCtx, 1920, 1080, options);
      expect(mockCtx.drawImage).toHaveBeenCalledWith(
        mockImg,
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
      );
    });
  });

  describe('drawPersistentLogo', () => {
    it('does nothing when logo image is null or incomplete', () => {
      drawPersistentLogo(mockCtx, 1920, 1080, null);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();

      const incomplete = { complete: false, naturalWidth: 0 } as HTMLImageElement;
      drawPersistentLogo(mockCtx, 1920, 1080, incomplete);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    it('draws loaded logo in the corner with glass backing', () => {
      const completeImg = { complete: true, naturalWidth: 120, naturalHeight: 120 } as HTMLImageElement;
      drawPersistentLogo(mockCtx, 1920, 1080, completeImg);

      expect(mockCtx.save).toHaveBeenCalled();
      expect(mockCtx.drawImage).toHaveBeenCalledWith(
        completeImg,
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
      );
      expect(mockCtx.restore).toHaveBeenCalled();
    });
  });

  describe('drawDateStamp', () => {
    it('draws date badge at top-center when commit info is present', () => {
      drawDateStamp(mockCtx, 1920, 1080, {
        date: '2026-05-15T12:00:00Z',
        shortSha: 'abcdef1',
        authorName: 'Ada Lovelace',
      });

      expect(mockCtx.save).toHaveBeenCalled();
      expect(mockCtx.fillText).toHaveBeenCalledWith(
        expect.stringContaining('2026-05-15  •  abcdef1  •  Ada Lovelace'),
        expect.any(Number),
        expect.any(Number),
      );
      expect(mockCtx.restore).toHaveBeenCalled();
    });

    it('does not render if activeCommit is null or empty', () => {
      drawDateStamp(mockCtx, 1920, 1080, null);
      expect(mockCtx.fillText).not.toHaveBeenCalled();
    });
  });

  describe('drawAuthorLeaderboard', () => {
    it('renders top authors and commit counts', () => {
      const authors = [
        { name: 'Alice', count: 15 },
        { name: 'Bob', count: 10 },
      ];

      drawAuthorLeaderboard(mockCtx, 1920, 1080, authors);

      expect(mockCtx.fillText).toHaveBeenCalledWith('TOP CONTRIBUTORS', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith('Alice', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith('15', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith('Bob', expect.any(Number), expect.any(Number));
      expect(mockCtx.fillText).toHaveBeenCalledWith('10', expect.any(Number), expect.any(Number));
    });

    it('does nothing when authors list is empty', () => {
      drawAuthorLeaderboard(mockCtx, 1920, 1080, []);
      expect(mockCtx.fillText).not.toHaveBeenCalled();
    });
  });

  describe('compositeVideoFrame', () => {
    it('draws webgl canvas and renders title card when isIntroActive is true', () => {
      const mockWebglCanvas = {} as HTMLCanvasElement;
      const options: VideoOverlayRenderOptions = {
        isIntroActive: true,
        projectTitle: 'Intro Test',
      };

      compositeVideoFrame(mockCtx, mockWebglCanvas, options);

      // WebGL canvas drawn first
      expect(mockCtx.drawImage).toHaveBeenCalledWith(mockWebglCanvas, 0, 0, 1920, 1080);
      expect(mockCtx.fillText).toHaveBeenCalledWith('Intro Test', expect.any(Number), expect.any(Number));
    });

    it('draws date badge and leaderboard during normal playback', () => {
      const mockWebglCanvas = {} as HTMLCanvasElement;
      const options: VideoOverlayRenderOptions = {
        isIntroActive: false,
        showDate: true,
        activeCommit: { date: '2026-01-01', shortSha: '111', authorName: 'Dev' },
        showAuthors: true,
        topAuthors: [{ name: 'Dev', count: 5 }],
      };

      compositeVideoFrame(mockCtx, mockWebglCanvas, options);

      expect(mockCtx.drawImage).toHaveBeenCalledWith(mockWebglCanvas, 0, 0, 1920, 1080);
      expect(mockCtx.fillText).toHaveBeenCalledWith(
        expect.stringContaining('2026-01-01'),
        expect.any(Number),
        expect.any(Number),
      );
      expect(mockCtx.fillText).toHaveBeenCalledWith('TOP CONTRIBUTORS', expect.any(Number), expect.any(Number));
    });
  });

  describe('fitTextWithEllipsis', () => {
    it('keeps short text intact and truncates overflowing text with an ellipsis', () => {
      const ctx = {
        measureText: (text: string) => ({ width: text.length * 10 }),
      } as unknown as CanvasRenderingContext2D;

      expect(fitTextWithEllipsis(ctx, 'hello', 100)).toBe('hello');
      const truncated = fitTextWithEllipsis(ctx, 'feat: add frame-exact video recorder', 100);
      expect(truncated.endsWith('…')).toBe(true);
      expect(truncated.length).toBeLessThanOrEqual(10);
    });
  });

  describe('compositeStageLayers Stage HUD bgOpacity & bgBlur', () => {
    it('uses custom bgOpacity for HUD fill and skips card fill/stroke when bgOpacity=0 and bgBlur=0', () => {
      const mockWebglCanvas = { width: 1920, height: 1080 } as HTMLCanvasElement;
      const fillStyles: string[] = [];
      const customCtx = {
        ...mockCtx,
        set fillStyle(val: string) {
          fillStyles.push(val);
        },
        get fillStyle() {
          return fillStyles[fillStyles.length - 1] ?? '';
        },
      } as unknown as CanvasRenderingContext2D;

      compositeStageLayers(
        customCtx,
        mockWebglCanvas,
        [
          {
            id: 'hud-date',
            kind: 'hud',
            hudType: 'date',
            x: 2.5,
            y: 84,
            width: 26,
            height: 13,
            fontSize: 12,
            color: '#ec4899',
            opacity: 94,
            bgOpacity: 40,
            bgBlur: 0,
            visible: true,
          },
        ],
        {
          surfaceMode: 'dark',
          activeCommit: { date: '2026-12-17', shortSha: 'abc1234', authorName: 'Alice', message: 'feat: hud' },
        },
      );

      expect(fillStyles).toContain('rgba(10, 14, 26, 0.4)');

      // Fully transparent card with no blur skips background fill and border stroke
      const transparentCtx = createMockContext().ctx;
      compositeStageLayers(
        transparentCtx,
        mockWebglCanvas,
        [
          {
            id: 'hud-date',
            kind: 'hud',
            hudType: 'date',
            x: 2.5,
            y: 84,
            width: 26,
            height: 13,
            fontSize: 12,
            color: '#ec4899',
            opacity: 94,
            bgOpacity: 0,
            bgBlur: 0,
            visible: true,
          },
        ],
        {
          surfaceMode: 'light',
          activeCommit: { date: '2026-12-17', shortSha: 'abc1234', authorName: 'Alice', message: 'feat: hud' },
        },
      );

      expect(transparentCtx.fill).not.toHaveBeenCalled();
      expect(transparentCtx.stroke).not.toHaveBeenCalled();
      expect(transparentCtx.fillText).toHaveBeenCalled();
    });
  });

  describe('compositeStageLayers 4K framing and text overlays', () => {
    it('draws a 16:9 source canvas 1:1 uncropped at 4K and renders custom edited text at 3x scale', () => {
      const { ctx: ctx4k } = createMockContext(3840, 2160);
      const source16x9 = { width: 1280, height: 720 } as HTMLCanvasElement;

      compositeStageLayers(ctx4k, source16x9, [
        {
          id: 'text-1',
          kind: 'text',
          x: 10,
          y: 12,
          width: 40,
          height: 10,
          text: 'Custom Title',
          fontSize: 24,
          fontFamily: 'Inter, sans-serif',
          bold: true,
          italic: false,
          underline: false,
          textAlign: 'left',
          color: '#f8fafc',
          opacity: 100,
          visible: true,
        },
      ]);

      expect(ctx4k.drawImage).toHaveBeenCalledWith(source16x9, 0, 0, 3840, 2160);
      expect(ctx4k.font).toBe('normal 700 72px Inter, sans-serif');
      expect(ctx4k.fillText).toHaveBeenCalledWith('Custom Title', expect.any(Number), expect.any(Number));
    });

    it('falls back safely when fontSize or opacity are non-finite', () => {
      const { ctx: ctx4k } = createMockContext(3840, 2160);
      const source16x9 = { width: 1280, height: 720 } as HTMLCanvasElement;

      compositeStageLayers(ctx4k, source16x9, [
        {
          id: 'text-bad',
          kind: 'text',
          x: 10,
          y: 12,
          width: 40,
          height: 10,
          text: 'Fallback Title',
          fontSize: Number.NaN,
          fontFamily: 'Inter, sans-serif',
          bold: false,
          italic: false,
          underline: false,
          textAlign: 'left',
          color: '#f8fafc',
          opacity: Number.NaN,
          visible: true,
        },
      ]);

      expect(ctx4k.font).toBe('normal 400 66px Inter, sans-serif');
      expect(ctx4k.fillText).toHaveBeenCalledWith('Fallback Title', expect.any(Number), expect.any(Number));
    });

    it('renders cumulative action totals (+added ~modified −removed) inside the Date & Commit HUD', () => {
      const { ctx } = createMockContext(1920, 1080);
      const source16x9 = { width: 1280, height: 720 } as HTMLCanvasElement;

      compositeStageLayers(
        ctx,
        source16x9,
        [
          {
            id: 'hud-date',
            kind: 'hud',
            hudType: 'date',
            x: 2.5,
            y: 84,
            width: 28,
            height: 13,
            fontSize: 12,
            color: '#ec4899',
            opacity: 94,
            bgOpacity: 82,
            bgBlur: 0,
            visible: true,
          },
        ],
        {
          surfaceMode: 'dark',
          activeCommit: {
            date: '2026-12-20',
            shortSha: 'abc1234',
            authorName: 'Alice',
            message: 'feat: cumulative counters',
            actionTotals: { added: 12, modified: 4, removed: 2 },
          },
        },
      );

      expect(ctx.fillText).toHaveBeenCalledWith('+12', expect.any(Number), expect.any(Number));
      expect(ctx.fillText).toHaveBeenCalledWith('~4', expect.any(Number), expect.any(Number));
      expect(ctx.fillText).toHaveBeenCalledWith('−2', expect.any(Number), expect.any(Number));
    });

    it('scales down vector brand logo wordmark to fit inside narrow boxes', () => {
      const { ctx } = createMockContext(1920, 1080);
      ctx.measureText = vi.fn((text: string) => ({ width: text.length * 40 })) as unknown as typeof ctx.measureText;
      const source16x9 = { width: 1280, height: 720 } as HTMLCanvasElement;

      compositeStageLayers(ctx, source16x9, [
        {
          id: 'logo-1',
          kind: 'logo',
          label: 'StarBloom',
          x: 4,
          y: 4,
          width: 6,
          height: 15,
          fontSize: 14,
          color: '#ec4899',
          opacity: 100,
          visible: true,
        },
      ]);

      const fontSizeMatch = /700 (\d+)px/.exec(ctx.font);
      expect(fontSizeMatch).not.toBeNull();
      // Unclamped height-based font would be round(162 * 0.52) = 84px; narrow width forces scale-down
      expect(Number(fontSizeMatch![1])).toBeLessThan(84);
      expect(ctx.fillText).toHaveBeenCalledWith('StarBloom', expect.any(Number), expect.any(Number));
    });

    it('formats commit date with time when timestamp is present and omits time for date-only values', () => {
      const withTime24 = formatCommitDateTime('2026-05-14T15:30:00Z', 'en-US', '24h');
      expect(withTime24).toMatch(/2026/);
      expect(withTime24).toMatch(/\d{2}:\d{2}/);

      const withTime12 = formatCommitDateTime('2026-05-14T15:30:00Z', 'en-US', '12h');
      expect(withTime12).toMatch(/AM|PM/i);

      const dateOnly = formatCommitDateTime('2026-05-14', 'en-US', '24h');
      expect(dateOnly).not.toMatch(/:/);
      expect(dateOnly).toMatch(/2026/);

      expect(formatCommitDateTime(undefined, 'pt-BR', '24h')).toBe('');
    });

    it('renders localized stage HUD headings and formatted commit date/time', () => {
      const { ctx } = createMockContext(1920, 1080);
      const source16x9 = { width: 1280, height: 720 } as HTMLCanvasElement;

      compositeStageLayers(
        ctx,
        source16x9,
        [
          {
            id: 'hud-date',
            kind: 'hud',
            hudType: 'date',
            x: 4,
            y: 4,
            width: 30,
            height: 14,
            fontSize: 13,
            color: '#ec4899',
            opacity: 100,
            bgOpacity: 75,
            bgBlur: 12,
            visible: true,
          },
          {
            id: 'hud-contrib',
            kind: 'hud',
            hudType: 'contrib',
            x: 66,
            y: 4,
            width: 30,
            height: 22,
            fontSize: 13,
            color: '#38bdf8',
            opacity: 100,
            bgOpacity: 75,
            bgBlur: 12,
            visible: true,
          },
        ],
        {
          locale: 'pt-BR',
          timeFormat: '24h',
          hudLabels: {
            dateCommit: 'Data e Commit',
            topContributors: 'Principais Contribuidores',
            topTechStack: 'Principais Tecnologias',
            liveStage: 'Palco ao Vivo',
            timelineReplay: 'Replay da Linha do Tempo',
          },
          activeCommit: {
            date: '2026-05-14T15:30:00Z',
            shortSha: 'abc1234',
            authorName: 'Ana',
            message: 'feat: launch',
          },
          contributors: [{ name: 'Ana', count: 5 }],
        },
      );

      expect(ctx.fillText).toHaveBeenCalledWith('DATA E COMMIT', expect.any(Number), expect.any(Number));
      expect(ctx.fillText).toHaveBeenCalledWith('PRINCIPAIS CONTRIBUIDORES', expect.any(Number), expect.any(Number));
      const subCall = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls.find(
        (call) => typeof call[0] === 'string' && call[0].includes('Ana') && call[0].includes(':'),
      );
      expect(subCall).toBeTruthy();
    });
  });
});
