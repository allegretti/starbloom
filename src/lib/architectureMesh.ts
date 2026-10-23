import type { TechConfig } from '@/config/techIcons';

export interface ArchitectureLink {
  source: string;
  target: string;
  kind: 'internal' | 'external';
}

export interface NodeDependencies {
  imports: string[];
  dependents: string[];
}

/**
 * Strips comments from source code before scanning for imports to avoid false positives.
 */
export function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
}

/**
 * Extracts import/export/require specifiers from JavaScript/TypeScript code.
 */
export function extractImportSpecifiers(sourceText: string): string[] {
  const cleanCode = stripComments(sourceText);
  const specifiers = new Set<string>();

  // Matches:
  // 1. import ... from '...'
  // 2. import '...'
  // 3. export ... from '...'
  // 4. require('...')
  // 5. import('...')
  const importRegex =
    /(?:import\s+(?:(?:[\w*\s{},]*)\s+from\s+)?['"]([^'"]+)['"]|export\s+(?:(?:[\w*\s{},]*)\s+from\s+)['"]([^'"]+)['"]|require\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g;

  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(cleanCode)) !== null) {
    const spec = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (spec && spec.trim()) {
      specifiers.add(spec.trim());
    }
  }

  return Array.from(specifiers);
}

/**
 * Normalizes relative path segments (e.g. 'src/components/../lib' -> 'src/lib').
 */
export function normalizePath(path: string): string {
  const segments = path.replace(/\\/g, '/').split('/');
  const resolved: string[] = [];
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

/**
 * Resolves an import specifier to a known node in the project scan.
 */
export function resolveImportTarget(
  sourceFile: string,
  specifier: string,
  knownNodes: Set<string>,
): { target: string; kind: 'internal' | 'external' } | null {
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
    // Scoped package: '@scope/pkg/sub' -> '@scope/pkg'
    pkgName = specifier.split('/').slice(0, 2).join('/');
  } else {
    // Non-scoped package: 'lodash/get' -> 'lodash'
    pkgName = specifier.split('/')[0] ?? specifier;
  }

  if (knownNodes.has(pkgName)) {
    return { target: pkgName, kind: 'external' };
  }

  return null;
}

/**
 * Builds the list of architecture links from a project scan dictionary.
 */
export function buildArchitectureLinks(scan: Record<string, TechConfig>): ArchitectureLink[] {
  const links: ArchitectureLink[] = [];
  const linkKeySet = new Set<string>();

  for (const [sourceId, config] of Object.entries(scan)) {
    if (!config.imports || !Array.isArray(config.imports)) continue;

    for (const targetId of config.imports) {
      if (!scan[targetId]) continue;
      const key = `${sourceId}->${targetId}`;
      if (linkKeySet.has(key)) continue;
      linkKeySet.add(key);

      const targetConfig = scan[targetId];
      const isExternal = targetConfig?.kind === 'dep' || targetConfig?.kind === 'devDep';

      links.push({
        source: sourceId,
        target: targetId,
        kind: isExternal ? 'external' : 'internal',
      });
    }
  }

  return links;
}

/**
 * Returns inbound and outbound dependencies for a specific node.
 */
export function getNodeArchitectureLinks(nodeId: string, scan: Record<string, TechConfig>): NodeDependencies {
  const config = scan[nodeId];
  const imports: string[] = [];
  const dependents: string[] = [];

  // Outbound imports
  if (config?.imports && Array.isArray(config.imports)) {
    for (const imp of config.imports) {
      if (scan[imp]) {
        imports.push(imp);
      }
    }
  }

  // Inbound dependents (other nodes that import this node)
  for (const [id, nodeConfig] of Object.entries(scan)) {
    if (id === nodeId) continue;
    if (nodeConfig.imports && Array.isArray(nodeConfig.imports) && nodeConfig.imports.includes(nodeId)) {
      dependents.push(id);
    }
  }

  return {
    imports: Array.from(new Set(imports)).sort(),
    dependents: Array.from(new Set(dependents)).sort(),
  };
}

/**
 * Extracts and resolves all import dependencies for a single code file.
 * Returns an array of target node IDs.
 */
export function scanFileImports(filePath: string, fileContent: string, knownNodes: Set<string>): string[] {
  const specifiers = extractImportSpecifiers(fileContent);
  const resolvedTargets = new Set<string>();

  for (const spec of specifiers) {
    const resolved = resolveImportTarget(filePath, spec, knownNodes);
    if (resolved && resolved.target !== filePath) {
      resolvedTargets.add(resolved.target);
    }
  }

  return Array.from(resolvedTargets).sort();
}
