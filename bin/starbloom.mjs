#!/usr/bin/env node
// starbloom — visualize any Node.js project as a 3D atomic starbloom.
// Usage: starbloom [dir|repo-url] [--port 3042] [--no-open] [--json]

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as readline from 'node:readline';
import { Command } from 'commander';
import open from 'open';
import { startStarBloom } from '../server/index.mjs';
import { isGitUrl, cloneRemoteRepo } from '../server/remoteRepo.mjs';

function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const program = new Command();

program
  .name('starbloom')
  .alias('sbloom')
  .description('Interactive 3D visualization of a Node.js project structure')
  .version(pkg.version || '0.4.0')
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
          console.log('  (Note: WebM files may not play natively in PowerPoint, Keynote or LinkedIn).');
          console.log('  You can run "starbloom --setup-ffmpeg" anytime to install it.');
        }
      } else {
        console.log(`To install FFmpeg, run the following command:\n  ${info.label}`);
      }
      return;
    }

    let projectPath = resolve(process.cwd(), target);
    let cleanupRepo = null;
    let isRemote = false;

    if (isGitUrl(target)) {
      isRemote = true;
      console.log(`\x1b[36m•\x1b[0m Cloning remote repository: \x1b[1m${target}\x1b[0m...`);
      try {
        const cloned = await cloneRemoteRepo(target, {
          branch: opts.branch,
          depth: opts.depth,
        });
        projectPath = cloned.projectPath;
        cleanupRepo = cloned.cleanup;
        console.log(`\x1b[32m✓\x1b[0m Repository ready: \x1b[2m${projectPath}\x1b[0m\n`);
      } catch (err) {
        console.error(`\x1b[31merror:\x1b[0m failed to clone repository: ${err instanceof Error ? err.message : err}`);
        process.exit(1);
      }
    }

    let isCleanedUp = false;
    const cleanup = () => {
      if (isCleanedUp) return;
      isCleanedUp = true;
      if (cleanupRepo) {
        if (opts.keepTemp) {
          console.log(`\x1b[36mℹ\x1b[0m Temporary repository preserved at: ${projectPath}`);
        } else {
          cleanupRepo();
        }
      }
    };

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

    if (!existsSync(join(projectPath, 'package.json'))) {
      if (isRemote) {
        console.error(`\x1b[31merror:\x1b[0m no package.json found in repository (${target}).`);
        console.error('       StarBloom requires a Node.js project containing a root package.json.');
      } else {
        console.error(`error: no package.json found in ${projectPath}`);
      }
      cleanup();
      process.exit(1);
    }

    if (opts.json) {
      const { scanProject } = await import('../scripts/scanProject.mjs');
      try {
        console.log(JSON.stringify(await scanProject(projectPath), null, 2));
      } finally {
        cleanup();
      }
      return;
    }

    // FFmpeg detection check before launching server
    const currentFfmpeg = await getFfmpegPath();
    if (!currentFfmpeg) {
      const info = getFfmpegInstallInfo();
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
