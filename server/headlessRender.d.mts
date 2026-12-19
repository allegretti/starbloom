import type { VideoRenderSpec } from './videoSpec.mjs';

export interface HeadlessRenderProgress {
  status: string;
  frame: number;
  totalFrames: number;
}

export interface HeadlessRenderOptions {
  projectPath: string;
  spec?: Partial<VideoRenderSpec> | Record<string, unknown>;
  outputPath?: string;
  chromePath?: string;
  timeoutMs?: number;
  onProgress?: (progress: HeadlessRenderProgress) => void;
  outDir?: string;
}

export interface HeadlessRenderResult {
  ok: true;
  outputPath: string;
  durationMs: number;
  spec: VideoRenderSpec;
  frames: number | null;
}

export declare function findChromeBinary(explicitPath?: string | null): string | null;
export declare function resolveLocalOverlayImages<T extends { overlays?: Array<{ kind?: string; src?: string }> }>(
  spec: T,
  baseDir: string,
): T;
export declare function renderVideoHeadless(options: HeadlessRenderOptions): Promise<HeadlessRenderResult>;
