import type { NextApiRequest, NextApiResponse } from 'next';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gitOrNull, isSafeRef, runGit, readBlobsBatch, isGitRepo } from '../../../../server/git.mjs';
import { parseGitignore, isIgnoredPath } from '../../../../scripts/gitignore.mjs';
import { ApiError, queryString, toApiError } from '@/lib/apiError';
import { LOCKFILES } from '@/lib/treeGraph';
import { generateHarmonicChildColor } from '@/lib/colorHarmony';
import { extractImportSpecifiers, resolveImportTarget } from '@/lib/architectureMesh';
import { findTechForPackage, findTechForFile, findTechForFolder } from '@/config/techCatalog';

// Module-level caches to avoid re-reading and regex-parsing unchanged files across scans
const worktreeFileCache = new Map<string, { mtimeMs: number; size: number; specifiers: string[] }>();
const blobSpecifiersCache = new Map<string, string[]>();

function resolveSpecifiersToKnownNodes(filePath: string, specifiers: string[], knownNodes: Set<string>): string[] {
  const resolvedTargets = new Set<string>();
  for (let i = 0; i < specifiers.length; i++) {
    const spec = specifiers[i]!;
    const resolved = resolveImportTarget(filePath, spec, knownNodes);
    if (resolved && resolved.target !== filePath) {
      resolvedTargets.add(resolved.target);
    }
  }
  return Array.from(resolvedTargets).sort();
}

export type ScanResponse =
  | {
      scan: Record<string, any>;
      ref: string;
      projectPath: string;
    }
  | ApiError;

const KNOWN_TECH: Record<string, { icon: string; color: string; textBgColor: string; scale: number; label: string }> = {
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
};

const CONFIG_TECH_ICONS: Record<string, string> = {
  '.eslintrc': 'eslint',
  '.eslintrc.json': 'eslint',
  'eslint.config.js': 'eslint',
  '.eslintignore': 'eslint',
  '.prettierrc': 'prettier',
  '.prettierrc.json': 'prettier',
  'prettier.config.js': 'prettier',
  '.prettierignore': 'prettier',
  'next.config.js': 'next',
  'next.config.mjs': 'next',
  'next-env.d.ts': 'next',
  '.next-env.d.ts': 'next',
  'tsconfig.json': 'typescript',
  'jsconfig.json': 'typescript',
};

const CONFIG_FILE_COLORS: Record<string, [string, string]> = {
  '.eslintrc': ['#4B32C3', '#3A2699'],
  '.eslintrc.json': ['#4B32C3', '#3A2699'],
  'eslint.config.js': ['#4B32C3', '#3A2699'],
  '.eslintignore': ['#4B32C3', '#3A2699'],
  '.prettierrc': ['#F7B93E', '#B8860B'],
  '.prettierrc.json': ['#F7B93E', '#B8860B'],
  'prettier.config.js': ['#F7B93E', '#B8860B'],
  '.prettierignore': ['#F7B93E', '#B8860B'],
  'next.config.js': ['#FFFFFF', '#333333'],
  'next.config.mjs': ['#FFFFFF', '#333333'],
  'next-env.d.ts': ['#FFFFFF', '#333333'],
  '.next-env.d.ts': ['#FFFFFF', '#333333'],
  'tsconfig.json': ['#3178C6', '#245A94'],
  'jsconfig.json': ['#3178C6', '#245A94'],
  '.gitignore': ['#F05033', '#C4402A'],
  '.gitattributes': ['#F05033', '#C4402A'],
  'yarn.lock': ['#2C8EBB', '#1F6A8A'],
  'package-lock.json': ['#CB3837', '#9E2A2A'],
  'pnpm-lock.yaml': ['#F69220', '#B86D18'],
  'bun.lockb': ['#FBF0DF', '#4A3525'],
  'npm-shrinkwrap.json': ['#CB3837', '#9E2A2A'],
  '.nvmrc': ['#388E3C', '#2E7D32'],
  '.node-version': ['#388E3C', '#2E7D32'],
  '.tool-versions': ['#388E3C', '#2E7D32'],
  Dockerfile: ['#2496ED', '#1B73B8'],
  'docker-compose.yml': ['#2496ED', '#1B73B8'],
  'vercel.json': ['#FFFFFF', '#333333'],
  'jest.config.js': ['#C21325', '#9C0F1E'],
  'jest.config.ts': ['#C21325', '#9C0F1E'],
};

