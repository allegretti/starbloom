import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  drawRoundedRect,
  drawIntroTitleCard,
  drawPersistentLogo,
  drawDateStamp,
  drawAuthorLeaderboard,
  compositeVideoFrame,
  fitTextWithEllipsis,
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
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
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
});
