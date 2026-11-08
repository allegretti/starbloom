// Parser for Yarn Berry (v2+) yarn.lock files using yaml

import yaml from 'yaml';

/**
 * Parses a Yarn Berry (v2+) yarn.lock content.
 * @param {string} content
 * @returns {{ directDeps: Set<string>, packages: Map<string, { name: string, version: string, dependencies: string[] }> }}
 */
export function parseYarnBerryLockfile(content) {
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

  for (const [key, entry] of Object.entries(data)) {
    if (key === '__metadata' || !entry || typeof entry !== 'object') continue;
    const version = entry.version || '';
    if (!version) continue;

    // Keys may be comma-separated descriptors: "foo@npm:^1.0.0, foo@npm:^1.2.0"
    const descriptors = key.split(',').map((s) => s.trim());
    for (const desc of descriptors) {
      // Extract package name: e.g. "@scope/pkg@npm:^1.0.0" -> "@scope/pkg"
      let name = desc;
      const atIndex = desc.indexOf('@', 1);
      if (atIndex > 0) {
        name = desc.slice(0, atIndex);
      }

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