const CONFIG_FILE_PATTERNS = new Set([
  'pnpm-workspace.yaml',
  '.npmrc',
  '.yarnrc',
  '.node-version',
  '.nvmrc',
  '.tool-versions',
  'tsconfig.json',
  'jsconfig.json',
  'babel.config.js',
  '.babelrc',
  '.eslintrc',
  '.eslintrc.json',
  'eslint.config.js',
  '.eslintignore',
  '.prettierrc',
  '.prettierrc.json',
  'prettier.config.js',
  '.prettierignore',
  '.editorconfig',
  'next.config.js',
  'next.config.mjs',
  'next-env.d.ts',
  '.next-env.d.ts',
  'sandbox.config.json',
  'turbo.json',
  'jest.config.js',
  'jest.config.ts',
  'vitest.config.ts',
  'playwright.config.ts',
  'cypress.config.js',
  'cypress.config.ts',
  '.env',
  '.env.example',
  '.env.template',
  '.env.local',
  '.env.development',
  '.env.production',
  '.gitignore',
  '.gitattributes',
  'lint-staged.config.js',
  '.lintstagedrc',
  'Dockerfile',
  'docker-compose.yml',
  'vercel.json',
  'netlify.toml',
]);

const KNOWN_TECH_KEYWORDS: Record<string, { icon: string | null; colors: [string, string] }> = {
  next: { icon: 'next', colors: ['#FFFFFF', '#333333'] },
  react: { icon: 'react', colors: ['#1B84C4', '#2196F3'] },
  typescript: { icon: 'typescript', colors: ['#3178C6', '#245A94'] },
  ts: { icon: 'typescript', colors: ['#3178C6', '#245A94'] },
  javascript: { icon: 'javascript', colors: ['#F7DF1E', '#B8A103'] },
  js: { icon: 'javascript', colors: ['#F7DF1E', '#B8A103'] },
  eslint: { icon: 'eslint', colors: ['#4B32C3', '#3A2699'] },
  prettier: { icon: 'prettier', colors: ['#F7B93E', '#B8860B'] },
  jest: { icon: 'jest', colors: ['#99425B', '#7A2F45'] },
  vitest: { icon: null, colors: ['#FCC72B', '#C4971A'] },
  three: { icon: 'three', colors: ['#049EF4', '#1B6CA8'] },
  styled: { icon: 'styled', colors: ['#DB7093', '#B05070'] },
  tailwind: { icon: null, colors: ['#38B2AC', '#2C8A85'] },
  postcss: { icon: null, colors: ['#DD3A0A', '#B32E08'] },
  babel: { icon: null, colors: ['#F9DC3E', '#C2AA22'] },
  vite: { icon: null, colors: ['#BD34FE', '#7B22A8'] },
  webpack: { icon: null, colors: ['#8DD6F9', '#2979B9'] },
  turbo: { icon: null, colors: ['#0070F3', '#0051B3'] },
};

function matchKnownTech(name: string): { icon: string | null; colors: [string, string] } | null {
  const clean = name.startsWith('.') ? name.slice(1) : name;
  const lower = clean.toLowerCase();
  const tokens = lower.split(/[-_.]/);
  const firstToken = tokens[0] ?? '';

  if (firstToken && KNOWN_TECH_KEYWORDS[firstToken]) {
    return KNOWN_TECH_KEYWORDS[firstToken]!;
  }

  for (const [key, tech] of Object.entries(KNOWN_TECH_KEYWORDS)) {
    if (firstToken.startsWith(key)) {
      return tech;
    }
  }

  return null;
}

