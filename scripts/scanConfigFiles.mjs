// Scans the project root for config files (respecting .gitignore).
// Imported as a library (returns data for runtime injection into the Tree component).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NESTED_CONFIG_FILE_PATTERNS, colorsFor, techIconFor, isConfigFile } from './configFilePatterns.mjs';
import { parseGitignore, isIgnoredPath } from './gitignore.mjs';

export const CONFIG_GROUP = {
  icon: 'configs',
  color: '#8494A5',
  textBgColor: '#5E6B7A',
  label: 'Configs',
  kind: 'group',
  scale: 1.2,
  yTarget: 16,
};

const CONFIG_NODE = {
  icon: null,
  label: undefined,
  kind: 'config',
  scale: 0.4,
  yTarget: 16,
};

/**
 * Scans rootDir for config files matching CONFIG_FILE_PATTERNS or known technologies.
 * Returns a record of node id → node config.
 */
export function scanConfigFiles(rootDir) {
  const gitignorePath = join(rootDir, '.gitignore');
  const ignorePatterns = existsSync(gitignorePath) ? parseGitignore(readFileSync(gitignorePath, 'utf8')) : [];
  const entries = readdirSync(rootDir, { withFileTypes: true });

  const found = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => isConfigFile(name))
    .filter((name) => !isIgnoredPath(name, ignorePatterns));

  for (const relPath of NESTED_CONFIG_FILE_PATTERNS) {
    if (isIgnoredPath(relPath, ignorePatterns)) continue;
    const fullPath = join(rootDir, relPath);
    if (existsSync(fullPath) && statSync(fullPath).isFile()) {
      found.push(relPath);
    }
  }

  found.sort();

  const nodes = {};
  for (const name of found) {
    const { color, textBgColor } = colorsFor(name);
    const techIcon = techIconFor(name);
    nodes[name] = {
      ...CONFIG_NODE,
      ...(techIcon ? { icon: techIcon, badge: 'configs' } : {}),
      color,
      textBgColor,
      label: name,
    };
  }

  return nodes;
}
