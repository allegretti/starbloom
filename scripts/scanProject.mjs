// Combines package.json + root tree + config files into a single project data
// map compatible with the Tree component (Record<nodeId, TechConfig>).
// Usable as a library (returns data) or CLI (prints JSON to stdout).
// Optional `ref` parameter: when provided, scans the project at that git ref
// (branch, tag, or commit hash) using git commands instead of the current working directory.

import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as simpleGit from 'simple-git';
import { readBlobsBatch } from '../server/git.mjs';
import { scanRootTree, ROOT_GROUP } from './scanRootTree.mjs';
import { scanConfigFiles, CONFIG_GROUP } from './scanConfigFiles.mjs';
import {
  CONFIG_FILE_PATTERNS,
  LOCKFILE_PATTERNS,
  CONFIG_TECH_ICONS,
  colorsFor,
  isConfigFile,
  techIconFor,
  detectFolderTech,
} from './configFilePatterns.mjs';
import { scanFileImports, extractImportSpecifiers, resolveImportTarget } from './scanImports.mjs';
import { findTechForPackage, findTechForFile } from './techCatalog.mjs';

// When ref is provided, we build the tree from git data.
// The frontend will fetch config data via /api/git/scan?ref=<ref> server endpoint.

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
  color: '#8b4513',
  textBgColor: '#a0522d',
  label: 'Scripts',
  kind: 'group',
  scale: 1.2,
};

// Curated styling for well-known packages. Keys must exist in the client-side
// iconRegistry; unknown packages fall back to a generic hashed color.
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
const SCRIPT_STYLE = { icon: 'script', color: '#8b4513', textBgColor: '#a0522d', scale: 0.8 };
const FALLBACK_STYLE = { icon: null, scale: 0.5 };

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

