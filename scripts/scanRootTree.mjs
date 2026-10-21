// Scans the project root (respecting .gitignore) for folders and loose files,
// producing the Root group tree:
//   root -> top-level folders (one level of children) + loose root files.
// Files that belong to package.json or the Configs group are excluded.
// Imported as a library (returns data for runtime injection into the Tree component).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CONFIG_FILE_PATTERNS,
  LOCKFILE_PATTERNS,
  colorsFor,
  isConfigFile,
  detectFolderTech,
} from './configFilePatterns.mjs';
import { parseGitignore, isIgnoredPath } from './gitignore.mjs';

export const ROOT_GROUP = {
  icon: 'root',
  color: '#FFFFFF',
  textBgColor: '#475569',
  label: 'Root',
  kind: 'group',
  scale: 1.5,
  yTarget: 0,
};

const FOLDER = {
  icon: 'folder',
  color: '#E3A857',
  textBgColor: '#8A6420',
  yTarget: 0,
};

const FILE = {
  icon: null,
  color: '#9AA7B8',
  textBgColor: '#6E7A8A',
  yTarget: 0,
};

// VCS metadata is not project content.
const EXCLUDED_DIRS = new Set(['.git']);
// package.json itself and files about package.json already have their own nodes.
const EXCLUDED_FILES = new Set(['package.json', 'PACKAGE_JSON_ICON_DESIGN.md']);
const CONFIG_PATTERNS = new Set(CONFIG_FILE_PATTERNS);

/**
 * Scans rootDir for top-level folders (one level of children) and loose files.
 * Returns a record of node id → node config.
 */
export function scanRootTree(rootDir) {
  const ignorePatterns = parseGitignore(readFileSync(join(rootDir, '.gitignore'), 'utf8'));
  const entries = readdirSync(rootDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  const nodes = new Map();

  const folders = entries.filter(
    (entry) =>
      entry.isDirectory() &&
      !entry.name.startsWith('.') &&
      !EXCLUDED_DIRS.has(entry.name) &&
      !isIgnoredPath(entry.name, ignorePatterns),
  );

  for (const folder of folders) {
    const children = readdirSync(join(rootDir, folder.name), { withFileTypes: true })
      .filter((c) => !c.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name));

    const childFiles = children.filter((c) => c.isFile()).map((c) => c.name);
    const tech = detectFolderTech(folder.name, childFiles);

    nodes.set(folder.name, {
      icon: tech.icon,
      color: tech.color,
      textBgColor: tech.textBgColor,
      label: folder.name,
      kind: 'folder',
      scale: 0.8,
    });

    for (const child of children) {
      const rel = `${folder.name}/${child.name}`;
      if (isIgnoredPath(rel, ignorePatterns)) continue;
      const isDir = child.isDirectory();
      // EXCLUDED_FILES names apply at any depth, not only at the root.
      if (!isDir && EXCLUDED_FILES.has(child.name)) continue;

      if (isDir) {
        let grandchildFiles = [];
        try {
          grandchildFiles = readdirSync(join(rootDir, folder.name, child.name), { withFileTypes: true })
            .filter((gc) => gc.isFile() && !gc.name.startsWith('.'))
            .map((gc) => gc.name);
        } catch {}
        const childTech = detectFolderTech(rel, grandchildFiles);
        nodes.set(rel, {
          icon: childTech.icon,
          color: childTech.color,
          textBgColor: childTech.textBgColor,
          label: child.name,
          kind: 'folder',
          scale: 0.6,
        });
      } else {
        nodes.set(rel, {
          ...FILE,
          label: child.name,
          kind: 'file',
          scale: 0.45,
        });
      }
    }
  }

  const looseFiles = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter(
      (name) =>
        !isIgnoredPath(name, ignorePatterns) &&
        !EXCLUDED_FILES.has(name) &&
        !CONFIG_PATTERNS.has(name) &&
        !isConfigFile(name),
    );

  const LOCKFILES = new Set(LOCKFILE_PATTERNS);

  for (const name of looseFiles) {
    if (LOCKFILES.has(name)) {
      const { color, textBgColor } = colorsFor(name);
      nodes.set(name, {
        icon: null,
        color,
        textBgColor,
        label: name,
        kind: 'file',
        scale: 0.6,
      });
    } else if (name.startsWith('.')) {
      // Rule: Unrecognized dotfiles (.something) are hidden!
      continue;
    } else {
      nodes.set(name, { ...FILE, label: name, kind: 'file', scale: 0.5 });
    }
  }

  return Object.fromEntries(nodes);
}
