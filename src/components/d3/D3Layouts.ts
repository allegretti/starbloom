import { stratify, tree, type HierarchyNode, type HierarchyPointNode } from 'd3-hierarchy';
import type { TechConfig } from '@/config/techIcons';
import { buildLinks, buildParentMap } from '@/lib/treeGraph';

export interface D3LayoutNode {
  id: string;
  x: number;
  y: number;
}

export interface D3LayoutLink {
  source: string;
  target: string;
}

export interface D3LayoutResult {
  nodes: D3LayoutNode[];
  links: D3LayoutLink[];
}

interface HierarchyDatum {
  id: string;
  parentId?: string;
}

function resolveHierarchyLinks(data: Record<string, TechConfig>): D3LayoutLink[] {
  const rawLinks = buildLinks(data);
  const validLinks: D3LayoutLink[] = [];
  for (const link of rawLinks) {
    if (data[link.source] && data[link.target]) {
      validLinks.push({ source: link.source, target: link.target });
    }
  }
  return validLinks;
}

/**
 * Builds a guaranteed single-root acyclic hierarchy compatible with `d3-hierarchy`
 * `stratify()`, repairing missing ancestors or cycles in partial/test scans.
 */
function buildSafeHierarchy(data: Record<string, TechConfig>): {
  root: HierarchyNode<HierarchyDatum>;
  links: D3LayoutLink[];
} {
  const ids = Object.keys(data);
  if (ids.length === 0) {
    throw new Error('Cannot stratify an empty node map');
  }

  const rawLinks = buildLinks(data);
  const parentMap = buildParentMap(rawLinks);
  const rootId = data['root'] ? 'root' : ids[0]!;
  const idSet = new Set(ids);

  const sanitizedParent = new Map<string, string>();
  for (const id of ids) {
    if (id === rootId) continue;
    const candidate = parentMap.get(id);
    sanitizedParent.set(id, candidate && candidate !== id && idSet.has(candidate) ? candidate : rootId);
  }

  // Break any cycle so d3-hierarchy stratify never throws.
  for (const id of ids) {
    if (id === rootId) continue;
    const visited = new Set<string>([id]);
    let curr: string | undefined = sanitizedParent.get(id);
    while (curr && curr !== rootId) {
      if (visited.has(curr)) {
        sanitizedParent.set(id, rootId);
        break;
      }
      visited.add(curr);
      curr = sanitizedParent.get(curr);
    }
  }

  const records: HierarchyDatum[] = ids.map((id) =>
    id === rootId ? { id } : { id, parentId: sanitizedParent.get(id) ?? rootId },
  );

  const root = stratify<HierarchyDatum>()
    .id((d) => d.id)
    .parentId((d) => d.parentId)(records);

  root.sort((a, b) => (a.data.id < b.data.id ? -1 : a.data.id > b.data.id ? 1 : 0));

  const links: D3LayoutLink[] = [];
  for (const node of root.descendants()) {
    if (node.parent) {
      links.push({ source: node.parent.data.id, target: node.data.id });
    }
  }

  return { root, links };
}

/**
 * Initial placeholder layout for force-directed mode.
 * Dynamic positioning is executed iteratively by `useD3ForceTree`.
 */
export function forceDirectedLayout(data: Record<string, TechConfig>, _width: number, _height: number): D3LayoutResult {
  const nodes: D3LayoutNode[] = Object.keys(data).map((id) => ({ id, x: 0, y: 0 }));
  return { nodes, links: resolveHierarchyLinks(data) };
}

/** Radial tidy tree radiating symmetrically from the root at (0, 0). */
export function radialTidyTreeLayout(data: Record<string, TechConfig>, width: number, height: number): D3LayoutResult {
  const ids = Object.keys(data);
  if (ids.length === 0) return { nodes: [], links: [] };

  const { root, links } = buildSafeHierarchy(data);
  const radius = Math.max(Math.min(width, height) * 0.45, Math.sqrt(ids.length) * 42);

  const radial = tree<HierarchyDatum>()
    .size([2 * Math.PI, radius])
    .separation((a, b) => (a.parent === b.parent ? 1 : 2) / Math.max(1, a.depth));

  const pointRoot: HierarchyPointNode<HierarchyDatum> = radial(root);

  const nodes: D3LayoutNode[] = pointRoot.descendants().map((d) => {
    const angle = d.x - Math.PI / 2;
    return {
      id: d.data.id,
      x: d.y * Math.cos(angle),
      y: d.y * Math.sin(angle),
    };
  });

  return { nodes, links };
}
