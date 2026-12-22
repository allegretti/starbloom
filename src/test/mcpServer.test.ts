import { PassThrough } from 'node:stream';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { MCP_PROTOCOL_VERSION, MCP_TOOLS, createMcpServer, startMcpStdioServer } from '../../server/mcp.mjs';

const REPO_PATH = resolve('/repo');
const MISSING_PATH = resolve('/missing');

function createMockDeps(overrides: Record<string, any> = {}) {
  return {
    existsSync: vi.fn(() => true),
    scanProject: vi.fn(async () => ({
      root: { kind: 'group', icon: null, label: 'Root' },
      react: { kind: 'dep', icon: 'react', label: 'react' },
      'react-dom': { kind: 'dep', icon: 'react', label: 'react-dom' },
      'script:build': { kind: 'devDep', icon: 'scripts', label: 'build', command: 'next build' },
      'src/index.ts': { kind: 'file', icon: 'ts', label: 'index.ts' },
    })),
    listBranches: vi.fn(async () => ({
      isGit: true,
      local: ['main', 'feat/mcp'],
      remote: ['origin/main'],
    })),
    readTimeline: vi.fn(async () => ({
      isGit: true,
      hasMore: false,
      commits: [
        {
          sha: 'aaa111',
          shortSha: 'aaa111',
          authorName: 'Alice',
          authorEmail: 'alice@example.com',
          date: '2026-12-01T10:00:00Z',
          parents: [],
          message: 'init',
        },
        {
          sha: 'bbb222',
          shortSha: 'bbb222',
          authorName: 'Bob',
          authorEmail: 'bob@example.com',
          date: '2026-12-02T10:00:00Z',
          parents: ['aaa111'],
          message: 'feat: core',
        },
        {
          sha: 'ccc333',
          shortSha: 'ccc333',
          authorName: 'Alice',
          authorEmail: 'alice@example.com',
          date: '2026-12-03T10:00:00Z',
          parents: ['bbb222'],
          message: 'fix: edge case',
        },
      ],
    })),
    findChromeBinary: vi.fn(() => '/usr/bin/google-chrome'),
    getFfmpegPath: vi.fn(async () => '/opt/homebrew/bin/ffmpeg'),
    getFfmpegInstallInfo: vi.fn(() => ({
      manager: 'brew',
      command: 'brew',
      args: ['install', 'ffmpeg'],
      label: 'brew install ffmpeg',
    })),
    renderVideoHeadless: vi.fn(async ({ outputPath, spec }) => ({
      ok: true as const,
      outputPath: outputPath || '/tmp/out.mp4',
      durationMs: 1234,
      spec,
      frames: 600,
    })),
    runAudit: vi.fn(async () => ({
      engine: 'builtin',
      summary: { total: 2, critical: 1, high: 1, moderate: 0, low: 0, info: 0 },
      directDependencies: { react: { count: 1 }, next: { count: 1 } },
      advisories: Array.from({ length: 30 }, (_, idx) => ({
        id: `adv-${idx}`,
        package: `pkg-${idx}`,
        severity: idx === 0 ? 'critical' : 'high',
        title: `Issue ${idx}`,
      })),
    })),
    runOutdated: vi.fn(async () => ({
      ok: true,
      summary: { major: 1, minor: 1, patch: 0, deprecated: 1, stale: 0, total: 3 },
      packages: {
        'pkg-patch': { packageName: 'pkg-patch', updateType: 'patch', current: '1.0.0', latest: '1.0.1' },
        'pkg-dep': { packageName: 'pkg-dep', updateType: 'deprecated', current: '1.0.0', latest: '2.0.0' },
        'pkg-major': { packageName: 'pkg-major', updateType: 'major', current: '1.0.0', latest: '2.0.0' },
      },
    })),
    runComplexityAnalysis: vi.fn(async () => ({
      ok: true,
      threshold: 15,
      summary: { filesCount: 2, functionsCount: 5, overThresholdCount: 1, avgCognitive: 8, p90Cognitive: 20 },
      files: {
        'src/small.ts': { hotspot: 5, churn: 1, cognitiveSum: 3, cognitiveMax: 2, functions: [{ name: 'a' }] },
        'src/hot.ts': {
          hotspot: 80,
          churn: 10,
          cognitiveSum: 25,
          cognitiveMax: 18,
          functions: [{ name: 'b' }, { name: 'c' }],
        },
      },
    })),
    outIndexPath: resolve('/repo/out/index.html'),
    ...overrides,
  };
}

