#!/usr/bin/env node
// node-grove — visualize any Node.js project as a 3D atomic grove.
// Usage: node-grove [dir] [--port 3042] [--no-open] [--json]

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Command } from 'commander';
import open from 'open';
import { startGrove } from '../server/index.mjs';

const program = new Command();

program
  .name('node-grove')
  .alias('ngrove')
  .description('Interactive 3D visualization of a Node.js project structure')
  .version('0.2.29')
  .argument('[dir]', 'project directory to visualize', '.')
  .option('-p, --port <port>', 'port to listen on (default: first free from 3042)')
  .option('--no-open', 'do not open the browser automatically')
  .option('--json', 'print the scan result as JSON and exit (no server)')
  .option('--check-ffmpeg', 'check FFmpeg installation status for video export')
  .action(async (dir, opts) => {
    if (opts.checkFfmpeg) {
      const { getFfmpegPath } = await import('../server/ffmpegWrapper.mjs');
      const ffmpegPath = await getFfmpegPath();
      if (ffmpegPath) {
        console.log(`\x1b[32m✓\x1b[0m FFmpeg is available: ${ffmpegPath}`);
        console.log('  Video Studio has full MP4 (H.264) and WebM export capabilities enabled.');
      } else {
        console.log('\x1b[33m!\x1b[0m FFmpeg was not detected on your system.');
        console.log('  Video Studio will record WebM videos directly in-browser.');
        console.log('  To enable high-compatibility MP4 export (for PowerPoint, Keynote & LinkedIn):');
        console.log('    • macOS:   brew install ffmpeg');
        console.log('    • Debian:  sudo apt-get install ffmpeg');
        console.log('    • Windows: winget install Gyan.FFmpeg');
      }
      return;
    }

    const projectPath = resolve(process.cwd(), dir);

    if (!existsSync(join(projectPath, 'package.json'))) {
      console.error(`error: no package.json found in ${projectPath}`);
      process.exit(1);
    }

    if (opts.json) {
      const { scanProject } = await import('../scripts/scanProject.mjs');
      console.log(JSON.stringify(await scanProject(projectPath), null, 2));
      return;
    }

    try {
      const port = opts.port ? Number(opts.port) : undefined;
      const grove = await startGrove({ projectPath, port });
      console.log(`node-grove serving ${grove.projectPath}`);
      console.log(`  → ${grove.url}`);
      console.log('  press Ctrl+C to stop');

      const { getFfmpegPath } = await import('../server/ffmpegWrapper.mjs');
      getFfmpegPath()
        .then((ffmpegPath) => {
          if (!ffmpegPath) {
            console.log('  ℹ  Tip: run "brew install ffmpeg" for native MP4 export in Video Studio');
          }
        })
        .catch(() => undefined);

      if (opts.open) {
        open(grove.url);
      }
    } catch (err) {
      if (err && err.code === 'ERR_UI_MISSING') {
        console.error(`error: ${err.message}`);
      } else {
        console.error(`error: ${err instanceof Error ? err.message : err}`);
      }
      process.exit(1);
    }
  });

program.parseAsync(process.argv);
