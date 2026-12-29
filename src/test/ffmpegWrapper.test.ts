import { describe, expect, it, vi, beforeEach } from 'vitest';
import { EventEmitter } from 'node:events';
import {
  DEFAULT_FFMPEG_TIMEOUT_MS,
  getFfmpegInstallInfo,
  getFfmpegPath,
  hasFfmpeg,
  resetFfmpegCache,
  installFfmpeg,
  runFfmpeg,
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

  describe('runFfmpeg', () => {
    function createMockChild() {
      const child = Object.assign(new EventEmitter(), {
        stderr: new EventEmitter(),
        kill: vi.fn(),
      });
      return child;
    }

    it('uses a generous 30-minute default timeout for long renders', () => {
      expect(DEFAULT_FFMPEG_TIMEOUT_MS).toBe(30 * 60 * 1000);
    });

    it('streams large stderr output (> 2 MB) without hitting maxBuffer errors', async () => {
      const child = createMockChild();
      const spawnFn = vi.fn().mockReturnValue(child);

      const promise = runFfmpeg('ffmpeg', ['-i', 'frames-%05d.png', 'out.mp4'], { spawnFn, label: 'ffmpeg assemble' });

      const chunk = 'frame= 100 fps= 60 q=24.0 size= 1024kB time=00:00:01.66 bitrate=5000kbits/s\n'.repeat(1000);
      for (let i = 0; i < 30; i++) {
        child.stderr.emit('data', Buffer.from(chunk));
      }
      child.emit('close', 0, null);

      const res = await promise;
      expect(res.ok).toBe(true);
      expect(typeof res.durationMs).toBe('number');
    });

    it('reports parsed frame numbers via onProgress while streaming stderr', async () => {
      const child = createMockChild();
      const spawnFn = vi.fn().mockReturnValue(child);
      const onProgress = vi.fn();

      const promise = runFfmpeg('ffmpeg', ['-i', 'frames-%05d.png', 'out.mp4'], {
        spawnFn,
        label: 'ffmpeg assemble',
        onProgress,
      });

      child.stderr.emit('data', Buffer.from('frame=  120 fps= 45 q=24.0 size= 2048kB\rframe=  240 fps= 50'));
      child.stderr.emit('data', Buffer.from('frame= 600 fps= 60 q=24.0 size= 8192kB'));
      child.emit('close', 0, null);

      const res = await promise;
      expect(res.ok).toBe(true);
      expect(onProgress).toHaveBeenNthCalledWith(1, { frame: 240 });
      expect(onProgress).toHaveBeenNthCalledWith(2, { frame: 600 });
    });

    it('rejects with the trailing stderr snippet on non-zero exit code', async () => {
      const child = createMockChild();
      const spawnFn = vi.fn().mockReturnValue(child);

      const promise = runFfmpeg('ffmpeg', ['-i', 'bad.png', 'out.mp4'], { spawnFn, label: 'ffmpeg assemble' });

      child.stderr.emit('data', Buffer.from('noise '.repeat(2000)));
      child.stderr.emit('data', Buffer.from('Invalid data found when processing input'));
      child.emit('close', 1, null);

      await expect(promise).rejects.toThrow(/ffmpeg assemble failed \(exit code 1\).*Invalid data found/);
    });

    it('kills the child process and rejects clearly when timeout is exceeded', async () => {
      vi.useFakeTimers();
      try {
        const child = createMockChild();
        const spawnFn = vi.fn().mockReturnValue(child);

        const promise = runFfmpeg('ffmpeg', ['-i', 'frames-%05d.png', 'out.mp4'], {
          spawnFn,
          timeout: 5000,
          label: 'ffmpeg assemble',
        });

        vi.advanceTimersByTime(5000);
        expect(child.kill).toHaveBeenCalledWith('SIGTERM');

        child.emit('close', null, 'SIGTERM');
        await expect(promise).rejects.toThrow(/ffmpeg assemble timed out after 5s/);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
