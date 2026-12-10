import type { ForceLink } from '@/components/canvas/NodeAtom/useForceLayout';
import type { TechConfig } from '@/config/techIcons';

const GROUPS = new Set(['root', 'package.json', 'devDeps', 'deps', 'npm-scripts', 'configs']);
/** Characters that end a parent's id inside a longer child id. */
const ID_BOUNDARIES = new Set(['-', '/', '.', '_']);
const SCRIPT_NAMES = new Set(['lint', 'build', 'export', 'analyze', 'start']);

/** Groups whose children never inherit an icon from them. */
export const INHERITANCE_BREAKERS = new Set(['deps', 'devDeps']);

/** Known package lockfiles that belong directly under package.json. */
export const LOCKFILES = new Set([
  'yarn.lock',
  'package-lock.json',
  'pnpm-lock.yaml',
  'bun.lockb',
  'npm-shrinkwrap.json',
]);

/** Max generations below the icon owner that still inherit (owner + 1 child). */
export const MAX_INHERIT_DEPTH = 1;

/** Build the parent→child links of the starbloom from the project's node map. */
export function buildLinks(techMap: Record<string, TechConfig>): ForceLink[] {
  const links: ForceLink[] = [];
  const children = new Set<string>();
  const names = Object.keys(techMap);

  const isGroup = (n: string) => GROUPS.has(n);

  const totalNodes = names.length;
  const graphScale = Math.max(1, Math.sqrt(totalNodes / 22));

  // Count children for major cluster hubs to expand cluster boundaries
  let devDepsCount = 0;
  let depsCount = 0;
  let scriptsCount = 0;
  let configsCount = 0;

  for (const name of names) {
    const config = techMap[name];
    if (!config || isGroup(name)) continue;
    if (config.kind === 'devDep') devDepsCount++;
    else if (config.kind === 'dep') depsCount++;
    else if (name.startsWith('script:') || SCRIPT_NAMES.has(name)) scriptsCount++;
    else if (config.kind === 'config') configsCount++;
  }

  const pkgToRootLen = Math.max(8, 8 * Math.pow(graphScale, 0.7));
  const configsToRootLen = Math.max(8, (8 + Math.sqrt(configsCount) * 1.5) * Math.pow(graphScale, 0.4));
  const devDepsLen = Math.max(8, (8 + Math.sqrt(devDepsCount) * 1.8) * Math.pow(graphScale, 0.4));
  const depsLen = Math.max(8, (8 + Math.sqrt(depsCount) * 1.8) * Math.pow(graphScale, 0.4));
  const scriptsLen = Math.max(8, (7 + Math.sqrt(scriptsCount) * 1.5) * Math.pow(graphScale, 0.4));

  // Root → package.json and Root → Configs (package.json and Configs are siblings)
  links.push({ source: 'root', target: 'package.json', stiffness: 0.3, restLength: pkgToRootLen });
  links.push({ source: 'root', target: 'configs', stiffness: 0.3, restLength: configsToRootLen });

  // Radial from package.json: → Dev Deps, Deps, Scripts
  links.push({ source: 'package.json', target: 'devDeps', stiffness: 0.3, restLength: devDepsLen });
  links.push({ source: 'package.json', target: 'deps', stiffness: 0.3, restLength: depsLen });
  links.push({ source: 'package.json', target: 'npm-scripts', stiffness: 0.3, restLength: scriptsLen });

  // Group @types/* under typescript
  for (const name of names) {
    if (name.startsWith('@types/') && techMap['typescript'] && techMap[name]) {
      children.add(name);
      const restLen = Math.max(0.8, techMap[name]?.scale ?? 0.5) * 4 + 2;
      links.push({ source: 'typescript', target: name, stiffness: 0.3, restLength: restLen });
    }
  }

  // Group children: link child → best parent (longest prefix matching with boundary delimiter, same kind only, skip groups)
  for (const b of names) {
    if (isGroup(b) || b.startsWith('@types/') || LOCKFILES.has(b)) continue;
    const configB = techMap[b];
    if (!configB || configB.kind === 'config') continue;

    let bestParent: string | null = null;
    let maxLen = 0;

    // Every valid parent is a prefix of `b` followed by a boundary character, so
    // walking `b`'s own boundaries is O(len(b)). Scanning all nodes made this
    // O(N²) — ~1.8 s per commit on a 10k-node starbloom.
    for (let i = 3; i < b.length; i++) {
      if (!ID_BOUNDARIES.has(b.charAt(i))) continue;
      if (i <= maxLen) continue;
      const candidate = b.slice(0, i);
      if (isGroup(candidate) || LOCKFILES.has(candidate)) continue;
      const configA = techMap[candidate];
      if (!configA || configA.kind !== configB.kind) continue;
      maxLen = i;
      bestParent = candidate;
    }

    if (bestParent) {
      const configA = techMap[bestParent];
      children.add(b);
      const restLen = Math.max(configA?.scale ?? 1, configB.scale ?? 1) * 4 + 2;
      links.push({ source: bestParent, target: b, stiffness: 0.3, restLength: restLen });
    }
  }

  // Link non-group, non-child nodes to their group parent
  for (const name of names) {
    if (isGroup(name) || children.has(name)) continue;
    const config = techMap[name];
    if (!config) continue;

    let parent: string;
    if (LOCKFILES.has(name)) {
      parent = 'package.json';
    } else if (name.startsWith('script:') || SCRIPT_NAMES.has(name)) {
      parent = 'npm-scripts';
    } else if (config.kind === 'config') {
      parent = 'configs';
    } else if (config.kind === 'folder' || config.kind === 'file') {
      // Explicit hierarchy: 'src/components/canvas' → 'src/components' → 'src' → 'root'
      let cur = name;
      let p = 'root';
      while (true) {
        const slash = cur.lastIndexOf('/');
        if (slash <= 0) {
          p = 'root';
          break;
        }
        cur = cur.slice(0, slash);
        if (techMap[cur]) {
          p = cur;
          break;
        }
      }
      parent = p;
    } else if (config.kind === 'devDep') {
      parent = 'devDeps';
    } else {
      parent = 'deps';
    }

    const parentConfig = techMap[parent];
    let restLen = ((config.scale ?? 1) + (parentConfig?.scale ?? 1)) * 2 + 2;
    if (parent === 'root' && config.kind === 'folder') {
      // Top-level folders pushed outward so their subtrees don't collide with root & package.json
      restLen = Math.max(restLen, (restLen + 4) * Math.pow(graphScale, 0.5));
    } else if (config.kind === 'folder') {
      restLen = Math.max(restLen, restLen * 1.25);
    }
    links.push({ source: parent, target: name, stiffness: 0.2, restLength: restLen });
  }

  return links;
}

