// Shared .gitignore parsing helpers used by scanConfigFiles.mjs and scanRootTree.mjs.

export function parseGitignore(content) {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

export function toRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
}

// Pragmatic gitignore subset:
// - patterns with '/' are matched against the root-relative path
// - patterns without '/' match any basename (or any ancestor directory segment)
export function isIgnoredPath(relPath, patterns) {
  const segments = relPath.split('/');
  const base = segments[segments.length - 1];
  const ancestors = segments.slice(0, -1);

  for (const raw of patterns) {
    if (raw.startsWith('!')) continue;

    let pat = raw;
    if (pat.endsWith('/')) pat = pat.slice(0, -1);
    if (pat.startsWith('/')) pat = pat.slice(1);
    if (!pat) continue;

    const re = toRegex(pat);
    if (pat.includes('/')) {
      if (re.test(relPath)) return true;
    } else {
      if (re.test(base)) return true;
      if (ancestors.some((segment) => re.test(segment))) return true;
    }
  }
  return false;
}