describe('StarBloom MCP server', () => {
  it('handles JSON-RPC lifecycle, ping, notifications, and tools/list', async () => {
    const server = createMcpServer({
      version: '0.4.4',
      defaultTarget: REPO_PATH,
      deps: createMockDeps(),
    });

    const initRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: MCP_PROTOCOL_VERSION },
    });
    expect(initRes).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'starbloom', version: '0.4.4' },
      },
    });

    const notifRes = await server.handleMessage({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    expect(notifRes).toBeNull();

    const pingRes = await server.handleMessage({ jsonrpc: '2.0', id: 2, method: 'ping' });
    expect(pingRes).toEqual({ jsonrpc: '2.0', id: 2, result: {} });

    const listRes = await server.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    expect((listRes?.result as any).tools).toHaveLength(MCP_TOOLS.length);
    expect((listRes?.result as any).tools.map((t: any) => t.name)).toEqual([
      'starbloom_scan_project',
      'starbloom_get_timeline',
      'starbloom_check_capabilities',
      'starbloom_render_video',
      'starbloom_audit_security',
      'starbloom_check_outdated',
      'starbloom_analyze_complexity',
    ]);
    const renderTool = (listRes?.result as any).tools.find((t: any) => t.name === 'starbloom_render_video');
    expect(renderTool.inputSchema.properties.huds.properties).toHaveProperty('opacity');
    expect(renderTool.inputSchema.properties.huds.properties).toHaveProperty('bgOpacity');
    expect(renderTool.inputSchema.properties.huds.properties).toHaveProperty('bgBlur');
    expect(renderTool.inputSchema.properties).toHaveProperty('settings');
    expect(renderTool.inputSchema.properties).toHaveProperty('startSha');
    expect(renderTool.inputSchema.properties).toHaveProperty('endSha');
    expect(renderTool.inputSchema.properties).toHaveProperty('query');
    expect(renderTool.inputSchema.properties).toHaveProperty('diffBase');
  });

  it('executes starbloom_scan_project and validates package.json and ref', async () => {
    const deps = createMockDeps();
    const server = createMcpServer({ defaultTarget: REPO_PATH, deps });

    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'starbloom_scan_project',
        arguments: { ref: 'main', includeNodes: true },
      },
    });

    const structured = (res?.result as any).structuredContent;
    expect(structured.projectPath).toBe(REPO_PATH);
    expect(structured.ref).toBe('main');
    expect(structured.totalNodes).toBe(5);
    expect(structured.countsByKind).toEqual({ group: 1, dep: 2, devDep: 1, file: 1 });
    expect(structured.topIcons[0]).toEqual({ icon: 'react', count: 2 });
    expect(structured.scripts).toEqual([{ name: 'build', command: 'next build' }]);
    expect(structured.branches.local).toEqual(['main', 'feat/mcp']);
    expect(structured.nodes).toBeDefined();

    // Unsafe git ref starting with '-' returns isError: true
    const badRefRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: {
        name: 'starbloom_scan_project',
        arguments: { ref: '--upload-pack=evil' },
      },
    });
    expect((badRefRes?.result as any).isError).toBe(true);

    // Missing project directory returns isError: true
    const noDirDeps = createMockDeps({
      existsSync: vi.fn((p: string) => p !== MISSING_PATH),
    });
    const noDirServer = createMcpServer({ defaultTarget: MISSING_PATH, deps: noDirDeps });
    const missingDirRes = await noDirServer.handleMessage({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: { name: 'starbloom_scan_project', arguments: {} },
    });
    expect((missingDirRes?.result as any).isError).toBe(true);
    expect((missingDirRes?.result as any).content[0].text).toContain('Project directory not found');
  });

  it('executes starbloom_get_timeline with clamped limits and author summary', async () => {
    const deps = createMockDeps();
    const server = createMcpServer({ defaultTarget: REPO_PATH, deps });

    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'starbloom_get_timeline',
        arguments: { ref: 'HEAD', limit: 9999, since: '2026-12-01' },
      },
    });

    expect(deps.readTimeline).toHaveBeenCalledWith(REPO_PATH, {
      ref: 'HEAD',
      limit: 500,
      since: '2026-12-01',
      until: undefined,
    });
    const structured = (res?.result as any).structuredContent;
    expect(structured.totalReturned).toBe(3);
    expect(structured.topAuthors).toEqual([
      { name: 'Alice', email: 'alice@example.com', commits: 2 },
      { name: 'Bob', email: 'bob@example.com', commits: 1 },
    ]);

    deps.existsSync.mockReturnValue(false);
    const missingRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: { name: 'starbloom_get_timeline', arguments: { projectPath: '/does-not-exist' } },
    });
    expect((missingRes?.result as any).isError).toBe(true);
    expect((missingRes?.result as any).content[0].text).toContain('Project directory not found');
  });

  it('flattens package-nested advisories in starbloom_audit_security', async () => {
    const deps = createMockDeps();
    (deps.runAudit as any).mockResolvedValueOnce({
      engine: 'builtin',
      summary: { total: 2, critical: 1, high: 0, moderate: 1, low: 0, info: 0 },
      directDependencies: { 'pkg-a': { count: 1 }, 'pkg-b': { count: 1 } },
      packages: {
        'pkg-a': {
          packageName: 'pkg-a',
          advisories: [{ id: 'adv-mod', severity: 'moderate', title: 'Mod issue' }],
        },
        'pkg-b': {
          packageName: 'pkg-b',
          advisories: [{ id: 'adv-crit', severity: 'critical', title: 'Crit issue' }],
        },
      },
    });
    const server = createMcpServer({ defaultTarget: REPO_PATH, deps });
    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: { name: 'starbloom_audit_security', arguments: {} },
    });
    const structured = (res?.result as any).structuredContent;
    expect(structured.advisories).toHaveLength(2);
    expect(structured.advisories[0]).toEqual(
      expect.objectContaining({ packageName: 'pkg-b', id: 'adv-crit', severity: 'critical' }),
    );
    expect(structured.advisories[1]).toEqual(
      expect.objectContaining({ packageName: 'pkg-a', id: 'adv-mod', severity: 'moderate' }),
    );
  });

  it('executes starbloom_check_capabilities, starbloom_render_video, and starbloom_audit_security', async () => {
    const deps = createMockDeps();
    const server = createMcpServer({ defaultTarget: REPO_PATH, deps });

    const capRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/call',
      params: { name: 'starbloom_check_capabilities', arguments: {} },
    });
    expect((capRes?.result as any).structuredContent).toEqual(
      expect.objectContaining({
        chromeAvailable: true,
        chromePath: '/usr/bin/google-chrome',
        ffmpegAvailable: true,
        ffmpegPath: '/opt/homebrew/bin/ffmpeg',
        ffmpegInstallHint: 'brew install ffmpeg',
        uiBuilt: true,
      }),
    );

    const renderRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: {
        name: 'starbloom_render_video',
        arguments: {
          source: 'project',
          preset: 'topdown',
          resolution: '720p',
          fps: 30,
          format: 'webm',
          range: '7d',
          author: 'Alice',
          startSha: 'aaa111',
          endSha: 'ccc333',
          query: 'feat',
          theme: 'light-studio',
          settings: { gridMode: 'floor', starCount: 0, showArchitectureMesh: true },
          title: 'MCP Video',
          huds: {
            date: { visible: true, x: 4, y: 80, width: 32, height: 14, color: '#38bdf8', fontSize: 15 },
            contrib: false,
            tech: true,
            opacity: 90,
            bgOpacity: 45,
            bgBlur: 12,
          },
          outputPath: './demo.webm',
        },
      },
    });

    expect(deps.renderVideoHeadless).toHaveBeenCalledTimes(1);
    const callArg = deps.renderVideoHeadless.mock.calls[0]?.[0];
    expect(callArg.projectPath).toBe(REPO_PATH);
    expect(callArg.outputPath).toBe('./demo.webm');
    expect(callArg.spec.source).toBe('project');
    expect(callArg.spec.preset).toBe('topdown');
    expect(callArg.spec.theme).toBe('light-studio');
    expect(callArg.spec.settings).toEqual({ gridMode: 'floor', starCount: 0, showArchitectureMesh: true });
    expect(callArg.spec.timeline.preset).toBe('7d');
    expect(callArg.spec.timeline.author).toBe('Alice');
    expect(callArg.spec.timeline.startSha).toBe('aaa111');
    expect(callArg.spec.timeline.endSha).toBe('ccc333');
    expect(callArg.spec.timeline.query).toBe('feat');
    expect(callArg.spec.huds).toEqual({
      date: { visible: true, x: 4, y: 80, width: 32, height: 14, color: '#38bdf8', fontSize: 15 },
      contrib: false,
      tech: true,
      opacity: 90,
      bgOpacity: 45,
      bgBlur: 12,
    });
    expect(callArg.spec.overlays[0]).toEqual(expect.objectContaining({ kind: 'text', text: 'MCP Video' }));
    expect((renderRes?.result as any).structuredContent.ok).toBe(true);

    // Unsafe startSha rejected with isError: true
    const badShaRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 310,
      method: 'tools/call',
      params: {
        name: 'starbloom_render_video',
        arguments: { startSha: '--exec=evil' },
      },
    });
    expect((badShaRes?.result as any).isError).toBe(true);

    const auditRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 32,
      method: 'tools/call',
      params: {
        name: 'starbloom_audit_security',
        arguments: { fresh: true },
      },
    });
    expect(deps.runAudit).toHaveBeenCalledWith({ projectPath: REPO_PATH, fresh: true });
    const auditData = (auditRes?.result as any).structuredContent;
    expect(auditData.directDependenciesCount).toBe(2);
    expect(auditData.advisories).toHaveLength(25);

    const outdatedRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 33,
      method: 'tools/call',
      params: { name: 'starbloom_check_outdated', arguments: { fresh: true } },
    });
    expect(deps.runOutdated).toHaveBeenCalledWith({ projectPath: REPO_PATH, fresh: true });
    const outdatedData = (outdatedRes?.result as any).structuredContent;
    expect(outdatedData.totalPackages).toBe(3);
    expect(outdatedData.packages.map((p: any) => p.packageName)).toEqual(['pkg-dep', 'pkg-major', 'pkg-patch']);

    const complexityRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 34,
      method: 'tools/call',
      params: { name: 'starbloom_analyze_complexity', arguments: { threshold: 12, limit: 1, fresh: true } },
    });
    expect(deps.runComplexityAnalysis).toHaveBeenCalledWith({ projectPath: REPO_PATH, threshold: 12, fresh: true });
    const complexityData = (complexityRes?.result as any).structuredContent;
    expect(complexityData.topHotspots).toHaveLength(1);
    expect(complexityData.topHotspots[0].file).toBe('src/hot.ts');

    // diff source with diffBase works, unsafe diffBase is rejected
    await server.handleMessage({
      jsonrpc: '2.0',
      id: 35,
      method: 'tools/call',
      params: { name: 'starbloom_render_video', arguments: { source: 'diff', diffBase: 'main' } },
    });
    expect(deps.renderVideoHeadless.mock.calls[1]?.[0].spec.source).toBe('diff');
    expect(deps.renderVideoHeadless.mock.calls[1]?.[0].spec.diffBase).toBe('main');

    const badDiffBaseRes = await server.handleMessage({
      jsonrpc: '2.0',
      id: 36,
      method: 'tools/call',
      params: { name: 'starbloom_render_video', arguments: { source: 'diff', diffBase: '--upload-pack=evil' } },
    });
    expect((badDiffBaseRes?.result as any).isError).toBe(true);
  });

  it('returns standard JSON-RPC errors for unknown tool, unknown method, and malformed JSON', async () => {
    const server = createMcpServer({ defaultTarget: REPO_PATH, deps: createMockDeps() });

    const unknownTool = await server.handleMessage({
      jsonrpc: '2.0',
      id: 40,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} },
    });
    expect(unknownTool?.error?.code).toBe(-32602);

    const unknownMethod = await server.handleMessage({
      jsonrpc: '2.0',
      id: 41,
      method: 'resources/list',
    });
    expect(unknownMethod?.error?.code).toBe(-32601);

    const parseError = await server.handleLine('{not valid json');
    expect(parseError?.error?.code).toBe(-32700);
    expect(parseError?.id).toBeNull();
  });

  it('streams newline-delimited JSON-RPC over stdin/stdout in startMcpStdioServer', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const chunks: string[] = [];
    output.setEncoding('utf8');
    output.on('data', (chunk) => chunks.push(chunk));

    const instance = startMcpStdioServer({
      version: '0.4.4',
      defaultTarget: REPO_PATH,
      deps: createMockDeps(),
      input,
      output,
    });

    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' })}\n`);
    input.end();

    await instance.closed;

    const lines = chunks
      .join('')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual(
      expect.objectContaining({
        jsonrpc: '2.0',
        id: 1,
        result: expect.objectContaining({ protocolVersion: MCP_PROTOCOL_VERSION }),
      }),
    );
    expect(lines[1]).toEqual({ jsonrpc: '2.0', id: 2, result: {} });
  });
});
