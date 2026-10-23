// Utility to extract and resolve import specifiers from JavaScript/TypeScript files.
// Used by both scanProject.mjs (CLI) and scan.api.ts (Next.js API route).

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

/**
 * Extracts and resolves all import dependencies for a single code file.
 * Returns an array of target node IDs.
 */
export function scanFileImports(filePath, fileContent, knownNodes) {
  const specifiers = extractImportSpecifiers(fileContent);
  const resolvedTargets = new Set();

  for (const spec of specifiers) {
    const resolved = resolveImportTarget(filePath, spec, knownNodes);
    if (resolved && resolved.target !== filePath) {
      resolvedTargets.add(resolved.target);
    }
  }

  return Array.from(resolvedTargets).sort();
}
