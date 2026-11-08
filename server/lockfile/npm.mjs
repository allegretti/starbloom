// Parser for npm package-lock.json (v1, v2, v3)

/**
 * Parses a package-lock.json content into normalized packages.
 * @param {string} content
 * @returns {{ directDeps: Set<string>, packages: Map<string, { name: string, version: string, dependencies: string[] }> }}
 */
export function parseNpmLockfile(content) {
  const directDeps = new Set();
  const packages = new Map();

  let data;
  try {
    data = JSON.parse(content);
  } catch {
    return { directDeps, packages };
  }

  // package-lock v2 & v3 have a top-level "packages" object
  if (data.packages && typeof data.packages === 'object') {
    const root = data.packages[''] || {};
    const rootDeps = {
      ...(root.dependencies || {}),
      ...(root.devDependencies || {}),
      ...(root.optionalDependencies || {}),
    };

    for (const dep of Object.keys(rootDeps)) {
      directDeps.add(dep);
    }

    for (const [pkgPath, pkgInfo] of Object.entries(data.packages)) {
      if (!pkgPath || !pkgInfo || typeof pkgInfo !== 'object') continue;
      // Extract package name from node_modules/...
      const name = pkgInfo.name || pkgPath.replace(/^.*node_modules\//, '');
      const version = pkgInfo.version || '';
      if (!name || !version) continue;

      const deps = Object.keys({
        ...(pkgInfo.dependencies || {}),
        ...(pkgInfo.optionalDependencies || {}),
      });

      const key = `${name}@${version}`;
      packages.set(key, {
        name,
        version,
        dependencies: deps,
      });
    }

    return { directDeps, packages };
  }

  // package-lock v1 fallback (nested dependencies tree)
  if (data.dependencies && typeof data.dependencies === 'object') {
    function walkV1(depsObj) {
      for (const [name, info] of Object.entries(depsObj)) {
        if (!info || typeof info !== 'object') continue;
        const version = info.version || '';
        const key = `${name}@${version}`;
        const subDeps = info.dependencies ? Object.keys(info.dependencies) : [];

        if (!packages.has(key)) {
          packages.set(key, {
            name,
            version,
            dependencies: subDeps,
          });
        }

        if (info.dependencies && typeof info.dependencies === 'object') {
          walkV1(info.dependencies);
        }
      }
    }

    for (const name of Object.keys(data.dependencies)) {
      directDeps.add(name);
    }
    walkV1(data.dependencies);
  }

  return { directDeps, packages };
}
