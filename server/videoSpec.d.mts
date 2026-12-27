export type VideoSpecSource = 'timeline' | 'project' | 'diff';
export type VideoSpecPreset = 'orbit' | 'dolly' | 'topdown';
export type VideoSpecResolution = '480p' | '720p' | '1080p' | '4k';
export type VideoSpecFormat = 'mp4' | 'webm';
export type VideoSpecFps = 30 | 60;
export type VideoSpecThemePreset =
  | 'deep-space'
  | 'obsidian'
  | 'midnight-emerald'
  | 'minimal-slate'
  | 'light-studio'
  | 'tokyo-night'
  | 'catppuccin'
  | 'nord'
  | 'gruvbox'
  | 'rose-pine'
  | 'dracula';
export type VideoSpecTimelinePreset = 'all' | '24h' | '7d' | '30d' | 'custom';

export interface VideoSpecOverlay {
  id: string;
  kind: 'text' | 'logo';
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  opacity: number;
  text?: string;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  src?: string;
  label?: string;
}

export interface VideoSpecHudOverride {
  visible?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
  fontSize?: number;
  opacity?: number;
  bgOpacity?: number;
  bgBlur?: number;
}

export interface VideoRenderSpec {
  source: VideoSpecSource;
  preset: VideoSpecPreset;
  resolution: VideoSpecResolution;
  fps: VideoSpecFps;
  format: VideoSpecFormat;
  ref: string;
  diffBase?: string;
  durationSec?: number;
  theme?: VideoSpecThemePreset;
  backgroundColor?: string;
  settings?: Record<string, boolean | number | string>;
  timeline: {
    preset: VideoSpecTimelinePreset;
    since: string | null;
    until: string | null;
    startSha: string | null;
    endSha: string | null;
    author: string | null;
    query: string;
  };
  huds: {
    date: boolean | VideoSpecHudOverride;
    contrib: boolean | VideoSpecHudOverride;
    tech: boolean | VideoSpecHudOverride;
    opacity?: number;
    bgOpacity?: number;
    bgBlur?: number;
  };
  overlays: VideoSpecOverlay[];
  output?: string;
}

export interface VideoRenderSpecOverrides extends Partial<Omit<VideoRenderSpec, 'timeline' | 'huds'>> {
  timeline?: Partial<VideoRenderSpec['timeline']>;
  huds?: Partial<VideoRenderSpec['huds']>;
  title?: string;
}

export declare const VIDEO_SOURCES: VideoSpecSource[];
export declare const PROJECT_PRESETS: VideoSpecPreset[];
export declare const VIDEO_RESOLUTIONS: VideoSpecResolution[];
export declare const VIDEO_RESOLUTION_DIMENSIONS: Record<VideoSpecResolution, { width: number; height: number }>;
export declare const VIDEO_FORMATS: VideoSpecFormat[];
export declare const VIDEO_FPS_OPTIONS: VideoSpecFps[];
export declare const THEME_PRESETS: VideoSpecThemePreset[];
export declare const TIMELINE_RANGE_PRESETS: VideoSpecTimelinePreset[];

export declare function normalizeVideoRenderSpec(
  raw?: Partial<VideoRenderSpec> | Record<string, unknown>,
  cliOverrides?: VideoRenderSpecOverrides | Record<string, unknown>,
): VideoRenderSpec;

export declare function cleanupOldSpecs(maxAgeMs?: number): void;
export declare function registerRenderSpec(rawSpec?: Partial<VideoRenderSpec> | Record<string, unknown>): {
  specId: string;
  spec: VideoRenderSpec;
};
export declare function getRenderSpec(specId: string): VideoRenderSpec | null;
