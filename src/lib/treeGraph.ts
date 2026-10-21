import type { ForceLink } from '@/components/canvas/NodeAtom/useForceLayout';
import type { TechConfig } from '@/config/techIcons';

const GROUPS = ['root', 'package.json', 'devDeps', 'deps', 'npm-scripts', 'configs'];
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

/** Build the parent→child links of the grove from the project's node map. */
export function buildLinks(techMap: Record<string, TechConfig>): ForceLink[] {
  const links: ForceLink[] = [];
  const children = new Set<string>();
  const names = Object.keys(techMap);

  const isGroup = (n: string) => GROUPS.includes(n);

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

    for (const a of names) {
      if (a === b || isGroup(a) || LOCKFILES.has(a)) continue;
      const configA = techMap[a];
      if (!configA || configA.kind !== configB.kind) continue;

      if (a.length >= 3 && b.length > a.length && b.startsWith(a)) {
        const nextChar = b.charAt(a.length);
        if (nextChar === '-' || nextChar === '/' || nextChar === '.' || nextChar === '_') {
          if (a.length > maxLen) {
            maxLen = a.length;
            bestParent = a;
          }
        }
      }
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

    if (techMap[nodeId]?.kind === 'file') {
      result = { icon: null, depth: 0 };
    } else if (own) {
      result = { icon: own, depth: 0 };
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

/**
 * Returns all node IDs that are descendants of the given folder ID.
 */
export function getFolderDescendantIds(folderId: string, parentOf: Map<string, string>): Set<string> {
  const descendants = new Set<string>();
  parentOf.forEach((directParent, childId) => {
    let curr: string | undefined = directParent;
    let depth = 0;
    while (curr && depth++ < 100) {
      if (curr === folderId) {
        descendants.add(childId);
        break;
      }
      curr = parentOf.get(curr);
    }
  });
  return descendants;
}

/**
 * Calculates which nodes are hidden by collapsed folders and the count of hidden
 * descendants owned by each top-level collapsed folder.
 */
export function getCollapsedFolderState(
  collapsedFolders: Set<string>,
  allNodeIds: string[],
  parentOf: Map<string, string>,
): { hiddenIds: Set<string>; folderCounts: Map<string, number> } {
  const hiddenIds = new Set<string>();
  const folderCounts = new Map<string, number>();

  if (collapsedFolders.size === 0) {
    return { hiddenIds, folderCounts };
  }

  for (let i = 0; i < allNodeIds.length; i++) {
    const id = allNodeIds[i]!;
    if (id === 'root') continue;

    let topCollapsedAncestor: string | null = null;
    let curr: string | undefined = parentOf.get(id);
    let depth = 0;

    while (curr && depth++ < 100) {
      if (collapsedFolders.has(curr)) {
        topCollapsedAncestor = curr;
      }
      curr = parentOf.get(curr);
    }

    if (topCollapsedAncestor) {
      hiddenIds.add(id);
      folderCounts.set(topCollapsedAncestor, (folderCounts.get(topCollapsedAncestor) ?? 0) + 1);
    }
  }

  return { hiddenIds, folderCounts };
}
