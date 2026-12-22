import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import * as readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { scanProject } from '../scripts/scanProject.mjs';
import { runAudit } from './audit.mjs';
import { runComplexityAnalysis } from './complexity/index.mjs';
import { getFfmpegInstallInfo, getFfmpegPath } from './ffmpegWrapper.mjs';
import { assertSafeRef, listBranches, readTimeline } from './git.mjs';
import { findChromeBinary, renderVideoHeadless } from './headlessRender.mjs';
import { runOutdated } from './outdated.mjs';
import {
  PROJECT_PRESETS,
  THEME_PRESETS,
  TIMELINE_RANGE_PRESETS,
  VIDEO_FORMATS,
  VIDEO_FPS_OPTIONS,
  VIDEO_RESOLUTIONS,
  VIDEO_SOURCES,
  normalizeVideoRenderSpec,
} from './videoSpec.mjs';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT_INDEX_PATH = join(packageRoot, 'out', 'index.html');

export const MCP_PROTOCOL_VERSION = '2024-11-05';

export const MCP_TOOLS = [
  {
    name: 'starbloom_scan_project',
    description:
      'Scan a Node.js repository (dependencies, scripts, configs, folders, and files) at WORKTREE or a specific git ref and return architecture metrics and optionally the full node map.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the Node.js project root (defaults to the server working directory).',
        },
        ref: {
          type: 'string',
          description: 'Optional git branch, tag, commit SHA, or "WORKTREE" (default).',
        },
        includeNodes: {
          type: 'boolean',
          description: 'Include the full Record<nodeId, TechConfig> node map in the response (can be large).',
        },
      },
    },
  },
  {
    name: 'starbloom_get_timeline',
    description: 'Read git commit history for a repository, with author breakdown and optional ref/date filters.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the Node.js project root (defaults to the server working directory).',
        },
        ref: {
          type: 'string',
          description: 'Optional git ref or branch to inspect (defaults to HEAD).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 500,
          description: 'Maximum number of commits to return (default: 50, max: 500).',
        },
        since: {
          type: 'string',
          description: 'Optional ISO-8601 start date/time filter.',
        },
        until: {
          type: 'string',
          description: 'Optional ISO-8601 end date/time filter.',
        },
      },
    },
  },
  {
    name: 'starbloom_check_capabilities',
    description:
      'Check local Chrome/Chromium, FFmpeg, and static UI build availability along with supported StarBloom video render parameters.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        chromePath: {
          type: 'string',
          description: 'Optional explicit path to a Chrome/Chromium executable to verify.',
        },
      },
    },
  },
  {
    name: 'starbloom_render_video',
    description:
      'Render a frame-exact headless MP4 or WebM StarBloom video (timeline replay, project 3D camera showcase, or visual git diff) with customizable resolution, theme, settings, Stage HUDs, and text/logo overlays.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the project or repository root directory.',
        },
        outputPath: {
          type: 'string',
          description: 'Destination video file path (e.g. ./starbloom-demo.mp4).',
        },
        source: {
          type: 'string',
          enum: VIDEO_SOURCES,
          description: 'Video source mode ("timeline", "project", or "diff").',
        },
        diffBase: {
          type: 'string',
          description: 'Base git ref to compare against when source is "diff" (e.g. "main" or "HEAD~1").',
        },
        preset: {
          type: 'string',
          enum: PROJECT_PRESETS,
          description: 'Camera preset when source is "project" ("orbit", "dolly", or "topdown").',
        },
        resolution: {
          type: 'string',
          enum: VIDEO_RESOLUTIONS,
          description: 'Target video resolution ("480p", "720p", "1080p", or "4k").',
        },
        fps: {
          type: 'integer',
          enum: VIDEO_FPS_OPTIONS,
          description: 'Target frame rate (30 or 60).',
        },
        format: {
          type: 'string',
          enum: VIDEO_FORMATS,
          description: 'Container format ("mp4" or "webm").',
        },
        ref: {
          type: 'string',
          description: 'Git ref or branch to render (default: "HEAD").',
        },
        range: {
          type: 'string',
          enum: TIMELINE_RANGE_PRESETS,
          description: 'Timeline date range preset ("all", "24h", "7d", "30d", or "custom").',
        },
        since: {
          type: 'string',
          description: 'Optional ISO-8601 timeline start filter.',
        },
        until: {
          type: 'string',
          description: 'Optional ISO-8601 timeline end filter.',
        },
        author: {
          type: 'string',
          description: 'Optional timeline author name filter.',
        },
        startSha: {
          type: 'string',
          description: 'Optional starting commit SHA for timeline replay.',
        },
        endSha: {
          type: 'string',
          description: 'Optional ending commit SHA for timeline replay.',
        },
        query: {
          type: 'string',
          description: 'Optional search query to filter timeline commits by message or author.',
        },
        durationSec: {
          type: 'number',
          minimum: 1,
          description: 'Optional video duration override in seconds.',
        },
        theme: {
          type: 'string',
          enum: THEME_PRESETS,
          description: 'Stage visual theme preset.',
        },
        backgroundColor: {
          type: 'string',
          description: 'Custom hex background color (e.g. "#e8ecf2").',
        },
        settings: {
          type: 'object',
          description:
            'Optional StarBloomSettings overrides (same keys as Settings → Profiles JSON export, e.g. gridMode, starCount, iconStyle, labelMode, showArchitectureMesh, assemblyDelay, timelineIdleSkip).',
          additionalProperties: {
            oneOf: [{ type: 'boolean' }, { type: 'number' }, { type: 'string' }],
          },
        },
        title: {
          type: 'string',
          description: 'Convenience top-left title overlay text.',
        },
        huds: {
          type: 'object',
          additionalProperties: false,
          properties: {
            date: {
              oneOf: [
                { type: 'boolean' },
                {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    visible: { type: 'boolean' },
                    x: { type: 'number', minimum: 1.5, maximum: 95 },
                    y: { type: 'number', minimum: 1.5, maximum: 95 },
                    width: { type: 'number', minimum: 5, maximum: 97 },
                    height: { type: 'number', minimum: 4, maximum: 97 },
                    color: { type: 'string' },
                    fontSize: { type: 'number', minimum: 8, maximum: 96 },
                    opacity: { type: 'number', minimum: 10, maximum: 100 },
                    bgOpacity: { type: 'number', minimum: 0, maximum: 100 },
                    bgBlur: { type: 'number', minimum: 0, maximum: 24 },
                  },
                },
              ],
            },
            contrib: {
              oneOf: [
                { type: 'boolean' },
                {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    visible: { type: 'boolean' },
                    x: { type: 'number', minimum: 1.5, maximum: 95 },
                    y: { type: 'number', minimum: 1.5, maximum: 95 },
                    width: { type: 'number', minimum: 5, maximum: 97 },
                    height: { type: 'number', minimum: 4, maximum: 97 },
                    color: { type: 'string' },
                    fontSize: { type: 'number', minimum: 8, maximum: 96 },
                    opacity: { type: 'number', minimum: 10, maximum: 100 },
                    bgOpacity: { type: 'number', minimum: 0, maximum: 100 },
                    bgBlur: { type: 'number', minimum: 0, maximum: 24 },
                  },
                },
              ],
            },
            tech: {
              oneOf: [
                { type: 'boolean' },
                {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    visible: { type: 'boolean' },
                    x: { type: 'number', minimum: 1.5, maximum: 95 },
                    y: { type: 'number', minimum: 1.5, maximum: 95 },
                    width: { type: 'number', minimum: 5, maximum: 97 },
                    height: { type: 'number', minimum: 4, maximum: 97 },
                    color: { type: 'string' },
                    fontSize: { type: 'number', minimum: 8, maximum: 96 },
                    opacity: { type: 'number', minimum: 10, maximum: 100 },
                    bgOpacity: { type: 'number', minimum: 0, maximum: 100 },
                    bgBlur: { type: 'number', minimum: 0, maximum: 24 },
                  },
                },
              ],
            },
            opacity: {
              type: 'number',
              minimum: 10,
              maximum: 100,
              description: 'Overall Stage HUD layer opacity percentage (10-100).',
            },
            bgOpacity: {
              type: 'number',
              minimum: 0,
              maximum: 100,
              description: 'Stage HUD card background opacity percentage (0-100, default 82).',
            },
            bgBlur: {
              type: 'number',
              minimum: 0,
              maximum: 24,
              description: 'Stage HUD card backdrop blur radius in pixels (0-24, default 16).',
            },
          },
        },
        overlays: {
          type: 'array',
          description:
            'Custom VideoSpecOverlay items (text or logo overlays positioned on a 0..100 normalized canvas).',
          items: { type: 'object' },
        },
        chromePath: {
          type: 'string',
          description: 'Optional explicit Chrome/Chromium executable path.',
        },
        timeoutMs: {
          type: 'integer',
          minimum: 1000,
          description: 'Render timeout in milliseconds.',
        },
      },
    },
  },
  {
    name: 'starbloom_audit_security',
    description:
      'Run the multi-engine dependency vulnerability audit for a Node.js project and return summary counts and top advisories.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the project or repository root directory.',
        },
        fresh: {
          type: 'boolean',
          description: 'Bypass the short in-memory audit cache.',
        },
      },
    },
  },
  {
    name: 'starbloom_check_outdated',
    description:
      'Inspect direct dependencies and devDependencies for outdated major/minor/patch updates, stale releases, and deprecations.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the project or repository root directory.',
        },
        fresh: {
          type: 'boolean',
          description: 'Bypass the short in-memory outdated cache.',
        },
      },
    },
  },
  {
    name: 'starbloom_analyze_complexity',
    description: 'Analyze JS/TS cognitive complexity and git-churn hotspots across a Node.js project using oxc-parser.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        projectPath: {
          type: 'string',
          description: 'Path to the project or repository root directory.',
        },
        threshold: {
          type: 'integer',
          minimum: 1,
          maximum: 200,
          description: 'Cognitive complexity threshold per function (default: 15).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of hotspot files to return (default: 25).',
        },
        fresh: {
          type: 'boolean',
          description: 'Bypass the SHA-keyed analysis cache.',
        },
      },
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
  const error = data === undefined ? { code, message } : { code, message, data };
  return { jsonrpc: '2.0', id: id ?? null, error };
}

