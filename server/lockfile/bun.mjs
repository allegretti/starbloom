// Parser for Bun text lockfile (bun.lock)

/**
 * Strips comments and trailing commas from JSONC string for clean parsing.
 * @param {string} text
 * @returns {string}
 */
function cleanJsonc(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm, '$1')
    .replace(/,\s*([}\]])/g, '$1');
}

/**
 * Parses a bun.lock file content.
 * @param {string} content
 * @returns {{ directDeps: Set<string>, packages: Map<string, { name: string, version: string, dependencies: string[] }> }}
 */
export function parseBunLockfile(content) {
  const directDeps = new Set();
  const packages = new Map();

  let data;
  try {
    data = JSON.parse(content);
  } catch {
    try {
      data = JSON.parse(cleanJsonc(content));
    } catch {
      return { directDeps, packages };
    }
  }

  if (!data || typeof data !== 'object') {
    return { directDeps, packages };
  }

  // Root packages in packages[""]
  const root = data.packages?.[''] || {};
  const rootDeps = {
    ...(root.dependencies || {}),
    ...(root.devDependencies || {}),
    ...(root.optionalDependencies || {}),
  };
  for (const dep of Object.keys(rootDeps)) {
    directDeps.add(dep);
  }

  if (data.packages && typeof data.packages === 'object') {
    for (const [key, entry] of Object.entries(data.packages)) {
      if (!key || !entry) continue;

      let name = '';
      let version = '';
      let deps = [];

      // If array format: [version, { deps }, ...]
      if (Array.isArray(entry)) {
        version = String(entry[0] || '');
        const depObj = entry[1];
        if (depObj && typeof depObj === 'object') {
          deps = Object.keys(depObj);
        }
        name = key.replace(/^.*node_modules\//, '');
        if (name.includes('@') && name.indexOf('@') > 0) {
          name = name.slice(0, name.lastIndexOf('@'));
        }
      } else if (typeof entry === 'object') {
        let rawName = entry.name || key.replace(/^.*node_modules\//, '');
        version = entry.version || '';
        const lastAt = rawName.lastIndexOf('@');
        if (lastAt > 0 && !rawName.startsWith('@/')) {
          if (!version) version = rawName.slice(lastAt + 1);
          rawName = rawName.slice(0, lastAt);
        }
        name = rawName;
        deps = Object.keys({
          ...(entry.dependencies || {}),
          ...(entry.optionalDependencies || {}),
        });
      }

      if (!name || !version) continue;

      const pkgKey = `${name}@${version}`;
      if (!packages.has(pkgKey)) {
        packages.set(pkgKey, {
          name,
          version,
          dependencies: deps,
        });
      }
    }
  }

  return { directDeps, packages };
}
