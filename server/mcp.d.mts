import type { VideoRenderSpec } from './videoSpec.mjs';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpServerOptions {
  version?: string;
  defaultTarget?: string;
  outDir?: string;
  deps?: {
    existsSync?: (path: string) => boolean;
    scanProject?: (projectPath: string, ref?: string) => Promise<Record<string, unknown>>;
    listBranches?: (projectPath: string) => Promise<{ isGit?: boolean; local: string[]; remote: string[] }>;
    readTimeline?: (
      projectPath: string,
      options?: { ref?: string; limit?: number; since?: string; until?: string },
    ) => Promise<{ isGit?: boolean; commits: unknown[]; hasMore: boolean }>;
    findChromeBinary?: (explicitPath?: string | null) => string | null;
    getFfmpegPath?: () => Promise<string | null>;
    getFfmpegInstallInfo?: () => { manager: string; command: string; args: string[]; label: string };
    renderVideoHeadless?: (options: {
      projectPath: string;
      spec: VideoRenderSpec;
      outputPath?: string;
      chromePath?: string;
      timeoutMs?: number;
    }) => Promise<unknown>;
    runAudit?: (options?: { projectPath?: string; fresh?: boolean }) => Promise<Record<string, unknown>>;
    outIndexPath?: string;
  };
}

export interface McpStdioOptions extends McpServerOptions {
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
}

export declare const MCP_PROTOCOL_VERSION: '2024-11-05';
export declare const MCP_TOOLS: McpToolDefinition[];

export declare function createMcpServer(options?: McpServerOptions): {
  handleMessage: (msg: unknown) => Promise<JsonRpcResponse | null>;
  handleLine: (line: string) => Promise<JsonRpcResponse | null>;
};

export declare function startMcpStdioServer(options?: McpStdioOptions): {
  close: () => void;
  closed: Promise<void>;
};
