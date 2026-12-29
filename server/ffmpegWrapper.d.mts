export declare function getFfmpegPath(): Promise<string | null>;
export declare function hasFfmpeg(): Promise<boolean>;
export declare function resetFfmpegCache(): void;

export interface FfmpegInstallInfo {
  manager: string;
  command: string;
  args: string[];
  label: string;
}

export declare function getFfmpegInstallInfo(platform?: string): FfmpegInstallInfo;

export interface InstallFfmpegOptions {
  platform?: string;
  stdio?: 'inherit' | 'pipe' | 'ignore';
  spawnFn?: any;
}

export interface InstallFfmpegResult {
  ok: boolean;
  code?: number;
  error?: string;
  label: string;
}

export declare function installFfmpeg(options?: InstallFfmpegOptions): Promise<InstallFfmpegResult>;

export declare const DEFAULT_FFMPEG_TIMEOUT_MS: number;

export interface RunFfmpegOptions {
  timeout?: number;
  spawnFn?: any;
  label?: string;
  onProgress?: (progress: { frame: number }) => void;
}

export declare function runFfmpeg(
  ffmpegPath: string,
  args: string[],
  options?: RunFfmpegOptions,
): Promise<ConvertResult>;

export interface ConvertOptions {
  fps?: number;
  timeout?: number;
  spawnFn?: any;
}

export interface ConvertResult {
  ok: boolean;
  durationMs: number;
  error?: string;
}

export declare function convertToMp4(
  inputPath: string,
  outputPath: string,
  options?: ConvertOptions,
): Promise<ConvertResult>;

export interface AssembleOptions {
  fps?: number;
  format?: 'mp4' | 'webm';
  timeout?: number;
  spawnFn?: any;
  onProgress?: (progress: { frame: number }) => void;
}

export declare function assembleFrames(
  framesPattern: string,
  outputPath: string,
  options?: AssembleOptions,
): Promise<ConvertResult>;
