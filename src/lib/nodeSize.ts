import type { TechConfig } from '@/config/techIcons';

export interface NodeSizeBounds {
  minBytes: number;
  maxBytes: number;
}

/**
 * Returns human-readable representation of byte count (e.g. 1.2 KB, 450 B, 2.5 MB).
 */
export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Resolves byte size for a node, falling back gracefully to semantic kind defaults
 * if not explicitly provided in the scan data.
 */
export function getNodeByteSize(config: TechConfig): number {
  if (typeof config.size === 'number' && Number.isFinite(config.size) && config.size > 0) {
    return config.size;
  }

  switch (config.kind) {
    case 'group':
      return 50000;
    case 'dep':
      return 15000;
    case 'devDep':
      return 8000;
    case 'folder':
      return 25000;
    case 'config':
      return 1500;
    case 'file':
    default:
      return 1024;
  }
}

/**
 * Calculates the min and max byte sizes across all nodes in the scan dataset.
 */
export function calculateSizeBounds(data: Record<string, TechConfig>): NodeSizeBounds {
  let min = Infinity;
  let max = -Infinity;

  const entries = Object.values(data);
  if (entries.length === 0) {
    return { minBytes: 100, maxBytes: 10000 };
  }

  for (const config of entries) {
    const size = getNodeByteSize(config);
    if (size < min) min = size;
    if (size > max) max = size;
  }

  if (!Number.isFinite(min) || min <= 0) min = 100;
  if (!Number.isFinite(max) || max <= min) max = Math.max(min + 1, 10000);

  return { minBytes: min, maxBytes: max };
}

/**
 * Calculates the proportional scale multiplier for a node using logarithmic file weight.
 *
 * Logarithmic normalization is standard in software visualizers (such as Gource) to avoid
 * massive variance (e.g. 2 MB bundles vs 100 B dotfiles) from distorting the graph.
 *
 * @param config TechConfig of the node
 * @param bounds Min and max bytes across the graph
 * @param minScale Minimum scale slider value (default: 0.7)
 * @param maxScale Maximum scale slider value (default: 2.2)
 * @param isProportional Whether proportional sizing is enabled
 */
export function calculateNodeScale(
  config: TechConfig,
  bounds: NodeSizeBounds,
  minScale = 0.7,
  maxScale = 2.2,
  isProportional = true,
): number {
  const baseScale = config.scale ?? 1.0;
  if (!isProportional) {
    return baseScale;
  }

  const bytes = getNodeByteSize(config);
  const logMin = Math.log(Math.max(1, bounds.minBytes));
  const logMax = Math.log(Math.max(bounds.minBytes + 1, bounds.maxBytes));
  const logVal = Math.log(Math.max(1, bytes));

  const denom = Math.max(0.001, logMax - logMin);
  const ratio = Math.max(0, Math.min(1, (logVal - logMin) / denom));
  const scaleMultiplier = minScale + ratio * (maxScale - minScale);

  return Number((baseScale * scaleMultiplier).toFixed(3));
}

