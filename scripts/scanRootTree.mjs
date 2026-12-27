// Scans the project root (respecting .gitignore) for folders and loose files,
// producing the Root group tree:
//   root -> top-level folders (one level of children) + loose root files.
// Files that belong to package.json or the Configs group are excluded.
// Imported as a library (returns data for runtime injection into the Tree component).

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  CONFIG_FILE_PATTERNS,
  LOCKFILE_PATTERNS,
  LOCKFILE_TECH_ICONS,
  colorsFor,
  isConfigFile,
  detectFolderTech,
} from './configFilePatterns.mjs';
import { findTechForFile } from './techCatalog.mjs';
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

// VCS metadata, dependencies and generated build output are excluded.
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', '.next', 'out', 'dist', 'build', 'coverage']);
// package.json itself and files about package.json already have their own nodes.
const EXCLUDED_FILES = new Set(['package.json', 'PACKAGE_JSON_ICON_DESIGN.md']);
const CONFIG_PATTERNS = new Set(CONFIG_FILE_PATTERNS);

/**
 * Scans rootDir for top-level folders (one level of children) and loose files.
 * Returns a record of node id → node config.
 */
export function scanRootTree(rootDir) {
  const gitignorePath = join(rootDir, '.gitignore');
  const ignorePatterns = existsSync(gitignorePath)
    ? parseGitignore(readFileSync(gitignorePath, 'utf8'))
    : [];
  const entries = readdirSync(rootDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  const nodes = new Map();

  const projectDeps = new Set();
  try {
    const pkgPath = join(rootDir, 'package.json');
    if (existsSync(pkgPath)) {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
      if (pkg.dependencies) {
        for (const dep of Object.keys(pkg.dependencies)) projectDeps.add(dep.toLowerCase());
      }
      if (pkg.devDependencies) {
        for (const dep of Object.keys(pkg.devDependencies)) projectDeps.add(dep.toLowerCase());
      }
    }
  } catch {}

  const folders = entries.filter(
    (entry) =>
      entry.isDirectory() &&
      !entry.name.startsWith('.') &&
      !EXCLUDED_DIRS.has(entry.name) &&
      !isIgnoredPath(entry.name, ignorePatterns),
  );

  function scanDirectory(relDir, depth) {
    const fullDir = join(rootDir, relDir);
    let entries = [];
    try {
      entries = readdirSync(fullDir, { withFileTypes: true })
        .filter((e) => !e.name.startsWith('.'))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return;
    }

    const files = entries.filter((e) => e.isFile()).map((e) => e.name);
    const tech = detectFolderTech(relDir, files);
    const scale = depth === 0 ? 0.8 : depth === 1 ? 0.6 : 0.5;
    const folderName = relDir.split('/').pop() ?? relDir;

    let folderTotalBytes = 0;

    for (const entry of entries) {
      const relPath = `${relDir}/${entry.name}`;
      if (isIgnoredPath(relPath, ignorePatterns)) continue;

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        scanDirectory(relPath, depth + 1);
      } else {
        if (EXCLUDED_FILES.has(entry.name)) continue;
        let fileSize = 1024;
        try {
          fileSize = statSync(join(rootDir, relPath)).size;
        } catch {}
        folderTotalBytes += fileSize;

        const fileTech = findTechForFile(entry.name, { dependencies: projectDeps, filePath: relPath });
        nodes.set(relPath, {
          ...FILE,
          icon: fileTech?.key ?? null,
          color: fileTech ? fileTech.color : FILE.color,
          textBgColor: fileTech ? fileTech.textBgColor : FILE.textBgColor,
          label: entry.name,
          kind: 'file',
          scale: 0.45,
          size: fileSize,
        });
      }
    }

    nodes.set(relDir, {
      icon: tech.icon,
      color: tech.color,
      textBgColor: tech.textBgColor,
      label: folderName,
      kind: 'folder',
      scale,
      size: folderTotalBytes > 0 ? folderTotalBytes : 25000,
    });
  }

  for (const folder of folders) {
    scanDirectory(folder.name, 0);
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
    let fileSize = 1024;
    try {
      fileSize = statSync(join(rootDir, name)).size;
    } catch {}

    if (LOCKFILES.has(name)) {
      const { color, textBgColor } = colorsFor(name);
      nodes.set(name, {
        icon: LOCKFILE_TECH_ICONS[name] ?? null,
        color,
        textBgColor,
        label: name,
        kind: 'file',
        scale: 0.6,
        size: fileSize,
      });
    } else if (name.startsWith('.')) {
      // Rule: Unrecognized dotfiles (.something) are hidden!
      continue;
    } else {
      const fileTech = findTechForFile(name, { dependencies: projectDeps, filePath: name });
      nodes.set(name, {
        ...FILE,
        icon: fileTech?.key ?? null,
        color: fileTech ? fileTech.color : FILE.color,
        textBgColor: fileTech ? fileTech.textBgColor : FILE.textBgColor,
        label: name,
        kind: 'file',
        scale: 0.5,
        size: fileSize,
      });
    }
  }

  return Object.fromEntries(nodes);
}
