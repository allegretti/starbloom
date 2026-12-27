import { randomBytes } from 'node:crypto';

export const VIDEO_SOURCES = ['timeline', 'project', 'diff'];
export const PROJECT_PRESETS = ['orbit', 'dolly', 'topdown'];
export const VIDEO_RESOLUTIONS = ['480p', '720p', '1080p', '4k'];
export const VIDEO_RESOLUTION_DIMENSIONS = {
  '480p': { width: 854, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '4k': { width: 3840, height: 2160 },
};
export const VIDEO_FORMATS = ['mp4', 'webm'];
export const VIDEO_FPS_OPTIONS = [30, 60];
export const THEME_PRESETS = [
  'deep-space',
  'obsidian',
  'midnight-emerald',
  'minimal-slate',
  'light-studio',
  'tokyo-night',
  'catppuccin',
  'nord',
  'gruvbox',
  'rose-pine',
  'dracula',
];
export const TIMELINE_RANGE_PRESETS = ['all', '24h', '7d', '30d', 'custom'];

const specs = globalThis.__starbloomRenderSpecs ?? (globalThis.__starbloomRenderSpecs = new Map());

function pickEnum(val, allowed, fieldName, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  if (!allowed.includes(val)) {
    throw new Error(`Invalid ${fieldName} "${val}". Expected one of: ${allowed.join(', ')}`);
  }
  return val;
}

function clampPct(n, min, max, fallback) {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Number(Math.max(min, Math.min(max, num)).toFixed(2));
}

function parseOptionalClampedNumber(val, min, max, fieldName) {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid ${fieldName} "${val}". Expected a number between ${min} and ${max}.`);
  }
  return Math.round(Math.max(min, Math.min(max, num)));
}

function parseOptionalClampedFloat(val, min, max, fieldName) {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid ${fieldName} "${val}". Expected a number between ${min} and ${max}.`);
  }
  return Number(Math.max(min, Math.min(max, num)).toFixed(2));
}

function normalizeHudEntry(baseVal, overrideVal, hudName) {
  if (typeof overrideVal === 'boolean') return overrideVal;

  const baseIsObj = baseVal && typeof baseVal === 'object' && !Array.isArray(baseVal);
  const overrideIsObj = overrideVal && typeof overrideVal === 'object' && !Array.isArray(overrideVal);

  if (!baseIsObj && !overrideIsObj) {
    return Boolean(overrideVal ?? baseVal);
  }

  const merged = {
    ...(baseIsObj ? baseVal : typeof baseVal === 'boolean' ? { visible: baseVal } : {}),
    ...(overrideIsObj ? overrideVal : {}),
  };

  const prefix = `huds.${hudName}`;
  const x = parseOptionalClampedFloat(merged.x, 1.5, 95, `${prefix}.x`);
  const y = parseOptionalClampedFloat(merged.y, 1.5, 95, `${prefix}.y`);
  const width = parseOptionalClampedFloat(merged.width, 5, 97, `${prefix}.width`);
  const height = parseOptionalClampedFloat(merged.height, 4, 97, `${prefix}.height`);
  const fontSize = parseOptionalClampedNumber(merged.fontSize, 8, 96, `${prefix}.fontSize`);
  const opacity = parseOptionalClampedNumber(merged.opacity, 10, 100, `${prefix}.opacity`);
  const bgOpacity = parseOptionalClampedNumber(merged.bgOpacity, 0, 100, `${prefix}.bgOpacity`);
  const bgBlur = parseOptionalClampedNumber(merged.bgBlur, 0, 24, `${prefix}.bgBlur`);
  const color = typeof merged.color === 'string' && merged.color.trim() ? merged.color.trim() : undefined;

  return {
    visible: merged.visible !== false,
    ...(x !== undefined ? { x } : {}),
    ...(y !== undefined ? { y } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(bgOpacity !== undefined ? { bgOpacity } : {}),
    ...(bgBlur !== undefined ? { bgBlur } : {}),
  };
}

const FORBIDDEN_SETTINGS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function normalizeSettingsPatch(raw) {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid settings. Expected a JSON object of StarBloomSettings overrides.');
  }
  const clean = {};
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_SETTINGS_KEYS.has(key)) continue;
    if (typeof value === 'boolean' || typeof value === 'string') {
      clean[key] = value;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = value;
    } else {
      throw new Error(`Invalid settings.${key}. Expected a boolean, string, or finite number.`);
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function normalizeHex(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) {
    throw new Error(`Invalid backgroundColor "${raw}". Expected a hex color like #070a18 or #ffffff.`);
  }
  return trimmed.toLowerCase();
}