function prettifyName(name) {
  const base = name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name;
  return base
    .split(/[-_./]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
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
  const style = styleForPackage(name);
  return {
    ...style,
    label: name,
    kind,
  };
}

const CODE_FILE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
const isCodeFile = (file) => CODE_FILE_EXTENSIONS.some((ext) => file.endsWith(ext));

// Import specifiers keyed by blob SHA. A blob is immutable, so replaying the
// timeline only re-reads (and re-parses) the files whose SHA actually changed;
// unchanged files are resolved back from this cache. This is what keeps a
// full scan of a 9k-file repository at a few hundred milliseconds per commit.
const SPECIFIER_CACHE_LIMIT = 20000;
const specifiersByBlobSha = new Map();

function cacheSpecifiers(sha, specifiers) {
  if (!sha) return;
  if (specifiersByBlobSha.size >= SPECIFIER_CACHE_LIMIT && !specifiersByBlobSha.has(sha)) {
    const oldest = specifiersByBlobSha.keys().next().value;
    if (oldest !== undefined) specifiersByBlobSha.delete(oldest);
  }
  specifiersByBlobSha.set(sha, specifiers);
}

/** Resolves already-extracted specifiers against the current node set. */
function resolveSpecifiersToNodes(filePath, specifiers, knownNodes) {
  const targets = new Set();
  for (const spec of specifiers) {
    const resolved = resolveImportTarget(filePath, spec, knownNodes);
    if (resolved && resolved.target !== filePath) targets.add(resolved.target);
  }
  return Array.from(targets).sort();
}

/** Drops the per-blob cache (used by tests). */
export function clearScanCaches() {
  specifiersByBlobSha.clear();
}

const MAX_UNREAD_SAMPLE = 50;

function createScanDiagnostics() {
  return { unreadFiles: [], unreadFileCount: 0, error: null };
}

function noteUnreadFile(diagnostics, file) {
  diagnostics.unreadFileCount += 1;
  if (diagnostics.unreadFiles.length < MAX_UNREAD_SAMPLE) diagnostics.unreadFiles.push(file);
}

// Diagnostics travel on the scan object but must not become a node in the tree,
// so the property is non-enumerable: Object.entries/JSON.stringify ignore it and
// `getScanDiagnostics` is the only reader.
function withDiagnostics(data, diagnostics) {
  Object.defineProperty(data, 'diagnostics', {
    value: diagnostics,
    enumerable: false,
    configurable: true,
  });
  return data;
}

/** Reads the diagnostics attached by `scanProject` (null for older results). */
export function getScanDiagnostics(scan) {
  return scan && typeof scan === 'object' ? (scan.diagnostics ?? null) : null;
}

async function attachImportsToData(data, rootDir, files, gitInstance, ref, diagnostics) {
  try {
    const knownNodes = new Set(Object.keys(data));
    const codeFiles = files.filter(isCodeFile);

    const attach = (file, content) => {
      const resolved = scanFileImports(file, content, knownNodes);
      if (resolved.length > 0 && data[file]) {
        data[file].imports = resolved;
      }
    };

    if (!ref || ref === 'WORKTREE') {
      for (const file of codeFiles) {
        try {
          attach(file, readFileSync(join(rootDir, file), 'utf8'));
        } catch {
          noteUnreadFile(diagnostics, file);
        }
      }
    } else if (gitInstance) {
      for (const file of codeFiles) {
        try {
          attach(file, await gitInstance.raw(['show', `${ref}:${file}`]));
        } catch {
          noteUnreadFile(diagnostics, file);
        }
      }
    }
  } catch (err) {
    diagnostics.error = err instanceof Error ? err.message : String(err);
  }
}

/**
 * Scans a project directory and returns the full node data map for the Tree.
 * If `ref` is provided, scans at that git ref (branch/tag/commit) instead of cwd.
 * Requires a package.json accessible at the ref (or rootDir if ref is not provided).
 */
export async function scanProject(rootDir, ref) {
  let pkg;

  if (ref && ref !== 'WORKTREE') {
    // Git-aware mode: read project state at the given ref
    const git = simpleGit.simpleGit(rootDir);
    const isRepo = await git.checkIsRepo().catch(() => false);
    if (!isRepo) {
      return scanProject(rootDir, 'WORKTREE');
    }

    // Read package.json from the ref (commits created before package.json existed fall back to {})
    try {
      const pkgContent = await git.raw(['show', `${ref}:package.json`]);
      pkg = JSON.parse(pkgContent);
    } catch {
      pkg = {};
    }

    // Get all tracked files at this ref (respects .gitignore natively)
    // Using git ls-tree -r -l which lists all tracked files and their byte sizes
    const trackedFilesResult = await git.raw(['ls-tree', '-r', '-l', ref]);
    const trackedFiles = [];
    const fileSizes = new Map();
    const blobShas = new Map();
    for (const line of trackedFilesResult.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('\t');
      if (parts.length === 2 && parts[0] && parts[1]) {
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
    }

    // Build data map from git results
    const diagnostics = createScanDiagnostics();
    const data = {
      root: ROOT_GROUP,
      'package.json': PACKAGE_JSON_GROUP,
      deps: DEPS_GROUP,
      devDeps: DEV_DEPS_GROUP,
      'npm-scripts': SCRIPTS_GROUP,
      configs: CONFIG_GROUP,
    };

    // Add dependencies from package.json at this ref
    if (pkg.dependencies) {
      for (const [name, version] of Object.entries(pkg.dependencies)) {
        data[name] = { ...nodeForPackage(name, 'dep'), version: String(version) };
      }
    }
    if (pkg.devDependencies) {
      for (const [name, version] of Object.entries(pkg.devDependencies)) {
        data[name] = { ...nodeForPackage(name, 'devDep'), version: String(version) };
      }
    }

    // Add scripts
    for (const [scriptName, command] of Object.entries(pkg.scripts ?? {})) {
      data[`script:${scriptName}`] = {
        ...SCRIPT_STYLE,
        label: scriptName,
        kind: 'devDep',
        command: String(command),
      };
    }

    const projectDeps = new Set();
    if (pkg.dependencies) {
      for (const dep of Object.keys(pkg.dependencies)) projectDeps.add(dep.toLowerCase());
    }
    if (pkg.devDependencies) {
      for (const dep of Object.keys(pkg.devDependencies)) projectDeps.add(dep.toLowerCase());
    }

    // Build root tree data from git-tracked files
    const rootData = buildRootTreeFromGitFiles(trackedFiles, fileSizes, projectDeps, blobShas);
    Object.assign(data, rootData);

    // Add config nodes as individual entries in data (for Tree compatibility)
    for (const file of trackedFiles) {
      if (file.includes('/')) continue;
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
          icon: null,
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

    // Architecture mesh: resolve imports for every code file, but only read the
    // blobs whose SHA is not cached yet (normally just the commit's changes).
    try {
      const knownNodes = new Set(Object.keys(data));
      const codeFiles = trackedFiles.filter(isCodeFile);
      const uncached = [];

      for (const file of codeFiles) {
        const sha = blobShas.get(file);
        if (!sha) continue;
        const cachedSpecifiers = specifiersByBlobSha.get(sha);
        if (cachedSpecifiers) {
          const resolved = resolveSpecifiersToNodes(file, cachedSpecifiers, knownNodes);
          if (resolved.length > 0 && data[file]) data[file].imports = resolved;
        } else {
          uncached.push({ path: file, sha });
        }
      }

      if (uncached.length > 0) {
        const blobContents = await readBlobsBatch(rootDir, uncached);
        for (const { path, sha } of uncached) {
          const content = blobContents.get(path);
          if (content === undefined) {
            noteUnreadFile(diagnostics, path);
            continue;
          }
          const specifiers = extractImportSpecifiers(content);
          cacheSpecifiers(sha, specifiers);
          const resolved = resolveSpecifiersToNodes(path, specifiers, knownNodes);
          if (resolved.length > 0 && data[path]) data[path].imports = resolved;
        }
      }
    } catch {
      // Batch read unavailable: fall back to one `git show` per file.
      await attachImportsToData(data, rootDir, trackedFiles, git, ref, diagnostics);
    }
    return withDiagnostics(data, diagnostics);
  } else {
    // Default mode: scan current working directory (existing behavior)
    try {
      pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
    } catch {
      pkg = {};
    }

    const diagnostics = createScanDiagnostics();
    const data = {
      root: ROOT_GROUP,
      'package.json': PACKAGE_JSON_GROUP,
      deps: DEPS_GROUP,
      devDeps: DEV_DEPS_GROUP,
      'npm-scripts': SCRIPTS_GROUP,
      configs: CONFIG_GROUP,
    };

    const addDeps = (deps, kind) => {
      for (const [name, version] of Object.entries(deps ?? {})) {
        data[name] = { ...nodeForPackage(name, kind), version: String(version) };
      }
    };

    addDeps(pkg.dependencies, 'dep');
    addDeps(pkg.devDependencies, 'devDep');

    for (const [scriptName, command] of Object.entries(pkg.scripts ?? {})) {
      data[`script:${scriptName}`] = {
        ...SCRIPT_STYLE,
        label: scriptName,
        kind: 'devDep',
        command: String(command),
      };
    }

    Object.assign(data, scanRootTree(rootDir));
    Object.assign(data, scanConfigFiles(rootDir));

    try {
      const git = simpleGit.simpleGit(rootDir);
      const isRepo = await git.checkIsRepo().catch(() => false);
      if (isRepo) {
        const fileHashMap = new Map();
        const lsFiles = await git.raw(['ls-files', '-s']).catch(() => '');
        for (const line of lsFiles.split('\n')) {
          const parts = line.split('\t');
          if (parts.length === 2 && parts[0] && parts[1]) {
            const sha = parts[0].split(' ')[1];
            if (sha) fileHashMap.set(parts[1], sha);
          }
        }
        const statusResult = await git.raw(['status', '--porcelain=v1', '-uall']).catch(() => '');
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
      }
    } catch {
      // Ignore git metadata errors in plain directories
    }

    const files = Object.keys(data);
    await attachImportsToData(data, rootDir, files, null, null, diagnostics);
    return withDiagnostics(data, diagnostics);
  }
}

// --- CLI mode: print JSON to stdout ---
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

/**
 * Builds root tree data from git-tracked files.
 * Takes the flat list of file paths from git ls-tree and builds a hierarchical
 * structure matching what scanRootTree produces (folders with children + loose files).
 */
export function buildRootTreeFromGitFiles(
  trackedFiles,
  fileSizes = new Map(),
  projectDeps = new Set(),
  blobShas = new Map(),
) {
  const FILE = {
    icon: null,
    color: '#9AA7B8',
    textBgColor: '#6E7A8A',
    yTarget: 0,
  };

  const nodes = new Map();
  const EXCLUDED_FILES = new Set(['package.json', 'PACKAGE_JSON_ICON_DESIGN.md']);
  const folderFilesMap = new Map(); // folderPath -> array of files under it
  const folderSizesMap = new Map(); // folderPath -> total byte size

  // 1. Group files and collect folder paths
  for (const relPath of trackedFiles) {
    const segments = relPath.split('/');
    // Skip hidden files and directories starting with '.'
    if (segments.some((s) => s.startsWith('.'))) continue;
    const fileName = segments[segments.length - 1];
    if (EXCLUDED_FILES.has(fileName)) continue;

    const fileSize = fileSizes.get(relPath) ?? fileSizes.get(fileName) ?? 1024;

    if (segments.length === 1) {
      // Root-level loose file
      if (isConfigFile(fileName) || LOCKFILE_PATTERNS.includes(fileName)) continue;
      if (!nodes.has(fileName)) {
        const fileTech = findTechForFile(fileName, { dependencies: projectDeps, filePath: relPath });
        nodes.set(fileName, {
          ...FILE,
          icon: fileTech?.key ?? null,
          color: fileTech ? fileTech.color : FILE.color,
          textBgColor: fileTech ? fileTech.textBgColor : FILE.textBgColor,
          label: fileName,
          kind: 'file',
          scale: 0.5,
          hash: blobShas.get(relPath),
          size: fileSize,
        });
      }
    } else {
      // Nested file: record all ancestor folder paths
      for (let i = 1; i < segments.length; i++) {
        const folderPath = segments.slice(0, i).join('/');
        if (!folderFilesMap.has(folderPath)) {
          folderFilesMap.set(folderPath, []);
        }
        folderFilesMap.get(folderPath).push(fileName);
        folderSizesMap.set(folderPath, (folderSizesMap.get(folderPath) ?? 0) + fileSize);
      }

      // Add the file leaf node
      if (!nodes.has(relPath)) {
        const fileTech = findTechForFile(fileName, { dependencies: projectDeps, filePath: relPath });
        nodes.set(relPath, {
          ...FILE,
          icon: fileTech?.key ?? null,
          color: fileTech ? fileTech.color : FILE.color,
          textBgColor: fileTech ? fileTech.textBgColor : FILE.textBgColor,
          label: fileName,
          kind: 'file',
          scale: 0.45,
          hash: blobShas.get(relPath),
          size: fileSize,
        });
      }
    }
  }

  // 2. Create folder cluster nodes with context-aware tech detection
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
