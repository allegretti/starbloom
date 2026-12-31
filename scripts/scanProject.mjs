// Combines package.json + root tree + config files into a single project data
// map compatible with the Tree component (Record<nodeId, TechConfig>).
// Usable as a library (returns data) or CLI (prints JSON to stdout).

import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as simpleGit from 'simple-git';
import { scanRootTree, ROOT_GROUP } from './scanRootTree.mjs';
import { scanConfigFiles, CONFIG_GROUP } from './scanConfigFiles.mjs';
import {
  LOCKFILE_PATTERNS,
  LOCKFILE_TECH_ICONS,
  NESTED_CONFIG_FILE_PATTERNS,
  colorsFor,
  isConfigFile,
  techIconFor,
  detectFolderTech,
} from './configFilePatterns.mjs';
import { createScanDiagnostics, withDiagnostics, getScanDiagnostics } from './scanDiagnostics.mjs';
import { attachGitImportsWithCache, attachImportsToData, clearImportCache } from './scanImports.mjs';
import { findTechForPackage, findTechForFile } from './techCatalog.mjs';

export { getScanDiagnostics };

const PACKAGE_JSON_GROUP = {
  icon: 'package.json',
  color: '#cb3837',
  textBgColor: '#e04848',
  label: 'package.json',
  kind: 'group',
  scale: 1.5,
};

const DEPS_GROUP = {
  icon: 'package.json',
  color: '#8b7355',
  textBgColor: '#a08060',
  label: 'Deps',
  kind: 'group',
  scale: 1.2,
};

const DEV_DEPS_GROUP = {
  icon: 'package.json',
  color: '#5d4e37',
  textBgColor: '#7a6a50',
  label: 'Dev Deps',
  kind: 'group',
  scale: 1.2,
};

const SCRIPTS_GROUP = {
  icon: 'scripts',
  color: '#f59e0b',
  textBgColor: '#b45309',
  label: 'Scripts',
  kind: 'group',
  scale: 1.2,
};

const KNOWN_TECH = {
  react: { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 1, label: 'React' },
  'react-dom': { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 0.6, label: 'React DOM' },
  'react-is': { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 0.6, label: 'React Is' },
  next: { icon: 'next', color: '#FFFFFF', textBgColor: '#333333', scale: 0.8, label: 'Next.js' },
  three: { icon: 'three', color: '#049EF4', textBgColor: '#1B6CA8', scale: 0.8, label: 'Three.js' },
  typescript: { icon: 'typescript', color: '#3178C6', textBgColor: '#245A94', scale: 0.8, label: 'TypeScript' },
  javascript: { icon: 'javascript', color: '#F7DF1E', textBgColor: '#B8A103', scale: 0.6, label: 'JavaScript' },
  eslint: { icon: 'eslint', color: '#4B32C3', textBgColor: '#3A2699', scale: 0.8, label: 'ESLint' },
  prettier: { icon: 'prettier', color: '#F7B93E', textBgColor: '#B8860B', scale: 0.6, label: 'Prettier' },
  jest: { icon: 'jest', color: '#99425B', textBgColor: '#7A2F45', scale: 0.6, label: 'Jest' },
  'styled-components': {
    icon: 'styled',
    color: '#DB7093',
    textBgColor: '#B05070',
    scale: 0.6,
    label: 'Styled Components',
  },
  tailwindcss: { icon: null, color: '#38B2AC', textBgColor: '#2C8A85', scale: 0.6, label: 'Tailwind' },
  postcss: { icon: null, color: '#DD3A0A', textBgColor: '#B32E08', scale: 0.5, label: 'PostCSS' },
  autoprefixer: { icon: null, color: '#E76F00', textBgColor: '#B85C00', scale: 0.5, label: 'Autoprefixer' },
  express: { icon: null, color: '#FFFFFF', textBgColor: '#444444', scale: 0.6, label: 'Express' },
  webpack: { icon: null, color: '#8DD6F9', textBgColor: '#2979B9', scale: 0.6, label: 'Webpack' },
  vite: { icon: null, color: '#BD34FE', textBgColor: '#7B22A8', scale: 0.6, label: 'Vite' },
};

