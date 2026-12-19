import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getRenderSpec, normalizeVideoRenderSpec, registerRenderSpec } from '../../server/videoSpec.mjs';
import { findChromeBinary } from '../../server/headlessRender.mjs';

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

  it('normalizes optional HUD opacity, bgOpacity, and bgBlur with clamping and validation', () => {
    const spec = normalizeVideoRenderSpec(
      { huds: { date: true, contrib: false, bgOpacity: 40, bgBlur: 10 } },
      { huds: { opacity: 150, bgOpacity: -5, bgBlur: 48 } },
    );
    expect(spec.huds).toEqual({
      date: true,
      contrib: false,
      tech: true,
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
});