function resolveProjectPath(rawPath, defaultTarget) {
  if (rawPath !== undefined && typeof rawPath !== 'string') {
    throw new Error('projectPath must be a string');
  }
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  return trimmed ? resolve(defaultTarget, trimmed) : resolve(defaultTarget);
}

function assertProjectDir(projectPath, existsFn) {
  if (!existsFn(projectPath)) {
    throw new Error(`Project directory not found: ${projectPath}`);
  }
}

function summarizeScan(scan) {
  const countsByKind = {};
  const iconCounts = new Map();
  const scripts = [];
  let totalNodes = 0;

  for (const [nodeId, node] of Object.entries(scan || {})) {
    if (!node || typeof node !== 'object') continue;
    totalNodes += 1;
    const kind = typeof node.kind === 'string' ? node.kind : 'unknown';
    countsByKind[kind] = (countsByKind[kind] || 0) + 1;

    if (typeof node.icon === 'string' && node.icon) {
      iconCounts.set(node.icon, (iconCounts.get(node.icon) || 0) + 1);
    }

    if (nodeId.startsWith('script:')) {
      scripts.push({
        name: typeof node.label === 'string' ? node.label : nodeId.slice('script:'.length),
        command: typeof node.command === 'string' ? node.command : '',
      });
    }
  }

  const topIcons = Array.from(iconCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([icon, count]) => ({ icon, count }));

  return { totalNodes, countsByKind, topIcons, scripts };
}