function normalizeOverlay(item, idx) {
  if (!item || typeof item !== 'object') {
    throw new Error(`Overlay at index ${idx} must be an object`);
  }
  const kind = item.kind === 'logo' ? 'logo' : 'text';
  if (kind === 'text') {
    const text = typeof item.text === 'string' && item.text.trim() ? item.text : 'Text';
    return {
      id: typeof item.id === 'string' && item.id ? item.id : `spec-text-${idx + 1}`,
      kind: 'text',
      text,
      x: clampPct(item.x, 1.5, 95, 4),
      y: clampPct(item.y, 1.5, 95, 6 + idx * 8),
      width: clampPct(item.width, 4, 97, 36),
      height: clampPct(item.height, 4, 97, 10),
      fontSize: Math.max(8, Math.min(96, Number(item.fontSize) || 24)),
      fontFamily:
        typeof item.fontFamily === 'string' && item.fontFamily ? item.fontFamily : 'Inter, -apple-system, sans-serif',
      bold: item.bold !== false,
      italic: Boolean(item.italic),
      underline: Boolean(item.underline),
      textAlign: ['left', 'center', 'right', 'justify'].includes(item.textAlign) ? item.textAlign : 'left',
      color: typeof item.color === 'string' && item.color ? item.color : '#f8fafc',
      opacity: Math.max(10, Math.min(100, Number(item.opacity) || 100)),
    };
  }

  return {
    id: typeof item.id === 'string' && item.id ? item.id : `spec-logo-${idx + 1}`,
    kind: 'logo',
    src: typeof item.src === 'string' && item.src ? item.src : undefined,
    label: typeof item.label === 'string' && item.label ? item.label : 'StarBloom',
    x: clampPct(item.x, 1.5, 95, 4),
    y: clampPct(item.y, 1.5, 95, 5),
    width: clampPct(item.width, 4, 97, 14),
    height: clampPct(item.height, 4, 97, 8),
    fontSize: 14,
    color: typeof item.color === 'string' && item.color ? item.color : '#ec4899',
    opacity: Math.max(10, Math.min(100, Number(item.opacity) || 96)),
  };
}

/**
 * Normalizes and validates a VideoRenderSpec merged with optional CLI overrides.
 * Throws a descriptive error if an invalid enum or option is supplied.
 */
