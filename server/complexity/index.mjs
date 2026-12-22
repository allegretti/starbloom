// Project-wide code complexity analyzer with blob-SHA caching and git-churn hotspots.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { runGit } from '../git.mjs';
import { analyzeSourceComplexity } from './cognitive.mjs';

const VALID_EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.mts',
  '.cts',
  '.tsx',
]);

const MAX_FILE_SIZE_BYTES = 1024 * 1024; // 1MB
const DEFAULT_THRESHOLD = 15;
const TEST_FILE_PATTERN = /\.(test|spec)\.[^./]+$/i;
const TEST_DIR_PATTERN = /(^|\/)(__tests__|__mocks__|test|tests)\//;

/**
 * Determines whether a relative path is an analyzable source file.
 * Excludes declaration files, minified bundles, and (by default) tests.
 * @param {string} relPath
 * @param {boolean} [includeTests=false]
 * @returns {boolean}
 */
export function isAnalyzableSourceFile(relPath, includeTests = false) {
  const normalized = relPath.replace(/\\/g, '/');
  const ext = path.extname(normalized).toLowerCase();
  if (!VALID_EXTENSIONS.has(ext)) return false;
  if (
    normalized.endsWith('.d.ts') ||
    normalized.endsWith('.d.mts') ||
    normalized.endsWith('.d.cts') ||
    normalized.endsWith('.min.js')
  ) {
    return false;
  }
  if (!includeTests && (TEST_FILE_PATTERN.test(normalized) || TEST_DIR_PATTERN.test(normalized))) {
    return false;
  }
  return true;
}

/** @type {Map<string, { analysis: any, timestamp: number }>} */
const shaCache = new Map();

/**
 * Calculates SHA-1 hash of string content.
 * @param {string} content
 * @returns {string}
 */
function hashContent(content) {
  return crypto.createHash('sha1').update(content).digest('hex');
}

/**
 * Scans project for eligible JS/TS source files using git or filesystem fallback.
 * @param {string} projectPath
 * @param {boolean} [includeTests=false]
 * @returns {Promise<Map<string, string>>} map of relativePath -> blobSha (or contentSha)
 */
async function listSourceFiles(projectPath, includeTests = false) {
  /** @type {Map<string, string>} */
  const files = new Map();

  // Try git ls-files with stage/hash first: output is "<mode> <sha> <stage>\t<path>"
  try {
    const stdout = await runGit(projectPath, ['-c', 'core.quotepath=false', 'ls-files', '-s']);
    if (stdout) {
      const lines = stdout.split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        const tabIndex = line.indexOf('\t');
        if (tabIndex > 0) {
          const meta = line.slice(0, tabIndex).trim();
          const relPath = line.slice(tabIndex + 1).trim();

          if (isAnalyzableSourceFile(relPath, includeTests)) {
            const sha = meta.split(/\s+/)[1] || '';
            files.set(relPath, sha);
          }
        }
      }
      return files;
    }
  } catch {
    // Non-git fallback below
  }

  // Filesystem traversal fallback
  function walkDir(currentDir, relativePrefix = '') {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const name = entry.name;
      if (
        name.startsWith('.') ||
        name === 'node_modules' ||
        name === 'dist' ||
        name === 'out' ||
        name === 'build'
      ) {
        continue;
      }

      const fullPath = path.join(currentDir, name);
      const relPath = relativePrefix ? `${relativePrefix}/${name}` : name;

      if (entry.isDirectory()) {
        walkDir(fullPath, relPath);
      } else if (entry.isFile()) {
        if (isAnalyzableSourceFile(relPath, includeTests)) {
          try {
            const stat = fs.statSync(fullPath);
            if (stat.size <= MAX_FILE_SIZE_BYTES) {
              const content = fs.readFileSync(fullPath, 'utf8');
              files.set(relPath, hashContent(content));
            }
          } catch {
            // Ignore unreadable files
          }
        }
      }
    }
  }

  walkDir(projectPath);
  return files;
}

