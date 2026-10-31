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

export interface ConvertOptions {
  fps?: number;
  timeout?: number;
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
}

export declare function assembleFrames(
  framesPattern: string,
  outputPath: string,
  options?: AssembleOptions,
): Promise<ConvertResult>;