export function normalizeVideoRenderSpec(raw = {}, cliOverrides = {}) {
  const base = raw && typeof raw === 'object' ? raw : {};
  const merged = { ...base };

  for (const [k, v] of Object.entries(cliOverrides || {})) {
    if (v !== undefined) {
      merged[k] = v;
    }
  }

  const source = pickEnum(merged.source, VIDEO_SOURCES, 'source', 'timeline');
  const preset = pickEnum(merged.preset, PROJECT_PRESETS, 'preset', 'orbit');
  const resolution = pickEnum(merged.resolution, VIDEO_RESOLUTIONS, 'resolution', '1080p');
  const format = pickEnum(merged.format, VIDEO_FORMATS, 'format', 'mp4');

  const rawFps = merged.fps === undefined || merged.fps === null ? 60 : Number(merged.fps);
  if (!VIDEO_FPS_OPTIONS.includes(rawFps)) {
    throw new Error(`Invalid fps "${merged.fps}". Expected 30 or 60.`);
  }

  let durationSec;
  if (merged.durationSec !== undefined && merged.durationSec !== null && merged.durationSec !== '') {
    const parsedDur = Number(merged.durationSec);
    if (!Number.isFinite(parsedDur) || parsedDur <= 0) {
      throw new Error(`Invalid durationSec "${merged.durationSec}". Expected a positive number of seconds.`);
    }
    durationSec = Math.max(1, Math.min(3600, Math.round(parsedDur)));
  }

  const theme = merged.theme !== undefined ? pickEnum(merged.theme, THEME_PRESETS, 'theme', undefined) : undefined;
  const backgroundColor = normalizeHex(merged.backgroundColor);

  const baseSettings = normalizeSettingsPatch(base.settings);
  const overrideSettings = normalizeSettingsPatch(cliOverrides.settings);
  const mergedSettings =
    baseSettings || overrideSettings ? { ...(baseSettings ?? {}), ...(overrideSettings ?? {}) } : undefined;

  const rawTimeline = {
    ...(base.timeline && typeof base.timeline === 'object' ? base.timeline : {}),
    ...(cliOverrides.timeline && typeof cliOverrides.timeline === 'object' ? cliOverrides.timeline : {}),
  };

  const timelinePreset = pickEnum(rawTimeline.preset, TIMELINE_RANGE_PRESETS, 'timeline.preset', 'all');
  const timeline = {
    preset: timelinePreset,
    since: typeof rawTimeline.since === 'string' && rawTimeline.since ? rawTimeline.since : null,
    until: typeof rawTimeline.until === 'string' && rawTimeline.until ? rawTimeline.until : null,
    startSha: typeof rawTimeline.startSha === 'string' && rawTimeline.startSha ? rawTimeline.startSha : null,
    endSha: typeof rawTimeline.endSha === 'string' && rawTimeline.endSha ? rawTimeline.endSha : null,
    author: typeof rawTimeline.author === 'string' && rawTimeline.author ? rawTimeline.author : null,
    query: typeof rawTimeline.query === 'string' ? rawTimeline.query : '',
  };

  const baseHuds = base.huds && typeof base.huds === 'object' ? base.huds : {};
  const overrideHuds = cliOverrides.huds && typeof cliOverrides.huds === 'object' ? cliOverrides.huds : {};
  const rawHuds = { ...baseHuds, ...overrideHuds };
  const hudOpacity = parseOptionalClampedNumber(rawHuds.opacity, 10, 100, 'huds.opacity');
  const hudBgOpacity = parseOptionalClampedNumber(rawHuds.bgOpacity, 0, 100, 'huds.bgOpacity');
  const hudBgBlur = parseOptionalClampedNumber(rawHuds.bgBlur, 0, 24, 'huds.bgBlur');
  const huds = {
    date: normalizeHudEntry(baseHuds.date, overrideHuds.date, 'date'),
    contrib: normalizeHudEntry(baseHuds.contrib, overrideHuds.contrib, 'contrib'),
    tech: normalizeHudEntry(baseHuds.tech, overrideHuds.tech, 'tech'),
    ...(hudOpacity !== undefined ? { opacity: hudOpacity } : {}),
    ...(hudBgOpacity !== undefined ? { bgOpacity: hudBgOpacity } : {}),
    ...(hudBgBlur !== undefined ? { bgBlur: hudBgBlur } : {}),
  };

  const overlaysInput = Array.isArray(merged.overlays) ? merged.overlays : [];
  const overlays = overlaysInput.map((item, idx) => normalizeOverlay(item, idx));

  if (typeof cliOverrides.title === 'string' && cliOverrides.title.trim()) {
    overlays.unshift(
      normalizeOverlay(
        {
          id: 'spec-cli-title',
          kind: 'text',
          text: cliOverrides.title.trim(),
          x: 3.5,
          y: 4,
          width: 45,
          height: 10,
          fontSize: 28,
          bold: true,
        },
        0,
      ),
    );
  }

  const ref = typeof merged.ref === 'string' && merged.ref.trim() ? merged.ref.trim() : 'HEAD';
  const diffBase = typeof merged.diffBase === 'string' && merged.diffBase.trim() ? merged.diffBase.trim() : undefined;

  return {
    source,
    preset,
    resolution,
    fps: rawFps,
    format,
    ref,
    ...(diffBase ? { diffBase } : {}),
    ...(durationSec !== undefined ? { durationSec } : {}),
    ...(theme ? { theme } : {}),
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(mergedSettings ? { settings: mergedSettings } : {}),
    timeline,
    huds,
    overlays,
    ...(typeof merged.output === 'string' && merged.output.trim() ? { output: merged.output.trim() } : {}),
  };
}

/**
 * Cleans up render specs older than `maxAgeMs` (default 1 hour).
 */
export function cleanupOldSpecs(maxAgeMs = 3600000) {
  const now = Date.now();
  for (const [id, entry] of specs.entries()) {
    if (now - entry.createdAt > maxAgeMs) {
      specs.delete(id);
    }
  }
}

/**
 * Normalizes and registers a render spec in memory for `/video?specId=...` hydration.
 */
export function registerRenderSpec(rawSpec = {}) {
  cleanupOldSpecs();
  const spec = normalizeVideoRenderSpec(rawSpec);
  const specId = `spec_${Date.now()}_${randomBytes(4).toString('hex')}`;
  specs.set(specId, { spec, createdAt: Date.now() });
  return { specId, spec };
}

/**
 * Retrieves a previously registered render spec by ID.
 */
export function getRenderSpec(specId) {
  if (!specId || typeof specId !== 'string') return null;
  const entry = specs.get(specId);
  return entry ? entry.spec : null;
}
