import type { TechConfig } from '@/config/techIcons';

export type VideoSource = 'timeline' | 'project' | 'diff';
export type ProjectCameraPreset = 'orbit' | 'dolly' | 'topdown';
export type StageHudType = 'date' | 'contrib' | 'tech';
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type VideoResolution = '480p' | '720p' | '1080p' | '4k';

export const VIDEO_RESOLUTION_DIMS: Record<VideoResolution, { width: number; height: number; label: string }> = {
  '480p': { width: 854, height: 480, label: '480p (SD)' },
  '720p': { width: 1280, height: 720, label: '720p (HD)' },
  '1080p': { width: 1920, height: 1080, label: '1080p (Full HD)' },
  '4k': { width: 3840, height: 2160, label: '4K (UHD)' },
};

export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VideoStageLayerBase extends StageRect {
  id: string;
  opacity: number;
  color: string;
  fontSize: number;
  visible: boolean;
}

export interface TextStageLayer extends VideoStageLayerBase {
  kind: 'text';
  text: string;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: TextAlign;
}

export interface LogoStageLayer extends VideoStageLayerBase {
  kind: 'logo';
  src?: string;
  label: string;
}

export const DEFAULT_HUD_BG_OPACITY = 82;
export const DEFAULT_HUD_BG_BLUR = 16;

export interface HudStageLayer extends VideoStageLayerBase {
  kind: 'hud';
  hudType: StageHudType;
  bgOpacity: number;
  bgBlur: number;
}

export type VideoStageLayer = TextStageLayer | LogoStageLayer | HudStageLayer;

export interface TechStackEntry {
  name: string;
  count: number;
  pct: number;
  color: string;
}

export interface VideoStudioContributor {
  name: string;
  count: number;
  color?: string;
}

export interface PersistedTimelineState {
  startSha?: string | null;
  endSha?: string | null;
  author?: string | null;
  query?: string;
}

export const STAGE_SAFE_MARGIN_PCT = 1.5;

/**
 * Clamps normalized rectangle coordinates (`0..100%`) so overlays and Stage HUDs
 * never render or drift outside the visible stage viewport.
 */
export function clampStageRect(rect: StageRect, minW = 5, minH = 4, margin = STAGE_SAFE_MARGIN_PCT): StageRect {
  const maxAllowedW = Math.max(minW, 100 - margin * 2);
  const maxAllowedH = Math.max(minH, 100 - margin * 2);
  const width = Math.max(minW, Math.min(maxAllowedW, Number.isFinite(rect.width) ? rect.width : minW));
  const height = Math.max(minH, Math.min(maxAllowedH, Number.isFinite(rect.height) ? rect.height : minH));
  const maxX = Math.max(margin, 100 - width - margin);
  const maxY = Math.max(margin, 100 - height - margin);
  const x = Math.max(margin, Math.min(maxX, Number.isFinite(rect.x) ? rect.x : margin));
  const y = Math.max(margin, Math.min(maxY, Number.isFinite(rect.y) ? rect.y : margin));
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
  };
}

export const HUD_PAD_X = 12;
export const HUD_PAD_Y = 10;
export const HUD_HEADER_HEIGHT = 22;
export const HUD_ROW_HEIGHT = 20;
export const HUD_MAX_TOP_COUNT = 15;

/**
 * Computes how many ranked rows fit cleanly inside a 720p-logical HUD box height
 * (clamped 1..15, zero scrollbar), using the exact same layout metrics as both
 * `StageOverlayEditor` (preview) and `drawStageHudLayer` (exported video).
 */
export function computeHudTopCount(heightPx: number): number {
  if (!Number.isFinite(heightPx)) return 3;
  const available = heightPx - HUD_PAD_Y * 2 - HUD_HEADER_HEIGHT;
  return Math.max(1, Math.min(HUD_MAX_TOP_COUNT, Math.floor(available / HUD_ROW_HEIGHT)));
}

/**
 * Aggregates a project scan map into sorted percentage entries for Top Tech Stack HUD.
 */
export function computeTechStackStats(scan: Record<string, TechConfig> | null | undefined): TechStackEntry[] {
  if (!scan) return [];
  const counts = new Map<string, { name: string; count: number; color: string }>();

  for (const cfg of Object.values(scan)) {
    if (!cfg || cfg.kind === 'group' || cfg.kind === 'folder') continue;
    const rawIcon = cfg.icon && cfg.icon !== 'default' && cfg.icon !== 'file' ? cfg.icon : null;
    const key = rawIcon || cfg.kind;
    if (!rawIcon && cfg.kind === 'file') continue;

    const label = rawIcon
      ? rawIcon.charAt(0).toUpperCase() + rawIcon.slice(1)
      : cfg.kind === 'dep'
        ? 'Dependencies'
        : cfg.kind === 'devDep'
          ? 'Dev Deps'
          : 'Configs';
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        name: label,
        count: 1,
        color: cfg.color || '#f43f5e',
      });
    }
  }

  const total = Array.from(counts.values()).reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return [];

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .map((item) => ({
      name: item.name,
      count: item.count,
      pct: Math.max(1, Math.round((item.count / total) * 100)),
      color: item.color,
    }));
}

/**
 * Default Video Studio layers: all 3 Stage HUDs positioned cleanly inside safe stage bounds,
 * disabled by default (users and agents opt in explicitly). Zero hardcoded title card.
 */
export function createDefaultStageLayers(): VideoStageLayer[] {
  return [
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
      bgOpacity: DEFAULT_HUD_BG_OPACITY,
      bgBlur: DEFAULT_HUD_BG_BLUR,
      visible: false,
    },
    {
      id: 'hud-contrib',
      kind: 'hud',
      hudType: 'contrib',
      x: 78.5,
      y: 3,
      width: 19,
      height: 25,
      fontSize: 12,
      color: '#ec4899',
      opacity: 92,
      bgOpacity: DEFAULT_HUD_BG_OPACITY,
      bgBlur: DEFAULT_HUD_BG_BLUR,
      visible: false,
    },
    {
      id: 'hud-tech',
      kind: 'hud',
      hudType: 'tech',
      x: 78.5,
      y: 72,
      width: 19,
      height: 25,
      fontSize: 12,
      color: '#ec4899',
      opacity: 92,
      bgOpacity: DEFAULT_HUD_BG_OPACITY,
      bgBlur: DEFAULT_HUD_BG_BLUR,
      visible: false,
    },
  ];
}

export function buildVideoExportFilename(
  projectTitle: string | undefined,
  source: string,
  dateStr: string,
  ext: 'mp4' | 'webm',
): string {
  const slug = (projectTitle ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  const base = slug || 'starbloom';
  return `${base}-${source}-${dateStr}.${ext}`;
}
