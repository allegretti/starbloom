// npm Registry Client for StarBloom.
// Reads registry configuration from environment and .npmrc, querying package
// metadata (abbreviated packument) with caching, rate limiting, and private scope protection.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DEFAULT_REGISTRY = 'https://registry.npmjs.org/';
const PACKUMENT_CACHE_TTL_MS = 10 * 60 * 1000;

/** @type {Map<string, { data: any, timestamp: number }>} */
const packumentCache = new Map();

/**
 * Parses .npmrc lines into a key-value map.
 * @param {string} content
 * @returns {Record<string, string>}
 */
function parseNpmrc(content) {
  const result = {};
  const lines = content.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex > 0) {
      const key = trimmed.slice(0, eqIndex).trim();
      const val = trimmed.slice(eqIndex + 1).trim();
      result[key] = val;
    }
  }
  return result;
}

/**
 * Resolves the registry URL and authentication token for a given package name.
 * @param {string} packageName
 * @param {string} [projectPath]
 * @returns {{ registryUrl: string, authToken?: string, isPrivate: boolean }}
 */
export function resolveRegistryForPackage(packageName, projectPath = process.cwd()) {
  const configs = {};

  // 1. User ~/.npmrc
  const homeNpmrc = path.join(os.homedir(), '.npmrc');
  if (fs.existsSync(homeNpmrc)) {
    try {
      Object.assign(configs, parseNpmrc(fs.readFileSync(homeNpmrc, 'utf8')));
    } catch {
      // Ignore read errors
    }
  }

  // 2. Project .npmrc
  const projNpmrc = path.join(projectPath, '.npmrc');
  if (fs.existsSync(projNpmrc)) {
    try {
      Object.assign(configs, parseNpmrc(fs.readFileSync(projNpmrc, 'utf8')));
    } catch {
      // Ignore read errors
    }
  }

  // Check for scoped registry e.g. @myorg:registry=https://npm.pkg.github.com/
  let registryUrl = configs.registry || process.env.npm_config_registry || DEFAULT_REGISTRY;
  let isPrivate = false;

  if (packageName.startsWith('@')) {
    const scope = packageName.slice(0, packageName.indexOf('/'));
    const scopedKey = `${scope}:registry`;
    if (configs[scopedKey]) {
      registryUrl = configs[scopedKey];
      isPrivate = true;
    }
  }

  if (!registryUrl.endsWith('/')) {
    registryUrl += '/';
  }

  if (registryUrl !== DEFAULT_REGISTRY && !registryUrl.includes('registry.yarnpkg.com')) {
    isPrivate = true;
  }

  // Resolve auth token if present
  let authToken;
  try {
    const urlObj = new URL(registryUrl);
    const hostKey = `//${urlObj.host}/:_authToken`;
    if (configs[hostKey]) {
      authToken = configs[hostKey];
    }
  } catch {
    // Ignore URL parse error
  }

  return { registryUrl, authToken, isPrivate };
}

/**
 * Fetches abbreviated packument metadata for a package from registry.
 * @param {string} packageName
 * @param {object} [options]
 * @param {string} [options.projectPath]
 * @param {boolean} [options.fresh=false]
 * @param {number} [options.timeoutMs=10000]
 * @returns {Promise<{ ok: boolean, data?: object, error?: string }>}
 */
export async function fetchPackageMetadata(packageName, { projectPath = process.cwd(), fresh = false, timeoutMs = 10000 } = {}) {
  const now = Date.now();
  const { registryUrl, authToken } = resolveRegistryForPackage(packageName, projectPath);
  const cacheKey = `${registryUrl}:${packageName}`;
  const cached = packumentCache.get(cacheKey);
  if (!fresh && cached && now - cached.timestamp < PACKUMENT_CACHE_TTL_MS) {
    return { ok: true, data: cached.data };
  }

  // Escaping package name for registry (scoped packages @foo/bar -> @foo%2Fbar)
  const encodedName = packageName.startsWith('@')
    ? `@${encodeURIComponent(packageName.slice(1))}`
    : encodeURIComponent(packageName);

  const url = `${registryUrl}${encodedName}`;

  let timer;
  try {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers = {
      // Abbreviated packument header: lightweight and fast
      accept: 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*',
    };

    if (authToken) {
      headers.authorization = `Bearer ${authToken}`;
    }

    const res = await fetch(url, { headers, signal: controller.signal });

    if (res.status === 404) {
      return { ok: false, error: 'Package not found in registry' };
    }

    if (!res.ok) {
      return { ok: false, error: `Registry responded with HTTP ${res.status}` };
    }

    const data = await res.json();
    packumentCache.set(cacheKey, { data, timestamp: now });
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Clears the packument memory cache.
 */
export function clearPackumentCache() {
  packumentCache.clear();
}
