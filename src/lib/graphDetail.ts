import type { GroveSettings, LodMode } from '@/context/SettingsContext';

/**
 * Node count above which the grove budgets its detail automatically.
 *
 * A 1000-node graph mounts ~10 meshes per atom plus one label pair each, which
 * is thousands of draw calls. Above this threshold the scene switches to
 * distance LOD (2D impostors far away) and lazy label plates, cutting draw
 * calls by roughly 3x while keeping nearby atoms fully detailed.
 *
 * 400 keeps small/medium projects untouched (they stay pixel-perfect) and only
 * kicks in for the "hundreds to thousands of nodes" repos the mode exists for.
 */
export const LARGE_GRAPH_NODE_THRESHOLD = 400;

export interface GraphDetail {
  /** Effective geometric LOD mode. */
  lodMode: LodMode;
  /** Effective lazy label virtualization flag. */
  virtualizeLabels: boolean;
  /** True when the automatic large-graph budget is active. */
  largeGraphActive: boolean;
}

type GraphDetailSettings = Pick<GroveSettings, 'lodMode' | 'virtualizeLabels' | 'largeGraphMode'>;

/**
 * Resolves the detail budget for the current scene.
 *
 * Explicit user choices always win: a non-default `lodMode` or an enabled
 * `virtualizeLabels` are kept as-is. `largeGraphMode` only fills in the gaps,
 * so large projects get the cheaper defaults without overriding an opt-in to
 * heavier settings.
 */
export function resolveGraphDetail(settings: GraphDetailSettings, nodeCount: number): GraphDetail {
  const largeGraphActive = settings.largeGraphMode && nodeCount >= LARGE_GRAPH_NODE_THRESHOLD;

  return {
    lodMode: settings.lodMode === 'off' && largeGraphActive ? 'balanced' : settings.lodMode,
    virtualizeLabels: settings.virtualizeLabels || largeGraphActive,
    largeGraphActive,
  };
}
