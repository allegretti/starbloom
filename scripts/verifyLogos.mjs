// Prepack guard: the published package ships `out/` only, and `out/logos` is a
// copy of `public/logos` made by the static export. If the export pipeline ever
// stops copying the SVGs, the tarball would install without icons. Fail the
// publish instead of shipping a broken UI.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const sourceDir = join(root, 'public', 'logos');
const bundleDir = join(root, 'out', 'logos');

function fail(message) {
  console.error(`prepack: ${message}`);
  process.exit(1);
}

if (!existsSync(sourceDir)) fail('public/logos is missing');
if (!existsSync(bundleDir)) fail('out/logos is missing — run `yarn export` first');

const expected = readdirSync(sourceDir).filter((file) => file.endsWith('.svg'));
const bundled = new Set(readdirSync(bundleDir));
const missing = expected.filter((file) => !bundled.has(file));

if (missing.length > 0) {
  const sample = missing.slice(0, 5).join(', ');
  fail(`${missing.length} logo(s) missing from out/logos (e.g. ${sample})`);
}

console.log(`prepack: ${expected.length} logos present in out/logos`);
