/**
 * Deletes whole entries (`'key': 'value'` or `'key':\n  'value'`) from every
 * locale file, leaving multi-line values and comments untouched.
 *
 * Usage:
 *   node scripts/pruneLocaleKeys.mjs --dry key1 key2 ...
 *   node scripts/pruneLocaleKeys.mjs key1 key2 ...
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const LOCALES = ['en', 'pt', 'de', 'it', 'es'];
const dryRun = process.argv.includes('--dry');
const keys = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const keySet = new Set(keys);

if (keySet.size === 0) {
  console.error('Usage: node scripts/pruneLocaleKeys.mjs [--dry] <key> [key...]');
  process.exit(1);
}

const ENTRY_START = /^\s*'([^']+)':\s*/;
const CLOSES = /',\s*$/;

let totalRemoved = 0;

for (const locale of LOCALES) {
  const file = path.join('src/i18n/locales', `${locale}.ts`);
  const lines = readFileSync(file, 'utf8').split('\n');
  const out = [];
  const removed = [];

  for (let i = 0; i < lines.length; i += 1) {
    const match = ENTRY_START.exec(lines[i]);
    if (!match || !keySet.has(match[1])) {
      out.push(lines[i]);
      continue;
    }

    // The entry may continue on following lines until a line closes with `',`.
    let end = i;
    while (end < lines.length && !CLOSES.test(lines[end])) end += 1;
    removed.push(match[1]);
    i = end;
  }

  if (removed.length) {
    totalRemoved += removed.length;
    console.log(`${dryRun ? '[dry] ' : ''}${locale}: ${removed.length} keys`);
    if (!dryRun) writeFileSync(file, out.join('\n'), 'utf8');
  } else {
    console.log(`${dryRun ? '[dry] ' : ''}${locale}: 0 keys (not present)`);
  }
}

console.log(`${dryRun ? '[dry] would remove' : 'removed'} ${totalRemoved} entries`);
