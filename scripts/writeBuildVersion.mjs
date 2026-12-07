// Stamps the static bundle with the package version. The CLI compares this file
// against its own package.json on boot so an updated global install cannot serve
// a stale `out/` directory without saying so.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const outDir = join(root, 'out');

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'BUILD_VERSION'), `${pkg.version}\n`);

console.log(`prepack: wrote out/BUILD_VERSION (${pkg.version})`);
