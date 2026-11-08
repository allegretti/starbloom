// Parser for pnpm-lock.yaml (v5, v6, v9) files using yaml

import yaml from 'yaml';

/**
 * Parses a pnpm-lock.yaml file content.
 * @param {string} content
 * @returns {{ directDeps: Set<string>, packages: Map<string, { name: string, version: string, dependencies: string[] }> }}
 */
export function parsePnpmLockfile(content) {
  const directDeps = new Set();
  const packages = new Map();

  let data;
  try {
    data = yaml.parse(content);
  } catch {
    return { directDeps, packages };
  }

  if (!data || typeof data !== 'object') {
    return { directDeps, packages };
  }

  // Extract direct dependencies from importers or root
  if (data.importers && typeof data.importers === 'object') {
    const rootImporter = data.importers['.'] || Object.values(data.importers)[0] || {};
    const rootDeps = {
      ...(rootImporter.dependencies || {}),
      ...(rootImporter.devDependencies || {}),
      ...(rootImporter.optionalDependencies || {}),
    };
    for (const dep of Object.keys(rootDeps)) {
      directDeps.add(dep);
    }
  } else {
    const rootDeps = {
      ...(data.dependencies || {}),
      ...(data.devDependencies || {}),
      ...(data.optionalDependencies || {}),
    };
    for (const dep of Object.keys(rootDeps)) {
      directDeps.add(dep);
    }
  }

  // Packages map / snapshots
  const pkgsSource = data.packages || data.snapshots || {};
  if (typeof pkgsSource === 'object') {
    for (const [rawKey, entry] of Object.entries(pkgsSource)) {
      if (!entry || typeof entry !== 'object') continue;

      // Extract package name and version from key
      // Formats:
      // - "/@scope/pkg@1.2.3"
      // - "/foo@1.2.3(react@18.2.0)"
      // - "foo@1.2.3"
      // - "/foo/1.2.3"
      let cleanKey = rawKey.startsWith('/') ? rawKey.slice(1) : rawKey;
      // Remove peer dependency parentheses suffix: foo@1.2.3(react@18.2.0) -> foo@1.2.3
      const parenIndex = cleanKey.indexOf('(');
      if (parenIndex > 0) {
        cleanKey = cleanKey.slice(0, parenIndex);
      }

      let name = '';
      let version = entry.version || '';

      if (cleanKey.includes('@')) {
        const atIndex = cleanKey.lastIndexOf('@');
        name = cleanKey.slice(0, atIndex);
        if (!version) version = cleanKey.slice(atIndex + 1);
      } else if (cleanKey.includes('/')) {
        // Old v5 format: /name/version or /@scope/name/version
        const parts = cleanKey.split('/');
        version = parts.pop() || '';
        name = parts.join('/');
      } else {
        name = cleanKey;
      }

      if (!name || !version) continue;

      const deps = Object.keys({
        ...(entry.dependencies || {}),
        ...(entry.optionalDependencies || {}),
      });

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
