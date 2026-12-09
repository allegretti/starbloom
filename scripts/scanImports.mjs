// Utility to extract and resolve import specifiers from JavaScript/TypeScript files.
// Used by both scanProject.mjs (CLI) and scan.api.ts (Next.js API route).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBlobsBatch } from '../server/git.mjs';
import { noteUnreadFile } from './scanDiagnostics.mjs';

export const CODE_FILE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];

export function isCodeFile(file) {
  return CODE_FILE_EXTENSIONS.some((ext) => file.endsWith(ext));
}

export function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
}

const IMPORT_REGEX =
  /(?:import\s+(?:(?:[\w*\s{},]*)\s+from\s+)?['"]([^'"]+)['"]|export\s+(?:(?:[\w*\s{},]*)\s+from\s+)['"]([^'"]+)['"]|require\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g;

export function extractImportSpecifiers(sourceText) {
  const cleanCode = stripComments(sourceText);
  const specifiers = new Set();

  let match;
  while ((match = IMPORT_REGEX.exec(cleanCode)) !== null) {
    const spec = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (spec && spec.trim()) {
      specifiers.add(spec.trim());
    }
  }

  return Array.from(specifiers);
}

export function normalizePath(p) {
  const segments = p.replace(/\\/g, '/').split('/');
  const resolved = [];
  for (const seg of segments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      resolved.pop();
    } else {
      resolved.push(seg);
    }
  }
  return resolved.join('/');
}

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '/index.ts', '/index.tsx', '/index.js'];

export function resolveImportTarget(sourceFile, specifier, knownNodes) {
  // 1. Relative imports (e.g. './Tree', '../lib/gitDiff')
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    const lastSlash = sourceFile.lastIndexOf('/');
    const sourceDir = lastSlash >= 0 ? sourceFile.slice(0, lastSlash) : '';
    const basePath = sourceDir ? `${sourceDir}/${specifier}` : specifier;
    const normalized = normalizePath(basePath);

    for (const ext of EXTENSIONS) {
      const candidate = `${normalized}${ext}`;
      if (knownNodes.has(candidate)) {
        return { target: candidate, kind: 'internal' };
      }
    }
    return null;
  }

  // 2. TypeScript path alias '@/*' -> 'src/*'
  if (specifier.startsWith('@/')) {
    const rel = specifier.slice(2);
    const normalized = normalizePath(`src/${rel}`);

    for (const ext of EXTENSIONS) {
      const candidate = `${normalized}${ext}`;
      if (knownNodes.has(candidate)) {
        return { target: candidate, kind: 'internal' };
      }
    }
    return null;
  }

  // 3. Package dependencies (e.g. 'react', 'three', '@react-three/fiber')
  let pkgName = specifier;
  if (specifier.startsWith('@')) {
    pkgName = specifier.split('/').slice(0, 2).join('/');
  } else {
    pkgName = specifier.split('/')[0] ?? specifier;
  }

  if (knownNodes.has(pkgName)) {
    return { target: pkgName, kind: 'external' };
  }

  return null;
}

/** Resolves already-extracted specifiers against the current node set. */
export function resolveSpecifiersToNodes(filePath, specifiers, knownNodes) {
  const targets = new Set();
  for (const spec of specifiers) {
    const resolved = resolveImportTarget(filePath, spec, knownNodes);
    if (resolved && resolved.target !== filePath) targets.add(resolved.target);
  }
  return Array.from(targets).sort();
}

/**
 * Extracts and resolves all import dependencies for a single code file.
 * Returns an array of target node IDs.
 */
export function scanFileImports(filePath, fileContent, knownNodes) {
  return resolveSpecifiersToNodes(filePath, extractImportSpecifiers(fileContent), knownNodes);
}

// Import specifiers keyed by blob SHA so timeline replay skips unchanged files.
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

/** Drops the per-blob specifier cache (used by tests). */
export function clearImportCache() {
  specifiersByBlobSha.clear();
}

/** Attaches resolved import lists to scanned code file nodes via filesystem or `git show`. */
export async function attachImportsToData(data, rootDir, files, gitInstance, ref, diagnostics) {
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
 * Resolves imports for git-tracked files using the immutable blob-SHA cache
 * and batch cat-file reads, falling back to `git show` on batch read errors.
 */
export async function attachGitImportsWithCache(data, rootDir, trackedFiles, blobShas, git, ref, diagnostics) {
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
    await attachImportsToData(data, rootDir, trackedFiles, git, ref, diagnostics);
  }
}
