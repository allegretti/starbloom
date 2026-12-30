#!/usr/bin/env node
// starbloom — visualize any Node.js project as a 3D atomic starbloom.
// Usage:
//   starbloom [dir|repo-url] [--port 3042] [--no-open] [--json]
//   starbloom render [dir|repo-url] [--source timeline|project] [--spec spec.json] [-o out.mp4]
//   starbloom mcp [dir]
//   starbloom doctor [--json]

import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as readline from 'node:readline';
import { Command } from 'commander';
import open from 'open';
import { startStarBloom } from '../server/index.mjs';
import { isGitUrl, isGitHubShorthand, cloneRemoteRepo } from '../server/remoteRepo.mjs';

function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolveAnswer) => {
    rl.question(query, (ans) => {
      rl.close();
      resolveAnswer(ans.trim());
    });
  });
}

async function resolveProjectTarget(target, { branch, depth, keepTemp, quiet = false } = {}) {
  let projectPath = resolve(process.cwd(), target);
  let cleanupRepo = null;
  let isRemote = false;

  if (isGitUrl(target) || (!existsSync(projectPath) && isGitHubShorthand(target))) {
    isRemote = true;
    if (!quiet) {
      console.log(`\x1b[36m•\x1b[0m Cloning remote repository: \x1b[1m${target}\x1b[0m...`);
    }
    try {
      const cloned = await cloneRemoteRepo(target, { branch, depth });
      projectPath = cloned.projectPath;
      cleanupRepo = cloned.cleanup;
      if (!quiet) {
        console.log(`\x1b[32m✓\x1b[0m Repository ready: \x1b[2m${projectPath}\x1b[0m\n`);
      }
    } catch (err) {
      throw new Error(`failed to clone repository: ${err instanceof Error ? err.message : err}`);
    }
  }

  let isCleanedUp = false;
  const cleanup = () => {
    if (isCleanedUp) return;
    isCleanedUp = true;
    if (cleanupRepo) {
      if (keepTemp && !quiet) {
        console.log(`\x1b[36mℹ\x1b[0m Temporary repository preserved at: ${projectPath}`);
      } else if (!keepTemp) {
        cleanupRepo();
      }
    }
  };

  if (!existsSync(projectPath) || !statSync(projectPath).isDirectory()) {
    cleanup();
    throw new Error(`directory not found: ${projectPath}`);
  }

  return { projectPath, cleanup };
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const program = new Command();

program
  .name('starbloom')
  .alias('sbloom')
  .description('Interactive 3D visualization of any codebase or Git repository')
  .version(pkg.version || '0.4.10');

program
  .command('render [target]')
  .description('render a headless MP4 or WebM video without opening a visible browser window')
  .option('-o, --output <file>', 'output video path (default: starbloom-<source>-<date>.<format>)')
  .option('--spec <file>', 'JSON VideoRenderSpec file to load before applying CLI flag overrides')
  .option('--source <source>', 'video source ("timeline", "project", or "diff")')
  .option('--diff-base <ref>', 'base git ref to compare against when --source diff is used (e.g. main, HEAD~1)')
  .option('--preset <preset>', 'project camera preset ("orbit", "dolly", or "topdown")')
  .option('-r, --resolution <res>', 'output resolution ("480p", "720p", "1080p", or "4k")')
  .option('--fps <fps>', 'frame rate ("30" or "60")')
  .option('-f, --format <fmt>', 'video container format ("mp4" or "webm")')
  .option('--ref <ref>', 'git ref or branch to render (default: "HEAD")')
  .option('--range <preset>', 'timeline date range preset ("all", "24h", "7d", or "30d")')
  .option('--since <iso>', 'filter timeline commits since ISO date/time')
  .option('--until <iso>', 'filter timeline commits until ISO date/time')
  .option('--author <name>', 'filter timeline commits by author name')
  .option('--start-sha <sha>', 'start timeline replay at a specific commit SHA')
  .option('--end-sha <sha>', 'end timeline replay at a specific commit SHA')
  .option('--query <text>', 'filter timeline commits by message/author query')
  .option('--duration <sec>', 'override video duration in seconds')
  .option(
    '--theme <preset>',
    'theme preset ("deep-space", "obsidian", "midnight-emerald", "minimal-slate", "light-studio", "tokyo-night", "catppuccin", "nord", "gruvbox", "rose-pine", or "dracula")',
  )
  .option('--bg <hex>', 'custom stage background hex color (e.g. #e8ecf2)')
  .option(
    '--settings <json>',
    'JSON object of StarBloomSettings overrides (e.g. \'{"gridMode":"floor","starCount":0}\')',
  )
  .option('--title <text>', 'add a crisp title text overlay in the top-left corner')
  .option('--hud-date', 'show the Date & Commit Stage HUD (off by default)')
  .option('--no-hud-date', 'hide the Date & Commit Stage HUD')
  .option('--hud-contrib', 'show the Top Contributors Stage HUD (off by default)')
  .option('--no-hud-contrib', 'hide the Top Contributors Stage HUD')
  .option('--hud-tech', 'show the Top Tech Stack Stage HUD (off by default)')
  .option('--no-hud-tech', 'hide the Top Tech Stack Stage HUD')
  .option('--hud-opacity <pct>', 'overall Stage HUD opacity percentage (10-100)')
  .option('--hud-bg-opacity <pct>', 'Stage HUD background opacity percentage (0-100, default: 82)')
  .option('--hud-bg-blur <px>', 'Stage HUD backdrop blur radius in pixels (0-24, default: 16)')
  .option('-b, --branch <branch>', 'git branch to checkout when cloning a remote repository')
  .option('--depth <depth>', 'commit history depth for remote clone')
  .option('--keep-temp', 'keep temporary cloned repository directory on exit')
  .option('--chrome <path>', 'explicit Chrome/Chromium executable path (or set CHROME_PATH)')
  .option('--timeout <ms>', 'render timeout in milliseconds (default: 300000)')
  .option('--json', 'print structured JSON output after rendering')
  .action(async (target = '.', opts, cmd) => {
    const rootOpts = program.opts();
    const isJson = Boolean(opts.json || rootOpts.json);
    const quiet = isJson;
    let resolvedTarget;
    try {
      resolvedTarget = await resolveProjectTarget(target, {
        branch: opts.branch ?? rootOpts.branch,
        depth: opts.depth ?? rootOpts.depth,
        keepTemp: Boolean(opts.keepTemp || rootOpts.keepTemp),
        quiet,
      });
    } catch (err) {
      console.error(`error: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    }

    const { projectPath, cleanup } = resolvedTarget;
    const abortController = new AbortController();
    let pendingExitCode = null;
    const handleSignal = (code) => {
      if (pendingExitCode !== null) return;
      pendingExitCode = code;
      abortController.abort();
      setTimeout(() => {
        cleanup();
        process.exit(code);
      }, 3000).unref();
    };
    const onSigint = () => handleSignal(130);
    const onSigterm = () => handleSignal(143);
    process.on('SIGINT', onSigint);
    process.on('SIGTERM', onSigterm);

    try {
      const { normalizeVideoRenderSpec } = await import('../server/videoSpec.mjs');
      const { renderVideoHeadless } = await import('../server/headlessRender.mjs');

      let rawSpec = {};
      if (opts.spec) {
        const specPath = resolve(process.cwd(), opts.spec);
        rawSpec = JSON.parse(readFileSync(specPath, 'utf8'));
      }

      let cliSettings;
      if (opts.settings !== undefined) {
        try {
          cliSettings = JSON.parse(opts.settings);
        } catch (parseErr) {
          throw new Error(`Invalid --settings JSON: ${parseErr instanceof Error ? parseErr.message : parseErr}`);
        }
      }

      const cliTimeline = {};
      if (opts.range !== undefined) cliTimeline.preset = opts.range;
      if (opts.since !== undefined) cliTimeline.since = opts.since;
      if (opts.until !== undefined) cliTimeline.until = opts.until;
      if (opts.author !== undefined) cliTimeline.author = opts.author;
      if (opts.startSha !== undefined) cliTimeline.startSha = opts.startSha;
      if (opts.endSha !== undefined) cliTimeline.endSha = opts.endSha;
      if (opts.query !== undefined) cliTimeline.query = opts.query;

      const cliHuds = {};
      if (cmd.getOptionValueSource('hudDate') === 'cli') cliHuds.date = opts.hudDate;
      if (cmd.getOptionValueSource('hudContrib') === 'cli') cliHuds.contrib = opts.hudContrib;
      if (cmd.getOptionValueSource('hudTech') === 'cli') cliHuds.tech = opts.hudTech;
      if (opts.hudOpacity !== undefined) cliHuds.opacity = opts.hudOpacity;
      if (opts.hudBgOpacity !== undefined) cliHuds.bgOpacity = opts.hudBgOpacity;
      if (opts.hudBgBlur !== undefined) cliHuds.bgBlur = opts.hudBgBlur;

      const spec = normalizeVideoRenderSpec(rawSpec, {
        source: opts.source,
        preset: opts.preset,
        resolution: opts.resolution,
        fps: opts.fps,
        format: opts.format,
        ref: opts.ref,
        diffBase: opts.diffBase,
        durationSec: opts.duration,
        theme: opts.theme,
        backgroundColor: opts.bg,
        settings: cliSettings,
        title: opts.title,
        output: opts.output,
        ...(Object.keys(cliTimeline).length > 0 ? { timeline: cliTimeline } : {}),
        ...(Object.keys(cliHuds).length > 0 ? { huds: cliHuds } : {}),
      });

      let lastPct = -1;
      const result = await renderVideoHeadless({
        projectPath,
        spec,
        outputPath: opts.output || spec.output,
        chromePath: opts.chrome,
        timeoutMs: opts.timeout ? Number(opts.timeout) : undefined,
        signal: abortController.signal,
        onProgress: ({ status, frame, totalFrames }) => {
          if (quiet || !totalFrames) return;
          const pct = Math.floor((frame / totalFrames) * 100);
          if (pct !== lastPct && (pct % 10 === 0 || frame === totalFrames)) {
            lastPct = pct;
            process.stdout.write(
              `\r\x1b[36m•\x1b[0m [${status}] Rendering frames ${frame}/${totalFrames} (${pct}%)   `,
            );
          }
        },
      });

      if (!quiet && lastPct >= 0) process.stdout.write('\n');

      if (isJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\x1b[32m✓\x1b[0m Video saved: ${result.outputPath} (${(result.durationMs / 1000).toFixed(1)}s)`);
      }
    } catch (err) {
      if (pendingExitCode !== null) {
        cleanup();
        process.exit(pendingExitCode);
      }
      if (err && err.code === 'ERR_UI_MISSING') {
        console.error(`error: ${err.message}`);
      } else {
        console.error(`error: ${err instanceof Error ? err.message : err}`);
      }
      process.exit(1);
    } finally {
      process.off('SIGINT', onSigint);
      process.off('SIGTERM', onSigterm);
      cleanup();
    }
  });

program
  .command('mcp [target]')
  .description('start the StarBloom MCP server over stdio for AI agents')
  .action(async (target) => {
    const defaultTarget = target ? resolve(process.cwd(), target) : process.cwd();
    const { startMcpStdioServer } = await import('../server/mcp.mjs');
    const instance = startMcpStdioServer({
      version: pkg.version || '0.4.10',
      defaultTarget,
    });

    process.on('SIGINT', () => {
      instance.close();
      process.exit(0);
    });
    process.on('SIGTERM', () => {
      instance.close();
      process.exit(0);
    });

    await instance.closed;
  });

program
  .command('doctor')
  .description('check the local environment for visualization and video export')
  .option('--json', 'print structured diagnostic results')
  .option('--chrome <path>', 'explicit Chrome/Chromium executable path (or set CHROME_PATH)')
  .action(async (opts) => {
    const { collectDoctorChecks, doctorExitCode, formatDoctorReport } = await import('../server/doctor.mjs');
    const checks = await collectDoctorChecks(pkg, { chromePath: opts.chrome });
    const exitCode = doctorExitCode(checks);
    console.log(
      opts.json || program.opts().json
        ? JSON.stringify({ ok: exitCode === 0, checks }, null, 2)
        : formatDoctorReport(checks),
    );
    process.exitCode = exitCode;
  });

program
  .argument('[target]', 'project directory or git repository URL to visualize', '.')
  .option('-p, --port <port>', 'port to listen on (default: first free from 3042)')
  .option('-b, --branch <branch>', 'git branch to checkout when cloning a remote repository')
  .option('--depth <depth>', 'commit history depth for remote clone (e.g. 50)')
  .option('--keep-temp', 'keep the temporary cloned repository folder on exit')
  .option('--no-open', 'do not open the browser automatically')
  .option('--json', 'print the scan result as JSON and exit (no server)')
  .option('--check-ffmpeg', 'check FFmpeg installation status for video export')
  .option('--setup-ffmpeg', 'interactive helper to install or configure FFmpeg for native MP4 video export')
  .action(async (target, opts) => {
    const { getFfmpegPath, getFfmpegInstallInfo, installFfmpeg } = await import('../server/ffmpegWrapper.mjs');

    if (opts.checkFfmpeg) {
      const ffmpegPath = await getFfmpegPath();
      if (ffmpegPath) {
        console.log(`\x1b[32m✓\x1b[0m FFmpeg is available: ${ffmpegPath}`);
        console.log('  Video Studio has full MP4 (H.264) and WebM export capabilities enabled.');
      } else {
        const info = getFfmpegInstallInfo();
        console.log('\x1b[33m!\x1b[0m FFmpeg was not detected on your system.');
        console.log('  Video Studio will record WebM videos directly in-browser.');
        console.log('  To enable high-compatibility MP4 export (for PowerPoint, Keynote & LinkedIn):');
        console.log(`    • Recommended command: ${info.label}`);
        console.log('    • Or run: starbloom --setup-ffmpeg');
      }
      return;
    }

    if (opts.setupFfmpeg) {
      const ffmpegPath = await getFfmpegPath();
      if (ffmpegPath) {
        console.log(`\x1b[32m✓\x1b[0m FFmpeg is already installed and ready: ${ffmpegPath}`);
        console.log('  Video Studio has full MP4 (H.264) and WebM export capabilities enabled.');
        return;
      }

      const info = getFfmpegInstallInfo();
      console.log('\x1b[33m!\x1b[0m FFmpeg was not detected on your system.');
      console.log(
        '  FFmpeg enables native MP4 (H.264) rendering in Video Studio, ready for PowerPoint, Keynote & LinkedIn.',
      );
      console.log(`  Recommended command for your system: \x1b[36m${info.label}\x1b[0m\n`);

      if (process.stdin.isTTY) {
        const answer = await askQuestion(`Would you like to install FFmpeg now via '${info.label}'? [Y/n] `);
        const shouldInstall = !answer || answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';

        if (shouldInstall) {
          console.log(`\nRunning: ${info.label}...`);
          const result = await installFfmpeg({ stdio: 'inherit' });
          if (result.ok) {
            const newPath = await getFfmpegPath();
            console.log(`\n\x1b[32m✓\x1b[0m FFmpeg installed successfully! (${newPath || 'ready'})`);
            console.log('  Video Studio is now configured for native MP4 video export.');
          } else {
            console.log(`\n\x1b[31m✕\x1b[0m Installation exited with code ${result.code ?? 1}.`);
            console.log(`  You can run '${info.label}' manually in your terminal.`);
          }
        } else {
          console.log('\nInstallation skipped.');
          console.log('  Video Studio will record in WebM format in-browser.');
          console.log('  (Note: WebM may not play natively in PowerPoint, Keynote or LinkedIn).');
          console.log('  You can run "starbloom --setup-ffmpeg" anytime to install it.');
        }
      } else {
        console.log(`To install FFmpeg, run the following command:\n  ${info.label}`);
      }
      return;
    }

    let resolvedTarget;
    try {
      resolvedTarget = await resolveProjectTarget(target, {
        branch: opts.branch,
        depth: opts.depth,
        keepTemp: opts.keepTemp,
        quiet: Boolean(opts.json),
      });
    } catch (err) {
      console.error(`error: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    }

    const { projectPath, cleanup } = resolvedTarget;

    process.on('SIGINT', () => {
      cleanup();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      cleanup();
      process.exit(0);
    });

    process.on('exit', () => {
      cleanup();
    });

    if (opts.json) {
      const { scanProject } = await import('../scripts/scanProject.mjs');
      try {
        console.log(JSON.stringify(await scanProject(projectPath), null, 2));
      } finally {
        cleanup();
      }
      return;
    }

    const { getFfmpegInstallInfo: getInfo } = await import('../server/ffmpegWrapper.mjs');
    const currentFfmpeg = await getFfmpegPath();
    if (!currentFfmpeg) {
      const info = getInfo();
      if (process.stdin.isTTY) {
        console.log('\x1b[33m!\x1b[0m FFmpeg is not installed (needed for native MP4 video export in Video Studio).');
        const answer = await askQuestion(`  Would you like to install it now via '${info.label}'? [y/N] `);
        if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
          console.log(`\nRunning: ${info.label}...`);
          const result = await installFfmpeg({ stdio: 'inherit' });
          if (result.ok) {
            console.log('\x1b[32m✓\x1b[0m FFmpeg installed! Native MP4 export is ready.\n');
          } else {
            console.log(`\x1b[33m!\x1b[0m Installation skipped or failed. Run '${info.label}' manually.\n`);
          }
        } else {
          console.log('  \x1b[36mℹ\x1b[0m Video Studio will record in WebM format.');
          console.log('    (Note: WebM may not play natively in PowerPoint, Keynote or LinkedIn).');
          console.log('    To enable MP4 export later, run: starbloom --setup-ffmpeg\n');
        }
      } else {
        console.log(
          `  ℹ  Tip: run "${info.label}" or "starbloom --setup-ffmpeg" for native MP4 export in Video Studio\n`,
        );
      }
    }

    try {
      const port = opts.port ? Number(opts.port) : undefined;
      const starbloom = await startStarBloom({ projectPath, port });
      console.log(`starbloom serving ${starbloom.projectPath}`);
      console.log(`  → ${starbloom.url}`);
      console.log('  press Ctrl+C to stop');

      if (opts.open) {
        open(starbloom.url).catch(() => {});
      }
    } catch (err) {
      cleanup();
      if (err && err.code === 'ERR_UI_MISSING') {
        console.error(`error: ${err.message}`);
      } else {
        console.error(`error: ${err instanceof Error ? err.message : err}`);
      }
      process.exit(1);
    }
  });

program.parseAsync(process.argv);