const TYPESCRIPT_STYLE = { icon: null, color: '#3178C6', textBgColor: '#245A94', scale: 0.4 };
const SCRIPT_STYLE = { icon: 'script', color: '#10b981', textBgColor: '#047857', scale: 0.8 };
const FALLBACK_STYLE = { icon: null, scale: 0.5 };
const FILE_NODE_DEFAULTS = {
  icon: null,
  color: '#9AA7B8',
  textBgColor: '#6E7A8A',
  yTarget: 0,
};

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const value = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function fallbackColor(name) {
  const hue = hashString(name) % 360;
  return {
    color: hslToHex(hue, 55, 45),
    textBgColor: hslToHex(hue, 55, 32),
  };
}

function styleForPackage(name) {
  if (name.startsWith('@types/')) return { ...TYPESCRIPT_STYLE };
  const known = KNOWN_TECH[name];
  if (known) return { ...known };
  const catalogTech = findTechForPackage(name);
  if (catalogTech) {
    return {
      icon: catalogTech.key,
      color: catalogTech.color,
      textBgColor: catalogTech.textBgColor,
      scale: catalogTech.scale,
      label: catalogTech.label,
    };
  }
  return { ...FALLBACK_STYLE, ...fallbackColor(name) };
}

function nodeForPackage(name, kind) {
  return {
    ...styleForPackage(name),
    label: name,
    kind,
  };
}

/** Drops the per-blob cache (used by tests). */
export function clearScanCaches() {
  clearImportCache();
}

function createBaseScanData(pkg, hasPackageJson = true) {
  const data = {
    root: ROOT_GROUP,
    configs: CONFIG_GROUP,
  };

  if (!hasPackageJson) {
    return data;
  }

  data['package.json'] = PACKAGE_JSON_GROUP;
  data.deps = DEPS_GROUP;
  data.devDeps = DEV_DEPS_GROUP;
  data['npm-scripts'] = SCRIPTS_GROUP;

  for (const [name, version] of Object.entries(pkg.dependencies ?? {})) {
    data[name] = { ...nodeForPackage(name, 'dep'), version: String(version) };
  }
  for (const [name, version] of Object.entries(pkg.devDependencies ?? {})) {
    data[name] = { ...nodeForPackage(name, 'devDep'), version: String(version) };
  }
  for (const [scriptName, command] of Object.entries(pkg.scripts ?? {})) {
    data[`script:${scriptName}`] = {
      ...SCRIPT_STYLE,
      label: scriptName,
      kind: 'devDep',
      command: String(command),
    };
  }

  return data;
}

function collectProjectDeps(pkg) {
  const deps = new Set();
  for (const dep of Object.keys(pkg.dependencies ?? {})) deps.add(dep.toLowerCase());
  for (const dep of Object.keys(pkg.devDependencies ?? {})) deps.add(dep.toLowerCase());
  return deps;
}

async function listGitTrackedTree(git, ref) {
  const trackedFilesResult = await git.raw(['-c', 'core.quotepath=false', 'ls-tree', '-r', '-l', ref]);
  const trackedFiles = [];
  const fileSizes = new Map();
  const blobShas = new Map();

  for (const line of trackedFilesResult.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    if (parts.length !== 2 || !parts[0] || !parts[1]) continue;
    const meta = parts[0].trim().split(/\s+/);
    const sha = meta[2];
    const sizeStr = meta[3];
    const filePath = parts[1];
    trackedFiles.push(filePath);
    if (sha) blobShas.set(filePath, sha);
    if (sizeStr && sizeStr !== '-') {
      const bytes = parseInt(sizeStr, 10);
      if (Number.isFinite(bytes) && bytes > 0) fileSizes.set(filePath, bytes);
    }
  }

  return { trackedFiles, fileSizes, blobShas };
}