/** First link wins: node id → parent id. */
export function buildParentMap(links: ForceLink[]): Map<string, string> {
  const parentOf = new Map<string, string>();
  for (const link of links) {
    if (!parentOf.has(link.target)) {
      parentOf.set(link.target, link.source);
    }
  }
  return parentOf;
}

/**
 * Icon each node renders. A node with its own icon keeps it; a node without
 * one inherits from its parent for at most MAX_INHERIT_DEPTH generations.
 * `file` nodes never inherit and children of INHERITANCE_BREAKERS don't either.
 */
export function resolveEffectiveIcons(
  parentOf: Map<string, string>,
  techMap: Record<string, TechConfig>,
): Map<string, string | null> {
  const effective = new Map<string, { icon: string | null; depth: number }>();

  const resolve = (nodeId: string): { icon: string | null; depth: number } => {
    const cached = effective.get(nodeId);
    if (cached) return cached;

    let result: { icon: string | null; depth: number };
    const own = techMap[nodeId]?.icon ?? null;

    if (own) {
      result = { icon: own, depth: 0 };
    } else if (techMap[nodeId]?.kind === 'file') {
      result = { icon: null, depth: 0 };
    } else {
      const parentId = parentOf.get(nodeId);
      if (!parentId || INHERITANCE_BREAKERS.has(parentId)) {
        result = { icon: null, depth: 0 };
      } else {
        const parent = resolve(parentId);
        result =
          parent.icon && parent.depth < MAX_INHERIT_DEPTH
            ? { icon: parent.icon, depth: parent.depth + 1 }
            : { icon: null, depth: 0 };
      }
    }

    effective.set(nodeId, result);
    return result;
  };

  const icons = new Map<string, string | null>();
  for (const id of Object.keys(techMap)) icons.set(id, resolve(id).icon);
  return icons;
}

