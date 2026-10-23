/**
 * Minimap & Spatial Radar Type Definitions.
 */

export interface MinimapNodeData {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: string;
  label: string;
  scale?: number;
}

export interface MinimapNodesDetail {
  nodes: MinimapNodeData[];
}

export interface CameraUpdateDetail {
  camX: number;
  camY: number;
  camZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
  aspect: number;
}

export interface CameraPanDetail {
  x: number;
  y?: number;
  z: number;
}

export interface MinimapToggleDetail {
  open?: boolean;
}
