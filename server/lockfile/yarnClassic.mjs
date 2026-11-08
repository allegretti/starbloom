// Parser for Yarn Classic (v1) yarn.lock files

/**
 * Parses a yarn.lock v1 file content.
 * @param {string} content
 * @returns {{ directDeps: Set<string>, packages: Map<string, { name: string, version: string, dependencies: string[] }> }}
 */
export function parseYarnClassicLockfile(content) {
  const directDeps = new Set();
  const packages = new Map();

  const lines = content.split('\n');
  let currentKeys = [];
  let currentVersion = '';
  let inDependencies = false;
  let currentDeps = [];

  function commitEntry() {
    if (currentKeys.length > 0 && currentVersion) {
      for (const rawKey of currentKeys) {
        // e.g. "chalk@^4.0.0" or "@scope/pkg@^1.2.3"
        const clean = rawKey.replace(/^"|"$/g, '').trim();
        const lastAt = clean.lastIndexOf('@');
        const name = lastAt > 0 ? clean.slice(0, lastAt) : clean;
        const key = `${name}@${currentVersion}`;
        if (!packages.has(key)) {
          packages.set(key, {
            name,
            version: currentVersion,
            dependencies: [...currentDeps],
          });
        }
      }
    }
    currentKeys = [];
    currentVersion = '';
    inDependencies = false;
    currentDeps = [];
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';

    // Comment or blank line
    if (!line.trim() || line.startsWith('#')) {
      continue;
    }

    // Top-level entry line (no leading spaces, ends with colon)
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      if (currentKeys.length > 0) {
        commitEntry();
      }
      const header = line.endsWith(':') ? line.slice(0, -1) : line;
      currentKeys = header.split(',').map((k) => k.trim());
      continue;
    }

    const trimmed = line.trim();

    if (trimmed.startsWith('version ')) {
      const match = trimmed.match(/^version\s+"?([^"]+)"?/);
      if (match) currentVersion = match[1] || '';
      continue;
    }

    if (trimmed === 'dependencies:' || trimmed === 'optionalDependencies:') {
      inDependencies = true;
      continue;
    }

    if (inDependencies) {
      // If indent decreased or new key
      if (line.startsWith('    ') || line.startsWith('\t\t')) {
        const depMatch = trimmed.match(/^"?([^"\s:]+)"?\s+"?[^"]+"?/);
        if (depMatch) {
          const depName = depMatch[1];
          if (depName && !currentDeps.includes(depName)) {
            currentDeps.push(depName);
          }
        }
      } else {
        inDependencies = false;
      }
    }
  }

  if (currentKeys.length > 0) {
    commitEntry();
  }

  return { directDeps, packages };
}
