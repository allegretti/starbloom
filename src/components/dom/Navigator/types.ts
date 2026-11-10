/** Data contract between the 2D D3 tree and the Photoshop-style Navigator. */

export interface NavigatorNode {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: string;
}

export interface NavigatorBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface NavigatorNodesDetail {
  nodes: NavigatorNode[];
  bounds: NavigatorBounds;
  /** SVG canvas size in CSS pixels (used to size the viewport rectangle). */
  viewport: { width: number; height: number };
}

/**
 * The visible graph-space rectangle of the 2D view.
 *
 * `x`/`y`/`k` mirror the D3 zoom transform: a screen point maps to graph space
 * as `(screen - translate) / k`.
 */
export interface NavigatorViewportDetail {
  x: number;
  y: number;
  k: number;
  width: number;
  height: number;
}

/** Requested graph-space centre from the Navigator. */
export interface NavigatorPanDetail {
  x: number;
  y: number;
}

export interface NavigatorToggleDetail {
  open?: boolean;
}
