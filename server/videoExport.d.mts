export interface ExportJobOptions {
  format?: 'mp4' | 'webm';
  fps?: number;
}

export interface ExportJobStatus {
  id: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  format: 'mp4' | 'webm';
  progress: number;
  hasOutput: boolean;
  error?: string | null;
  createdAt: number;
}

export declare function createExportJob(options?: ExportJobOptions): string;
export declare function getExportJob(id: string): ExportJobStatus | null;
export declare function getJobOutputPath(id: string): string | null;
export declare function processVideoUpload(id: string, buffer: Buffer): Promise<{ ok: boolean; outputPath: string }>;
export declare function saveFrame(id: string, frameIndex: number, buffer: Buffer): void;
export declare function finalizeFrameAssembly(id: string, totalFrames: number): Promise<{ ok: boolean; outputPath: string }>;
export declare function deleteExportJob(id: string): void;
export declare function cleanupOldJobs(maxAgeMs?: number): void;
export declare function resolveDownloadFilename(requestedName: string | undefined, jobId: string, ext: 'mp4' | 'webm'): string;
