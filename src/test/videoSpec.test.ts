import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getRenderSpec, normalizeVideoRenderSpec, registerRenderSpec } from '../../server/videoSpec.mjs';
import { findChromeBinary, resolveLocalOverlayImages } from '../../server/headlessRender.mjs';

describe('VideoRenderSpec schema & registry', () => {
  it('provides clean defaults and applies CLI overrides over file spec', () => {
    const raw = {
      source: 'timeline',
      resolution: '720p',
      fps: 30,
      format: 'webm',
      timeline: { preset: '7d', author: 'Alice' },
      huds: { date: true, contrib: false, tech: true },
    };

    const spec = normalizeVideoRenderSpec(raw, {
      resolution: '4k',
      format: 'mp4',
      title: 'StarBloom Evolution',
      huds: { contrib: true },
    });

    expect(spec.source).toBe('timeline');
    expect(spec.resolution).toBe('4k');
    expect(spec.fps).toBe(30);
    expect(spec.format).toBe('mp4');
    expect(spec.timeline.preset).toBe('7d');
    expect(spec.timeline.author).toBe('Alice');
    expect(spec.huds).toEqual({ date: true, contrib: true, tech: true });
    expect(spec.overlays[0]).toEqual(
      expect.objectContaining({
        id: 'spec-cli-title',
        kind: 'text',
        text: 'StarBloom Evolution',
      }),
    );
  });

  it('rejects invalid enums and invalid hex colors with clear errors', () => {
    expect(() => normalizeVideoRenderSpec({ source: 'invalid' as any })).toThrow(/Invalid source/);
    expect(() => normalizeVideoRenderSpec({ resolution: '8k' as any })).toThrow(/Invalid resolution/);
    expect(() => normalizeVideoRenderSpec({ fps: 120 as any })).toThrow(/Invalid fps/);
    expect(() => normalizeVideoRenderSpec({ backgroundColor: 'not-a-color' })).toThrow(/Invalid backgroundColor/);
  });

  it('registers and retrieves render specs by id', () => {
    const { specId, spec } = registerRenderSpec({
      source: 'project',
      preset: 'dolly',
      resolution: '1080p',
      durationSec: 20,
    });

    expect(specId).toMatch(/^spec_\d+_[0-9a-f]+$/);
    expect(getRenderSpec(specId)).toEqual(spec);
    expect(getRenderSpec('spec_nonexistent')).toBeNull();
  });

  it('discovers Chrome when given an explicit existing executable path', () => {
    const existing = join(process.cwd(), 'package.json');
    expect(existsSync(existing)).toBe(true);
    expect(findChromeBinary(existing)).toBe(existing);
  });

  it('defaults all HUDs to false when omitted', () => {
    expect(normalizeVideoRenderSpec({}).huds).toEqual({
      date: false,
      contrib: false,
      tech: false,
    });
  });

  it('normalizes optional HUD opacity, bgOpacity, and bgBlur with clamping and validation', () => {
    const spec = normalizeVideoRenderSpec(
      { huds: { date: true, contrib: false, bgOpacity: 40, bgBlur: 10 } },
      { huds: { opacity: 150, bgOpacity: -5, bgBlur: 48 } },
    );
    expect(spec.huds).toEqual({
      date: true,
      contrib: false,
      tech: false,
      opacity: 100,
      bgOpacity: 0,
      bgBlur: 24,
    });

    expect(() => normalizeVideoRenderSpec({ huds: { bgOpacity: 'abc' as any } })).toThrow(/Invalid huds\.bgOpacity/);
    expect(() => normalizeVideoRenderSpec({ huds: { bgBlur: 'xyz' as any } })).toThrow(/Invalid huds\.bgBlur/);
  });

  it('merges and validates optional settings overrides while ignoring prototype keys', () => {
    const emptySpec = normalizeVideoRenderSpec({ settings: {} });
    expect(emptySpec.settings).toBeUndefined();

    const spec = normalizeVideoRenderSpec(
      { settings: JSON.parse('{"gridMode":"floor","starCount":500,"__proto__":{"polluted":true}}') },
      { settings: { starCount: 0, showArchitectureMesh: true } },
    );
    expect(spec.settings).toEqual({
      gridMode: 'floor',
      starCount: 0,
      showArchitectureMesh: true,
    });
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();

    expect(() => normalizeVideoRenderSpec({ settings: [] as any })).toThrow(/Invalid settings/);
    expect(() => normalizeVideoRenderSpec({ settings: { starCount: { nested: true } } as any })).toThrow(
      /Invalid settings\.starCount/,
    );
  });

  it('normalizes per-HUD layout/style overrides while preserving boolean backwards compatibility', () => {
    const spec = normalizeVideoRenderSpec(
      {
        huds: {
          date: { visible: true, x: 5, y: 80, width: 30, height: 15, color: '#38bdf8', fontSize: 16, bgBlur: 8 },
          contrib: true,
          tech: { visible: false, bgOpacity: 0 },
        },
      },
      {
        huds: {
          date: { x: 1, bgBlur: 99 },
          contrib: false,
        },
      },
    );

    expect(spec.huds.date).toEqual({
      visible: true,
      x: 1.5,
      y: 80,
      width: 30,
      height: 15,
      color: '#38bdf8',
      fontSize: 16,
      bgBlur: 24,
    });
    expect(spec.huds.contrib).toBe(false);
    expect(spec.huds.tech).toEqual({ visible: false, bgOpacity: 0 });
  });

  it('inlines local overlay image paths into data URLs and validates extension/existence', () => {
    const dir = mkdtempSync(join(tmpdir(), 'starbloom-overlay-'));
    try {
      const svgPath = join(dir, 'logo.svg');
      writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
      const resolved = resolveLocalOverlayImages(
        {
          overlays: [
            { kind: 'logo', src: 'logo.svg', label: 'Local' },
            { kind: 'logo', src: 'data:image/png;base64,AAA', label: 'Inline' },
            { kind: 'logo', src: '/img/logo.svg', label: 'AppAsset' },
          ],
        },
        dir,
      );
      expect(resolved.overlays[0]?.src).toMatch(/^data:image\/svg\+xml;base64,/);
      expect(resolved.overlays[1]?.src).toBe('data:image/png;base64,AAA');
      expect(resolved.overlays[2]?.src).toBe('/img/logo.svg');

      expect(() => resolveLocalOverlayImages({ overlays: [{ kind: 'logo', src: 'missing.png' }] }, dir)).toThrow(
        /not found/,
      );
      expect(() => resolveLocalOverlayImages({ overlays: [{ kind: 'logo', src: 'notes.txt' }] }, dir)).toThrow(
        /Unsupported overlay image extension/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('accepts diff source mode with optional diffBase', () => {
    const spec = normalizeVideoRenderSpec({
      source: 'diff',
      ref: 'WORKTREE',
      diffBase: 'main',
    });
    expect(spec.source).toBe('diff');
    expect(spec.ref).toBe('WORKTREE');
    expect(spec.diffBase).toBe('main');

    const noBase = normalizeVideoRenderSpec({ source: 'diff' });
    expect(noBase.diffBase).toBeUndefined();
  });

  it('accepts developer theme palettes in normalizeVideoRenderSpec', () => {
    for (const theme of ['tokyo-night', 'catppuccin', 'nord', 'gruvbox', 'rose-pine', 'dracula'] as const) {
      expect(normalizeVideoRenderSpec({ theme }).theme).toBe(theme);
    }
  });

  it('preserves corner overlay coordinates and fontSize down to 8pt matching Video Studio clampStageRect', () => {
    const spec = normalizeVideoRenderSpec({
      overlays: [
        { kind: 'text', text: 'Corner', x: 93, y: 94, width: 5, height: 4, fontSize: 8 },
        { kind: 'logo', label: 'StarBloom', x: 93.5, y: 94.5, width: 5, height: 4 },
      ],
    });
    expect(spec.overlays[0]?.x).toBe(93);
    expect(spec.overlays[0]?.y).toBe(94);
    expect(spec.overlays[0]?.width).toBe(5);
    expect(spec.overlays[0]?.fontSize).toBe(8);
    expect(spec.overlays[1]?.x).toBe(93.5);
    expect(spec.overlays[1]?.y).toBe(94.5);
  });
});