/**
 * Computes commit change count (churn) per file over the last 6 months.
 * @param {string} projectPath
 * @returns {Promise<Map<string, number>>} map of relativePath -> commit count
 */
async function computeGitChurn(projectPath) {
  const churnMap = new Map();
  try {
    const stdout = await runGit(projectPath, [
      '-c',
      'core.quotepath=false',
      'log',
      '--name-only',
      '--format=',
      '--since=6.months',
    ]);
    if (stdout) {
      const lines = stdout.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          churnMap.set(trimmed, (churnMap.get(trimmed) || 0) + 1);
        }
      }
    }
  } catch {
    // Non-git environment or git error
  }
  return churnMap;
}

/**
 * Runs cognitive and cyclomatic complexity analysis on project files.
 * @param {object} [options]
 * @param {string} [options.projectPath]
 * @param {number} [options.threshold=15]
 * @param {boolean} [options.fresh=false]
 * @param {boolean} [options.includeTests=false]
 * @returns {Promise<object>}
 */
export async function runComplexityAnalysis({
  projectPath = process.cwd(),
  threshold = DEFAULT_THRESHOLD,
  fresh = false,
  includeTests = false,
} = {}) {
  const startTime = Date.now();
  const fileEntries = await listSourceFiles(projectPath, includeTests);
  const churnMap = await computeGitChurn(projectPath);

  /** @type {Record<string, any>} */
  const files = {};
  let totalFunctions = 0;
  let overThresholdCount = 0;
  const allCognitiveScores = [];

  const absProjectPath = path.resolve(projectPath);

  for (const [relPath, sha] of fileEntries.entries()) {
    const fullPath = path.join(projectPath, relPath);
    let stat;
    try {
      stat = fs.statSync(fullPath);
      if (stat.size > MAX_FILE_SIZE_BYTES) continue;
    } catch {
      continue;
    }

    const cacheKey = `${absProjectPath}:${relPath}:${sha}:${Math.trunc(stat.mtimeMs)}:${stat.size}`;
    let analysis;

    if (!fresh && shaCache.has(cacheKey)) {
      analysis = shaCache.get(cacheKey).analysis;
    } else {
      let sourceText;
      try {
        sourceText = fs.readFileSync(fullPath, 'utf8');
      } catch {
        continue;
      }

      analysis = analyzeSourceComplexity(relPath, sourceText);
      shaCache.set(cacheKey, { analysis, timestamp: startTime });
    }

    if (!analysis.ok) continue;

    const churn = churnMap.get(relPath) || 0;
    // Hotspot is composite of cognitive complexity and git churn
    const hotspot = Math.round(analysis.cognitiveSum * Math.log2(churn + 2));

    for (const fn of analysis.functions) {
      totalFunctions++;
      allCognitiveScores.push(fn.cognitive);
      if (fn.cognitive >= threshold) {
        overThresholdCount++;
      }
    }

    files[relPath] = {
      ...analysis,
      churn,
      hotspot,
    };
  }

  allCognitiveScores.sort((a, b) => a - b);
  const avgCognitive = allCognitiveScores.length > 0
    ? Math.round((allCognitiveScores.reduce((a, b) => a + b, 0) / allCognitiveScores.length) * 10) / 10
    : 0;
  const p90Index = Math.floor(allCognitiveScores.length * 0.9);
  const p90Cognitive = allCognitiveScores[p90Index] || 0;

  return {
    ok: true,
    threshold,
    summary: {
      filesCount: Object.keys(files).length,
      functionsCount: totalFunctions,
      overThresholdCount,
      avgCognitive,
      p90Cognitive,
    },
    files,
    durationMs: Date.now() - startTime,
    timestamp: startTime,
  };
}

/**
 * Clears the SHA-keyed analysis cache. Useful for tests.
 */
export function clearComplexityCache() {
  shaCache.clear();
}