function summarizeAuthors(commits) {
  const byAuthor = new Map();
  for (const commit of commits || []) {
    const name = commit?.authorName || 'Unknown';
    const email = commit?.authorEmail || '';
    const key = `${name}\0${email}`;
    const current = byAuthor.get(key);
    if (current) {
      current.commits += 1;
    } else {
      byAuthor.set(key, { name, email, commits: 1 });
    }
  }
  return Array.from(byAuthor.values())
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, 10);
}

/**
 * Creates an in-process StarBloom MCP JSON-RPC 2.0 handler.
 */
export function createMcpServer(options = {}) {
  const version = options.version || '0.4.10';
  const defaultTarget = resolve(options.defaultTarget || process.cwd());
  const deps = {
    existsSync,
    scanProject,
    listBranches,
    readTimeline,
    findChromeBinary,
    getFfmpegPath,
    getFfmpegInstallInfo,
    renderVideoHeadless,
    runAudit,
    runOutdated,
    runComplexityAnalysis,
    outIndexPath: options.outDir ? join(resolve(options.outDir), 'index.html') : DEFAULT_OUT_INDEX_PATH,
    ...options.deps,
  };

  const toolHandlers = {
    async starbloom_scan_project(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);

      const ref = typeof args.ref === 'string' && args.ref.trim() ? args.ref.trim() : undefined;
      if (ref && ref !== 'WORKTREE') {
        assertSafeRef(ref);
      }

      const scan = await deps.scanProject(projectPath, ref);
      let branches = { isGit: false, local: [], remote: [] };
      try {
        branches = await deps.listBranches(projectPath);
      } catch {
        branches = { isGit: false, local: [], remote: [] };
      }

      const summary = summarizeScan(scan);
      return {
        projectPath,
        ref: ref || 'WORKTREE',
        ...summary,
        branches,
        ...(args.includeNodes ? { nodes: scan } : {}),
      };
    },

    async starbloom_get_timeline(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);
      const ref = typeof args.ref === 'string' && args.ref.trim() ? args.ref.trim() : undefined;
      if (ref && ref !== 'WORKTREE') {
        assertSafeRef(ref);
      }

      const rawLimit = args.limit === undefined ? 50 : Number(args.limit);
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(500, Math.floor(rawLimit))) : 50;

      const timeline = await deps.readTimeline(projectPath, {
        ref,
        limit,
        since: typeof args.since === 'string' ? args.since : undefined,
        until: typeof args.until === 'string' ? args.until : undefined,
      });

      const commits = Array.isArray(timeline?.commits) ? timeline.commits : [];
      return {
        projectPath,
        isGit: Boolean(timeline?.isGit),
        totalReturned: commits.length,
        hasMore: Boolean(timeline?.hasMore),
        topAuthors: summarizeAuthors(commits),
        commits,
      };
    },

    async starbloom_check_capabilities(args = {}) {
      const chromePath = deps.findChromeBinary(typeof args.chromePath === 'string' ? args.chromePath : undefined);
      const ffmpegPath = await deps.getFfmpegPath();
      const ffmpegInfo = deps.getFfmpegInstallInfo();
      const uiBuilt = Boolean(deps.existsSync(deps.outIndexPath));

      return {
        chromeAvailable: Boolean(chromePath),
        chromePath,
        ffmpegAvailable: Boolean(ffmpegPath),
        ffmpegPath,
        ffmpegInstallHint: ffmpegInfo?.label || 'ffmpeg',
        uiBuilt,
        supportedSources: VIDEO_SOURCES,
        supportedPresets: PROJECT_PRESETS,
        supportedResolutions: VIDEO_RESOLUTIONS,
        supportedFps: VIDEO_FPS_OPTIONS,
        supportedFormats: VIDEO_FORMATS,
        supportedThemes: THEME_PRESETS,
      };
    },

    async starbloom_render_video(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);

      if (typeof args.ref === 'string' && args.ref.trim() && args.ref.trim() !== 'WORKTREE') {
        assertSafeRef(args.ref.trim());
      }
      if (typeof args.startSha === 'string' && args.startSha.trim()) {
        assertSafeRef(args.startSha.trim());
      }
      if (typeof args.endSha === 'string' && args.endSha.trim()) {
        assertSafeRef(args.endSha.trim());
      }
      if (typeof args.diffBase === 'string' && args.diffBase.trim()) {
        assertSafeRef(args.diffBase.trim());
      }

      const timelineOverrides = {};
      if (args.range !== undefined) timelineOverrides.preset = args.range;
      if (args.since !== undefined) timelineOverrides.since = args.since;
      if (args.until !== undefined) timelineOverrides.until = args.until;
      if (args.startSha !== undefined) timelineOverrides.startSha = args.startSha;
      if (args.endSha !== undefined) timelineOverrides.endSha = args.endSha;
      if (args.author !== undefined) timelineOverrides.author = args.author;
      if (args.query !== undefined) timelineOverrides.query = args.query;

      const spec = normalizeVideoRenderSpec(
        {
          source: args.source,
          preset: args.preset,
          resolution: args.resolution,
          fps: args.fps,
          format: args.format,
          ref: args.ref,
          diffBase: args.diffBase,
          durationSec: args.durationSec,
          theme: args.theme,
          backgroundColor: args.backgroundColor,
          settings: args.settings,
          huds: args.huds,
          overlays: args.overlays,
          output: args.outputPath,
          ...(Object.keys(timelineOverrides).length > 0 ? { timeline: timelineOverrides } : {}),
        },
        args.title !== undefined ? { title: args.title } : {},
      );

      return deps.renderVideoHeadless({
        projectPath,
        spec,
        outputPath: typeof args.outputPath === 'string' ? args.outputPath : spec.output,
        chromePath: typeof args.chromePath === 'string' ? args.chromePath : undefined,
        timeoutMs: args.timeoutMs !== undefined ? Number(args.timeoutMs) : undefined,
      });
    },

    async starbloom_audit_security(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);

      const report = await deps.runAudit({
        projectPath,
        fresh: Boolean(args.fresh),
      });

      let advisories = Array.isArray(report?.advisories) ? report.advisories : [];
      if (advisories.length === 0 && report?.packages && typeof report.packages === 'object') {
        const severityRank = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 };
        advisories = Object.entries(report.packages)
          .flatMap(([pkgName, pkg]) => {
            if (!pkg || !Array.isArray(pkg.advisories)) return [];
            const name = pkg.packageName || pkgName;
            return pkg.advisories.map((adv) => ({ packageName: name, ...adv }));
          })
          .sort((a, b) => (severityRank[a?.severity] ?? 9) - (severityRank[b?.severity] ?? 9));
      }
      const directDeps =
        report?.directDependencies && typeof report.directDependencies === 'object'
          ? Object.keys(report.directDependencies).length
          : 0;

      return {
        projectPath,
        engine: report?.engine ?? 'builtin',
        summary: report?.summary ?? {
          total: 0,
          critical: 0,
          high: 0,
          moderate: 0,
          low: 0,
          info: 0,
        },
        directDependenciesCount: directDeps,
        advisories: advisories.slice(0, 25),
      };
    },

    async starbloom_check_outdated(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);

      const report = await deps.runOutdated({
        projectPath,
        fresh: Boolean(args.fresh),
      });

      const severityRank = { deprecated: 0, major: 1, minor: 2, patch: 3 };
      const allPackages = report?.packages && typeof report.packages === 'object' ? Object.values(report.packages) : [];
      const sortedPackages = [...allPackages].sort(
        (a, b) =>
          (severityRank[a?.updateType] ?? 9) - (severityRank[b?.updateType] ?? 9) ||
          String(a?.packageName || '').localeCompare(String(b?.packageName || '')),
      );

      return {
        projectPath,
        ok: report?.ok !== false,
        summary: report?.summary ?? { major: 0, minor: 0, patch: 0, deprecated: 0, stale: 0, total: 0 },
        totalPackages: sortedPackages.length,
        packages: sortedPackages.slice(0, 50),
      };
    },

    async starbloom_analyze_complexity(args = {}) {
      const projectPath = resolveProjectPath(args.projectPath, defaultTarget);
      assertProjectDir(projectPath, deps.existsSync);

      const rawThreshold = args.threshold === undefined ? 15 : Number(args.threshold);
      const threshold = Number.isFinite(rawThreshold) ? Math.max(1, Math.min(200, Math.round(rawThreshold))) : 15;
      const rawLimit = args.limit === undefined ? 25 : Number(args.limit);
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.round(rawLimit))) : 25;

      const report = await deps.runComplexityAnalysis({
        projectPath,
        threshold,
        fresh: Boolean(args.fresh),
      });

      const entries = report?.files && typeof report.files === 'object' ? Object.entries(report.files) : [];
      const topHotspots = entries
        .map(([file, data]) => ({
          file,
          hotspot: Number(data?.hotspot) || 0,
          churn: Number(data?.churn) || 0,
          cognitiveSum: Number(data?.cognitiveSum) || 0,
          cognitiveMax: Number(data?.cognitiveMax) || 0,
          functionsCount: Array.isArray(data?.functions) ? data.functions.length : 0,
        }))
        .sort((a, b) => b.hotspot - a.hotspot || b.cognitiveSum - a.cognitiveSum || a.file.localeCompare(b.file))
        .slice(0, limit);

      return {
        projectPath,
        ok: report?.ok !== false,
        threshold: report?.threshold ?? threshold,
        summary: report?.summary ?? {
          filesCount: 0,
          functionsCount: 0,
          overThresholdCount: 0,
          avgCognitive: 0,
          p90Cognitive: 0,
        },
        topHotspots,
      };
    },
  };

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      return jsonRpcError(null, -32600, 'Invalid Request');
    }

    const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
    const id = hasId ? msg.id : null;
    const method = msg.method;

    if (typeof method !== 'string' || !method) {
      return hasId ? jsonRpcError(id, -32600, 'Invalid Request: missing method') : null;
    }

    if (method === 'notifications/initialized' || !hasId) {
      return null;
    }

    if (method === 'initialize') {
      return jsonRpcResult(id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {
          tools: {
            listChanged: false,
          },
        },
        serverInfo: {
          name: 'starbloom',
          version,
        },
      });
    }

    if (method === 'ping') {
      return jsonRpcResult(id, {});
    }

    if (method === 'tools/list') {
      return jsonRpcResult(id, { tools: MCP_TOOLS });
    }

    if (method === 'tools/call') {
      const params = msg.params && typeof msg.params === 'object' ? msg.params : {};
      const toolName = params.name;
      if (typeof toolName !== 'string' || !Object.prototype.hasOwnProperty.call(toolHandlers, toolName)) {
        return jsonRpcError(id, -32602, `Unknown tool: ${String(toolName ?? '')}`);
      }

      const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      try {
        const result = await toolHandlers[toolName](args);
        return jsonRpcResult(id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
          structuredContent: result,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return jsonRpcResult(id, {
          isError: true,
          content: [{ type: 'text', text: message }],
        });
      }
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }

  async function handleLine(line) {
    const trimmed = typeof line === 'string' ? line.trim() : '';
    if (!trimmed) return null;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return jsonRpcError(null, -32700, 'Parse error');
    }

    return handleMessage(parsed);
  }

  return {
    handleMessage,
    handleLine,
  };
}

/**
 * Starts the StarBloom MCP stdio server over newline-delimited JSON.
 */
export function startMcpStdioServer(options = {}) {
  const input = options.input || process.stdin;
  const output = options.output || process.stdout;
  const server = createMcpServer(options);

  const rl = readline.createInterface({
    input,
    crlfDelay: Infinity,
  });

  // Process incoming lines sequentially so responses never interleave out of order.
  let queue = Promise.resolve();

  const onLine = (line) => {
    queue = queue
      .then(async () => {
        const response = await server.handleLine(line);
        if (response !== null && !output.destroyed && !output.writableEnded) {
          output.write(`${JSON.stringify(response)}\n`);
        }
      })
      .catch(() => {
        // Keep the stdio loop alive even if an unexpected write error happens
      });
  };

  rl.on('line', onLine);

  const closed = new Promise((resolveClosed) => {
    rl.once('close', () => {
      queue.finally(resolveClosed);
    });
  });

  return {
    close: () => rl.close(),
    closed,
  };
}