function registerGitConfigNodes(data, trackedFiles, fileSizes, blobShas) {
  for (const file of trackedFiles) {
    if (file.includes('/') && !NESTED_CONFIG_FILE_PATTERNS.includes(file)) continue;
    if (isConfigFile(file)) {
      const { color, textBgColor } = colorsFor(file);
      const techIcon = techIconFor(file);
      data[file] = {
        icon: techIcon ?? null,
        label: file,
        kind: 'config',
        scale: 0.45,
        color,
        textBgColor,
        hash: blobShas.get(file),
        size: fileSizes.get(file) ?? 1024,
      };
      if (techIcon) {
        data[file].badge = 'configs';
      }
    } else if (LOCKFILE_PATTERNS.includes(file)) {
      const { color, textBgColor } = colorsFor(file);
      data[file] = {
        icon: LOCKFILE_TECH_ICONS[file] ?? null,
        label: file,
        kind: 'file',
        scale: 0.6,
        color,
        textBgColor,
        hash: blobShas.get(file),
        size: fileSizes.get(file) ?? 1024,
      };
    }
  }
}

async function annotateWorktreeGitHashes(data, rootDir) {
  try {
    const git = simpleGit.simpleGit(rootDir);
    const isRepo = await git.checkIsRepo().catch(() => false);
    if (!isRepo) return;

    const fileHashMap = new Map();
    const lsFiles = await git.raw(['-c', 'core.quotepath=false', 'ls-files', '-s']).catch(() => '');
    for (const line of lsFiles.split('\n')) {
      const parts = line.split('\t');
      if (parts.length === 2 && parts[0] && parts[1]) {
        const sha = parts[0].split(' ')[1];
        if (sha) fileHashMap.set(parts[1], sha);
      }
    }

    const statusResult = await git.raw(['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-uall']).catch(() => '');
    for (const line of statusResult.split('\n')) {
      if (!line) continue;
      const idx = line[0];
      const wt = line[1];
      const filePath = line.slice(3).trim();
      if (idx === 'M' || wt === 'M' || idx === 'T' || wt === 'T') {
        fileHashMap.set(filePath, `worktree-dirty-${filePath}`);
      } else if (idx === '?' || wt === '?') {
        fileHashMap.set(filePath, `worktree-untracked-${filePath}`);
      }
    }

    for (const [nodeId, cfg] of Object.entries(data)) {
      if (cfg && (cfg.kind === 'file' || cfg.kind === 'config')) {
        const h = fileHashMap.get(nodeId);
        if (h) cfg.hash = h;
      }
    }
  } catch {
    // Ignore git metadata errors in plain directories
  }
}

async function scanAtGitRef(rootDir, ref) {
  const git = simpleGit.simpleGit(rootDir);
  const isRepo = await git.checkIsRepo().catch(() => false);
  if (!isRepo) {
    return scanWorktree(rootDir);
  }

  let pkg = {};
  let hasPackageJson = false;
  try {
    const pkgContent = await git.raw(['show', `${ref}:package.json`]);
    pkg = JSON.parse(pkgContent);
    hasPackageJson = true;
  } catch {
    pkg = {};
  }

  let trackedTree;
  try {
    trackedTree = await listGitTrackedTree(git, ref);
  } catch (err) {
    if (ref === 'HEAD') {
      const headExists = await git
        .raw(['rev-parse', '--verify', 'HEAD'])
        .then(() => true)
        .catch(() => false);
      if (!headExists) {
        return scanWorktree(rootDir);
      }
    }
    throw err;
  }
  const { trackedFiles, fileSizes, blobShas } = trackedTree;
  const diagnostics = createScanDiagnostics();
  const data = createBaseScanData(pkg, hasPackageJson);
  const projectDeps = collectProjectDeps(pkg);

  Object.assign(data, buildRootTreeFromGitFiles(trackedFiles, fileSizes, projectDeps, blobShas));
  registerGitConfigNodes(data, trackedFiles, fileSizes, blobShas);
  await attachGitImportsWithCache(data, rootDir, trackedFiles, blobShas, git, ref, diagnostics);
  return withDiagnostics(data, diagnostics);
}

