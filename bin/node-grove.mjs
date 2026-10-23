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
  .version('0.2.28')
  .argument('[dir]', 'project directory to visualize', '.')
  .option('-p, --port <port>', 'port to listen on (default: first free from 3042)')
  .option('--no-open', 'do not open the browser automatically')
  .option('--json', 'print the scan result as JSON and exit (no server)')
  .action(async (dir, opts) => {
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