const KNOWN_FOLDER_TECH: Record<string, { icon: string; colors: [string, string] }> = {
  react: { icon: 'react', colors: ['#1B84C4', '#2196F3'] },
  typescript: { icon: 'typescript', colors: ['#3178C6', '#245A94'] },
  javascript: { icon: 'javascript', colors: ['#F7DF1E', '#B8A103'] },
  next: { icon: 'next', colors: ['#FFFFFF', '#333333'] },
  jest: { icon: 'jest', colors: ['#99425B', '#7A2F45'] },
  styled: { icon: 'styled', colors: ['#DB7093', '#B05070'] },
  scripts: { icon: 'scripts', colors: ['#8b4513', '#a0522d'] },
  folder: { icon: 'folder', colors: ['#E3A857', '#8A6420'] },
};

function detectFolderTech(folderPath: string, files: string[] = []): { icon: string; colors: [string, string] } {
  const parts = folderPath.split('/').filter(Boolean);
  const basename = (parts[parts.length - 1] ?? '').toLowerCase();

  // Next.js routing folders
  if (basename === 'pages' || basename === 'app' || parts.includes('pages') || parts.includes('app')) {
    return KNOWN_FOLDER_TECH['next']!;
  }

  // Scripts / CLI folders
  if (basename === 'scripts' || basename === 'bin') {
    return KNOWN_FOLDER_TECH['scripts']!;
  }

  // Testing folders
  if (
    basename === 'test' ||
    basename === 'tests' ||
    basename === '__tests__' ||
    basename === 'spec' ||
    basename === 'specs'
  ) {
    return KNOWN_FOLDER_TECH['jest']!;
  }

  // Styles folders
  if (basename === 'styles' || basename === 'style' || basename === 'css') {
    return KNOWN_FOLDER_TECH['styled']!;
  }

  // Inspect files within the folder
  if (Array.isArray(files) && files.length > 0) {
    if (files.some((f) => f.endsWith('.tsx') || f.endsWith('.jsx'))) {
      return KNOWN_FOLDER_TECH['react']!;
    }
    if (files.some((f) => f.includes('.test.') || f.includes('.spec.'))) {
      return KNOWN_FOLDER_TECH['jest']!;
    }
    if (files.some((f) => f.endsWith('.styled.ts') || f.endsWith('.styled.tsx') || f.endsWith('.module.css'))) {
      return KNOWN_FOLDER_TECH['styled']!;
    }
    if (files.some((f) => f.endsWith('.ts') || f.endsWith('.d.ts'))) {
      return KNOWN_FOLDER_TECH['typescript']!;
    }
    if (files.some((f) => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs'))) {
      return KNOWN_FOLDER_TECH['javascript']!;
    }
  }

  return KNOWN_FOLDER_TECH['folder']!;
}

const EXCLUDED_FILES = new Set(['package.json', 'PACKAGE_JSON_ICON_DESIGN.md']);

function collectLocalFiles(rootDir: string): string[] {
  const gitignorePath = join(rootDir, '.gitignore');
  let ignorePatterns: string[] = [];
  try {
    if (existsSync(gitignorePath)) {
      ignorePatterns = parseGitignore(readFileSync(gitignorePath, 'utf8'));
    }
  } catch {}

  const defaultExcludes = new Set(['.git', 'node_modules', '.next', 'out', 'dist', 'coverage', '.cache']);
  const files: string[] = [];

  function walk(currentDir: string, relDir: string) {
    let entries: import('node:fs').Dirent[] = [];
    try {
      entries = readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') && entry.name !== '.gitignore') continue;
      if (defaultExcludes.has(entry.name)) continue;
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (isIgnoredPath(relPath, ignorePatterns)) continue;
      if (entry.isDirectory()) {
        walk(join(currentDir, entry.name), relPath);
      } else if (entry.isFile()) {
        files.push(relPath);
      }
    }
  }

  walk(rootDir, '');
  return files;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<ScanResponse>) {
  const ref = queryString(req.query['ref'], 'HEAD');
  if (!isSafeRef(ref)) {
    return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
  }

  try {
    const projectPath = process.cwd();
    const isRepo = await isGitRepo(projectPath);
    const effectiveRef = !isRepo ? 'WORKTREE' : ref;

    // Read package.json: from working tree or git ref; non-fatal if missing.
    let pkg: any = {};
    try {
      if (effectiveRef === 'WORKTREE') {
        const pkgContent = readFileSync(join(projectPath, 'package.json'), 'utf8');
        pkg = JSON.parse(pkgContent);
      } else {
        const pkgContent = (await gitOrNull(projectPath, ['show', `${effectiveRef}:package.json`])) || '{}';
        pkg = JSON.parse(pkgContent);
      }
    } catch {
      pkg = {};
    }

    // Build the scan data map - Tree compatible format
    const scan: Record<string, any> = {
      root: {
        icon: null,
        color: '#1a1a1a',
        textBgColor: '#1a1a1a',
        label: 'root',
        kind: 'folder',
        scale: 1,
      },
      'package.json': {
        icon: 'package.json',
        color: '#cb3837',
        textBgColor: '#e04848',
        label: 'package.json',
        kind: 'group',
        scale: 1.5,
      },
      deps: {
        icon: 'package.json',
        color: '#8b7355',
        textBgColor: '#a08060',
        label: 'Deps',
        kind: 'group',
        scale: 1.2,
      },
      devDeps: {
        icon: 'package.json',
        color: '#5d4e37',
        textBgColor: '#7a6a50',
        label: 'Dev Deps',
        kind: 'group',
        scale: 1.2,
      },
      'npm-scripts': {
        icon: 'scripts',
        color: '#8b4513',
        textBgColor: '#a0522d',
        label: 'Scripts',
        kind: 'group',
        scale: 1.2,
      },
      configs: {
        icon: 'configs',
        color: '#6b7280',
        textBgColor: '#9ca3af',
        label: 'Configs',
        kind: 'group',
        scale: 1,
      },
    };

    // Add dependencies from package.json at this ref (with versions for diffing)
    if (pkg.dependencies) {
      const depEntries = Object.entries(pkg.dependencies);
      for (let i = 0; i < depEntries.length; i++) {
        const [name, version] = depEntries[i]!;
        const catalogTech = findTechForPackage(name);
        const tech =
          KNOWN_TECH[name] ??
          (catalogTech
            ? {
                icon: catalogTech.key,
                color: catalogTech.color,
                textBgColor: catalogTech.textBgColor,
                scale: catalogTech.scale,
                label: catalogTech.label,
              }
            : null);
        if (tech) {
          scan[name] = {
            icon: tech.icon,
            color: tech.color,
            textBgColor: tech.textBgColor,
            label: name,
            kind: 'dep',
            scale: tech.scale,
            version: String(version),
          };
        } else {
          const harmonic = generateHarmonicChildColor('#10b981', i, depEntries.length, 2, name);
          scan[name] = {
            icon: null,
            color: harmonic.color,
            textBgColor: harmonic.textBgColor,
            label: name,
            kind: 'dep',
            scale: 1,
            version: String(version),
          };
        }
      }
    }
    if (pkg.devDependencies) {
      const devDepEntries = Object.entries(pkg.devDependencies);
      for (let i = 0; i < devDepEntries.length; i++) {
        const [name, version] = devDepEntries[i]!;
        const catalogTech = findTechForPackage(name);
        const tech =
          KNOWN_TECH[name] ??
          (catalogTech
            ? {
                icon: catalogTech.key,
                color: catalogTech.color,
                textBgColor: catalogTech.textBgColor,
                scale: catalogTech.scale,
                label: catalogTech.label,
              }
            : null);
        if (tech) {
          scan[name] = {
            icon: tech.icon,
            color: tech.color,
            textBgColor: tech.textBgColor,
            label: name,
            kind: 'devDep',
            scale: tech.scale,
            version: String(version),
          };
        } else {
          const harmonic = generateHarmonicChildColor('#8b5cf6', i, devDepEntries.length, 2, name);
          scan[name] = {
            icon: null,
            color: harmonic.color,
            textBgColor: harmonic.textBgColor,
            label: name,
            kind: 'devDep',
            scale: 1,
            version: String(version),
          };
        }
      }
    }

    // Add scripts
    for (const [scriptName, command] of Object.entries(pkg.scripts ?? {})) {
      scan[`script:${scriptName}`] = {
        icon: 'script',
        color: '#8b4513',
        textBgColor: '#a0522d',
        label: scriptName,
        kind: 'devDep',
        scale: 0.8,
        command: String(command),
      };
    }

    // Add root files, lockfiles, and config files
    try {
      const fileHashMap = new Map<string, string>();
      const fileSizeMap = new Map<string, number>();
      const fileMtimeMap = new Map<string, number>();
      let trackedFiles: string[] = [];

      if (effectiveRef === 'WORKTREE') {
        if (isRepo) {
          // 1. Files in working directory (tracked + untracked, excluding gitignored)
          const lsFilesResult = await runGit(projectPath, [
            'ls-files',
            '--cached',
            '--others',
            '--exclude-standard',
          ]).catch(() => '');
          trackedFiles = lsFilesResult.split('\n').filter((f) => f.trim());

          // 2. Blob hashes for clean tracked files
          const lsFilesSResult = await runGit(projectPath, ['ls-files', '-s']).catch(() => '');
          for (const line of lsFilesSResult.split('\n')) {
            if (!line.trim()) continue;
            const parts = line.split('\t');
            if (parts.length === 2 && parts[0] && parts[1]) {
              const meta = parts[0].split(' ');
              const sha = meta[1];
              if (sha) fileHashMap.set(parts[1], sha);
            }
          }

          // 3. Status of modified/untracked/deleted files
          const statusResult = await runGit(projectPath, ['status', '--porcelain=v1', '-uall']).catch(() => '');
          const deletedFiles = new Set<string>();
          for (const line of statusResult.split('\n')) {
            if (!line) continue;
            const indexStatus = line[0];
            const worktreeStatus = line[1];
            const filePath = line.slice(3).trim();
            if (indexStatus === 'D' || worktreeStatus === 'D') {
              deletedFiles.add(filePath);
            } else if (indexStatus === 'M' || worktreeStatus === 'M' || indexStatus === 'T' || worktreeStatus === 'T') {
              fileHashMap.set(filePath, 'worktree-dirty-' + filePath);
            } else if (indexStatus === '?' || worktreeStatus === '?') {
              fileHashMap.set(filePath, 'worktree-untracked-' + filePath);
            }
          }
          if (deletedFiles.size > 0) {
            trackedFiles = trackedFiles.filter((f) => !deletedFiles.has(f));
          }
        } else {
          trackedFiles = collectLocalFiles(projectPath);
        }

        for (const file of trackedFiles) {
          try {
            const st = statSync(join(projectPath, file));
            fileSizeMap.set(file, st.size);
            fileMtimeMap.set(file, st.mtimeMs);
          } catch {
            // Ignore inaccessible or deleted file
          }
        }
      } else {
        // Git commit ref: read files, blob hashes, and byte sizes from git ls-tree -l
        const lsTreeResult = await runGit(projectPath, ['ls-tree', '-r', '-l', effectiveRef, '--']).catch(() => '');
        for (const line of lsTreeResult.split('\n')) {
          if (!line.trim()) continue;
          const parts = line.split('\t');
          if (parts.length === 2 && parts[0] && parts[1]) {
            const meta = parts[0].trim().split(/\s+/);
            const sha = meta[2];
            const sizeStr = meta[3];
            const filePath = parts[1];
            trackedFiles.push(filePath);
            if (sha) fileHashMap.set(filePath, sha);
            if (sizeStr && sizeStr !== '-') {
              const bytes = parseInt(sizeStr, 10);
              if (Number.isFinite(bytes) && bytes > 0) fileSizeMap.set(filePath, bytes);
            }
          }
        }
      }

      const folderFilesMap = new Map<string, string[]>();
      const folderSizeMap = new Map<string, number>();

      const projectDeps = new Set<string>();
      if (pkg.dependencies) {
        for (const dep of Object.keys(pkg.dependencies)) projectDeps.add(dep.toLowerCase());
      }
      if (pkg.devDependencies) {
        for (const dep of Object.keys(pkg.devDependencies)) projectDeps.add(dep.toLowerCase());
      }

      for (const file of trackedFiles) {
        const segments = file.split('/');
        // Skip hidden files/directories starting with '.'
        if (segments.some((s) => s.startsWith('.'))) continue;
        const fileName = segments[segments.length - 1] ?? '';
        if (EXCLUDED_FILES.has(fileName)) continue;

        const fileHash = fileHashMap.get(file);
        const fileSize = fileSizeMap.get(file) ?? 1024;

        if (segments.length === 1) {
          // Feature 2.1: Process root-level files
          if (LOCKFILES.has(file)) {
            const [color, textBgColor] = CONFIG_FILE_COLORS[file] ?? ['#2C8EBB', '#1F6A8A'];
            scan[file] = {
              icon: null,
              color,
              textBgColor,
              label: file,
              kind: 'file',
              scale: 0.6,
              hash: fileHash,
              size: fileSize,
            };
          } else if (CONFIG_FILE_PATTERNS.has(file) || matchKnownTech(file) || file.includes('.config.')) {
            const catalogTech = findTechForFile(file);
            const tech = matchKnownTech(file);
            const techIcon = CONFIG_TECH_ICONS[file] ?? catalogTech?.key ?? tech?.icon ?? null;
            const [color, textBgColor] =
              CONFIG_FILE_COLORS[file] ??
              (catalogTech
                ? [catalogTech.color, catalogTech.textBgColor]
                : tech
                  ? tech.colors
                  : ['#9AA7B8', '#6E7A8A']);

            scan[file] = {
              icon: techIcon,
              color,
              textBgColor,
              label: file,
              kind: 'config',
              scale: 0.45,
              hash: fileHash,
              size: fileSize,
            };
            if (techIcon) {
              scan[file].badge = 'configs';
            }
          } else {
            // Loose root orphan file (e.g. README.md, LICENSE, AGENTS.md)
            const fileTech = findTechForFile(file, { dependencies: projectDeps, filePath: file });
            scan[file] = {
              icon: fileTech?.key ?? null,
              color: fileTech ? fileTech.color : '#9AA7B8',
              textBgColor: fileTech ? fileTech.textBgColor : '#6E7A8A',
              label: file,
              kind: 'file',
              scale: 0.5,
              hash: fileHash,
              size: fileSize,
            };
          }
        } else {
          // Feature 2.2: Nested file — record under all ancestor folder clusters
          for (let i = 1; i < segments.length; i++) {
            const folderPath = segments.slice(0, i).join('/');
            const existing = folderFilesMap.get(folderPath);
            if (existing) {
              existing.push(fileName);
            } else {
              folderFilesMap.set(folderPath, [fileName]);
            }
            folderSizeMap.set(folderPath, (folderSizeMap.get(folderPath) ?? 0) + fileSize);
          }

          const fileTech = findTechForFile(fileName, { dependencies: projectDeps, filePath: file });
          scan[file] = {
            icon: fileTech?.key ?? null,
            color: fileTech ? fileTech.color : '#9AA7B8',
            textBgColor: fileTech ? fileTech.textBgColor : '#6E7A8A',
            label: fileName,
            kind: 'file',
            scale: 0.45,
            hash: fileHash,
            size: fileSize,
          };
        }
      }

      // Feature 2.2: Create folder cluster nodes with context-aware tech detection
      folderFilesMap.forEach((files, folderPath) => {
        const slashCount = (folderPath.match(/\//g) || []).length;
        const scale = slashCount === 0 ? 0.8 : slashCount === 1 ? 0.6 : 0.5;
        const folderName = folderPath.split('/').pop() ?? folderPath;
        const catalogFolder = findTechForFolder(folderPath, files);
        const tech = detectFolderTech(folderPath, files);
        const folderIcon = catalogFolder?.key ?? tech.icon;
        const folderColors = catalogFolder ? [catalogFolder.color, catalogFolder.textBgColor] : tech.colors;

        scan[folderPath] = {
          icon: folderIcon,
          color: folderColors[0],
          textBgColor: folderColors[1],
          label: folderName,
          kind: 'folder',
          scale,
          size: folderSizeMap.get(folderPath) ?? 25000,
        };
      });

      // Feature FEAT-8: Architecture Mesh - scan static imports for code files
      try {
        const codeExtensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
        const knownNodes = new Set(Object.keys(scan));
        const codeFiles = trackedFiles.filter((f) => codeExtensions.some((ext) => f.endsWith(ext)));

        if (codeFiles.length > 0) {
          if (effectiveRef === 'WORKTREE') {
            for (const file of codeFiles) {
              try {
                const absPath = join(projectPath, file);
                const mtimeMs = fileMtimeMap.get(file);
                const size = fileSizeMap.get(file);
                const cached = mtimeMs !== undefined ? worktreeFileCache.get(absPath) : undefined;
                let specifiers: string[];
                if (cached && cached.mtimeMs === mtimeMs && cached.size === size) {
                  specifiers = cached.specifiers;
                } else {
                  const content = readFileSync(absPath, 'utf8');
                  specifiers = extractImportSpecifiers(content);
                  if (mtimeMs !== undefined && size !== undefined) {
                    worktreeFileCache.set(absPath, { mtimeMs, size, specifiers });
                  }
                }
                const resolved = resolveSpecifiersToKnownNodes(file, specifiers, knownNodes);
                if (resolved.length > 0 && scan[file]) {
                  scan[file].imports = resolved;
                }
              } catch {}
            }
          } else {
            const uncachedBlobs: { path: string; sha: string }[] = [];
            for (const file of codeFiles) {
              const sha = fileHashMap.get(file);
              if (!sha) continue;
              const cachedSpecs = blobSpecifiersCache.get(sha);
              if (cachedSpecs) {
                const resolved = resolveSpecifiersToKnownNodes(file, cachedSpecs, knownNodes);
                if (resolved.length > 0 && scan[file]) {
                  scan[file].imports = resolved;
                }
              } else {
                uncachedBlobs.push({ path: file, sha });
              }
            }

            if (uncachedBlobs.length > 0) {
              const blobMap = await readBlobsBatch(projectPath, uncachedBlobs);
              blobMap.forEach((content, file) => {
                try {
                  const sha = fileHashMap.get(file);
                  const specifiers = extractImportSpecifiers(content);
                  if (sha) {
                    blobSpecifiersCache.set(sha, specifiers);
                  }
                  const resolved = resolveSpecifiersToKnownNodes(file, specifiers, knownNodes);
                  if (resolved.length > 0 && scan[file]) {
                    scan[file].imports = resolved;
                  }
                } catch {}
              });
            }
          }
        }
      } catch {}
    } catch {}

    return res.status(200).json({ scan, ref: effectiveRef, projectPath });
  } catch (err) {
    const { status, body } = toApiError(err, 'scan failed');
    res.status(status).json(body);
  }
}