async function scanWorktree(rootDir) {
  let pkg = {};
  let hasPackageJson = false;
  try {
    pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
    hasPackageJson = true;
  } catch {
    pkg = {};
  }

  const diagnostics = createScanDiagnostics();
  const data = createBaseScanData(pkg, hasPackageJson);
  Object.assign(data, scanRootTree(rootDir));
  Object.assign(data, scanConfigFiles(rootDir));

  await annotateWorktreeGitHashes(data, rootDir);
  await attachImportsToData(data, rootDir, Object.keys(data), null, null, diagnostics);
  return withDiagnostics(data, diagnostics);
}

/**
 * Scans a project directory and returns the full node data map for the Tree.
 * If `ref` is provided, scans at that git ref (branch/tag/commit) instead of cwd.
 */
export async function scanProject(rootDir, ref) {
  if (ref && ref !== 'WORKTREE') {
    return scanAtGitRef(rootDir, ref);
  }
  return scanWorktree(rootDir);
}

const isMainModule = process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const target = process.argv[2] ?? process.cwd();
  const ref = process.argv[3];
  scanProject(target, ref)
    .then((data) => {
      console.log(JSON.stringify(data, null, 2));
    })
    .catch((err) => {
      console.error('scan failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    });
}

function createGitFileNode(fileName, relPath, scale, projectDeps, fileSize, blobHash) {
  const fileTech = findTechForFile(fileName, { dependencies: projectDeps, filePath: relPath });
  return {
    ...FILE_NODE_DEFAULTS,
    icon: fileTech?.key ?? null,
    color: fileTech ? fileTech.color : FILE_NODE_DEFAULTS.color,
    textBgColor: fileTech ? fileTech.textBgColor : FILE_NODE_DEFAULTS.textBgColor,
    label: fileName,
    kind: 'file',
    scale,
    hash: blobHash,
    size: fileSize,
  };
}

/**
 * Builds root tree data from git-tracked files matching `scanRootTree`.
 */
export function buildRootTreeFromGitFiles(
  trackedFiles,
  fileSizes = new Map(),
  projectDeps = new Set(),
  blobShas = new Map(),
) {
  const nodes = new Map();
  const EXCLUDED_FILES = new Set(['package.json', 'PACKAGE_JSON_ICON_DESIGN.md']);
  const folderFilesMap = new Map();
  const folderSizesMap = new Map();

  for (const relPath of trackedFiles) {
    const segments = relPath.split('/');
    if (segments.some((s) => s.startsWith('.'))) continue;
    const fileName = segments[segments.length - 1];
    if (EXCLUDED_FILES.has(fileName)) continue;

    const fileSize = fileSizes.get(relPath) ?? fileSizes.get(fileName) ?? 1024;

    if (segments.length === 1) {
      if (isConfigFile(fileName) || LOCKFILE_PATTERNS.includes(fileName)) continue;
      if (!nodes.has(fileName)) {
        nodes.set(fileName, createGitFileNode(fileName, relPath, 0.5, projectDeps, fileSize, blobShas.get(relPath)));
      }
      continue;
    }

    for (let i = 1; i < segments.length; i++) {
      const folderPath = segments.slice(0, i).join('/');
      if (!folderFilesMap.has(folderPath)) folderFilesMap.set(folderPath, []);
      folderFilesMap.get(folderPath).push(fileName);
      folderSizesMap.set(folderPath, (folderSizesMap.get(folderPath) ?? 0) + fileSize);
    }

    if (!nodes.has(relPath)) {
      nodes.set(relPath, createGitFileNode(fileName, relPath, 0.45, projectDeps, fileSize, blobShas.get(relPath)));
    }
  }

  for (const [folderPath, files] of folderFilesMap.entries()) {
    const slashCount = (folderPath.match(/\//g) || []).length;
    const scale = slashCount === 0 ? 0.8 : slashCount === 1 ? 0.6 : 0.5;
    const folderName = folderPath.split('/').pop();
    const tech = detectFolderTech(folderPath, files);

    nodes.set(folderPath, {
      icon: tech.icon,
      color: tech.color,
      textBgColor: tech.textBgColor,
      label: folderName,
      kind: 'folder',
      scale,
      yTarget: 0,
      size: folderSizesMap.get(folderPath) ?? 25000,
    });
  }

  return Object.fromEntries(nodes);
}
