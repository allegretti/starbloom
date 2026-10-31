import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  getFfmpegInstallInfo,
  getFfmpegPath,
  hasFfmpeg,
  resetFfmpegCache,
  installFfmpeg,
} from '../../server/ffmpegWrapper.mjs';

describe('ffmpegWrapper', () => {
  beforeEach(() => {
    resetFfmpegCache();
    vi.restoreAllMocks();
  });

  describe('getFfmpegInstallInfo', () => {
    it('returns Homebrew command on darwin (macOS)', () => {
      const info = getFfmpegInstallInfo('darwin');
      expect(info.manager).toBe('brew');
      expect(info.command).toBe('brew');
      expect(info.args).toEqual(['install', 'ffmpeg']);
      expect(info.label).toBe('brew install ffmpeg');
    });

    it('returns winget command on win32 (Windows)', () => {
      const info = getFfmpegInstallInfo('win32');
      expect(info.manager).toBe('winget');
      expect(info.command).toBe('winget');
      expect(info.args).toEqual(['install', 'Gyan.FFmpeg']);
      expect(info.label).toBe('winget install Gyan.FFmpeg');
    });

    it('returns appropriate Linux command for default/linux platform', () => {
      const info = getFfmpegInstallInfo('linux');
      expect(info.label).toMatch(/ffmpeg/);
      expect(info.command).toBe('sudo');
      expect(['apt', 'dnf', 'pacman']).toContain(info.manager);
    });
  });

  describe('getFfmpegPath & hasFfmpeg', () => {
    it('returns a string path or null when checking system', async () => {
      const path = await getFfmpegPath();
      const available = await hasFfmpeg();
      if (path) {
        expect(typeof path).toBe('string');
        expect(available).toBe(true);
      } else {
        expect(path).toBeNull();
        expect(available).toBe(false);
      }
    });

    it('caches the discovered ffmpeg path on repeated calls', async () => {
      const path1 = await getFfmpegPath();
      const path2 = await getFfmpegPath();
      expect(path1).toBe(path2);
    });

    it('clears cached path when resetFfmpegCache is invoked', async () => {
      await getFfmpegPath();
      resetFfmpegCache();
      const path = await getFfmpegPath();
      expect(path === null || typeof path === 'string').toBe(true);
    });
  });

  describe('installFfmpeg', () => {
    it('executes the installer command and returns status', async () => {
      const mockChild: { on: any } = {
        on: vi.fn((event: string, callback: (arg?: any) => void) => {
          if (event === 'close') {
            callback(0);
          }
          return mockChild;
        }),
      };
      const spawnFn = vi.fn().mockReturnValue(mockChild);

      const result = await installFfmpeg({
        platform: 'darwin',
        stdio: 'ignore',
        spawnFn,
      });

      expect(spawnFn).toHaveBeenCalledWith('brew', ['install', 'ffmpeg'], { stdio: 'ignore' });
      expect(result).toEqual({
        ok: true,
        code: 0,
        label: 'brew install ffmpeg',
      });
    });

    it('handles installer errors gracefully', async () => {
      const mockChild: { on: any } = {
        on: vi.fn((event: string, callback: (arg?: any) => void) => {
          if (event === 'error') {
            callback(new Error('Spawn failed'));
          }
          return mockChild;
        }),
      };
      const spawnFn = vi.fn().mockReturnValue(mockChild);

      const result = await installFfmpeg({
        platform: 'darwin',
        stdio: 'ignore',
        spawnFn,
      });

      expect(result.ok).toBe(false);
      expect(result.error).toBe('Spawn failed');
    });
  });
});