/**
 * Resolves the set of node IDs that must be kept during diff isolation:
 * all modified, added and removed nodes, plus all their structural ancestors up to root.
 */
export function getDiffKeptIds(changedIds: string[] | Set<string>, parentOf: Map<string, string>): Set<string> {
  const kept = new Set<string>();
  const list = Array.isArray(changedIds) ? changedIds : Array.from(changedIds);
  for (let i = 0; i < list.length; i++) {
    let curr: string | undefined = list[i];
    while (curr) {
      kept.add(curr);
      curr = parentOf.get(curr);
    }
  }
  return kept;
}

export interface NodeHierarchyChild {
  id: string;
  label: string;
  kind: string;
  icon: string | null;
}

export interface NodeHierarchyInfo {
  parentId: string | null;
  parentLabel: string | null;
  children: NodeHierarchyChild[];
}

/**
 * Returns the parent node ID and ordered list of direct children for a node in the graph.
 */
export function getNodeHierarchyInfo(nodeId: string, techMap: Record<string, TechConfig>): NodeHierarchyInfo {
  if (nodeId === 'devDeps') {
    const parentId = 'package.json';
    const parentLabel = techMap['package.json']?.label || 'package.json';
    const children: NodeHierarchyChild[] = [];
    for (const [id, config] of Object.entries(techMap)) {
      if (config.kind === 'devDep' && !id.startsWith('script:')) {
        children.push({
          id,
          label: config.label || id,
          kind: config.kind,
          icon: config.icon,
        });
      }
    }
    children.sort((a, b) => a.label.localeCompare(b.label));
    return { parentId, parentLabel, children };
  }

  if (nodeId === 'deps') {
    const parentId = 'package.json';
    const parentLabel = techMap['package.json']?.label || 'package.json';
    const children: NodeHierarchyChild[] = [];
    for (const [id, config] of Object.entries(techMap)) {
      if (config.kind === 'dep') {
        children.push({
          id,
          label: config.label || id,
          kind: config.kind,
          icon: config.icon,
        });
      }
    }
    children.sort((a, b) => a.label.localeCompare(b.label));
    return { parentId, parentLabel, children };
  }

  const links = buildLinks(techMap);
  const parentMap = buildParentMap(links);
  const parentId = parentMap.get(nodeId) ?? null;
  const parentLabel = parentId && techMap[parentId] ? techMap[parentId]!.label || parentId : parentId;

  const children: NodeHierarchyChild[] = [];
  for (const link of links) {
    if (link.source === nodeId) {
      const childConfig = techMap[link.target];
      if (childConfig) {
        children.push({
          id: link.target,
          label: childConfig.label || link.target,
          kind: childConfig.kind,
          icon: childConfig.icon,
        });
      }
    }
  }

  // Sort children: folders first, then by kind, then by label
  children.sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1;
    if (a.kind !== 'folder' && b.kind === 'folder') return 1;
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind);
    return a.label.localeCompare(b.label);
  });

  return { parentId, parentLabel, children };
}
