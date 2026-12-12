import type * as THREE from 'three';
import type { ForceNodeData } from './NodeAtom';

export const ATOM_FRAMING_PADDING = 4.5;

export interface FramingBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerWorldX: number;
  centerWorldY: number;
  centerWorldZ: number;
  maxDistNeeded: number;
}

/**
 * Calculates cinematic camera focal distance when selecting a 3D node.
 * Proportional to the node's rendered scale (file weight) so every node
 * frames comfortably in the viewport without extreme close-ups.
 */
export function calculateFocusDistance(nodeScale: number): number {
  return Math.max(6.5, nodeScale * 9.5);
}

/** Quintic ease-in-out curve for cinematic camera flights. */
export function easeInOutQuint(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 16 * clamped * clamped * clamped * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 5) / 2;
}

/**
 * Computes world-space bounding box, geometric center, and required perspective
 * camera distance to comfortably fit all active nodes with padding.
 */
export function computeFramingBounds(
  activeNodes: ForceNodeData[],
  positions: Map<string, THREE.Vector3>,
  scale: number,
  positionY: number,
  perspectiveFov: number | null,
  visWidth: number,
  viewportHeight: number,
): FramingBounds | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < activeNodes.length; i++) {
    const node = activeNodes[i];
    if (!node) continue;
    const pos = positions.get(node.id);
    if (!pos) continue;

    const wx = pos.x * scale;
    const wy = positionY + pos.y * scale;
    const wz = (pos.z ?? 0) * scale;

    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
  }

  if (minX === Infinity) return null;

  const centerWorldX = (minX + maxX) / 2;
  const centerWorldY = (minY + maxY) / 2;
  const centerWorldZ = (minZ + maxZ) / 2;
  let maxDistNeeded = 25;

  if (perspectiveFov !== null && perspectiveFov > 0) {
    const vFovRad = (perspectiveFov * Math.PI) / 180;
    const tanHalfVFov = Math.tan(vFovRad / 2);
    const aspect = viewportHeight > 0 ? visWidth / viewportHeight : 1.6;
    const tanHalfHFov = tanHalfVFov * aspect;

    for (let i = 0; i < activeNodes.length; i++) {
      const node = activeNodes[i];
      if (!node) continue;
      const pos = positions.get(node.id);
      if (!pos) continue;

      const wx = pos.x * scale;
      const wy = positionY + pos.y * scale;
      const wz = (pos.z ?? 0) * scale;

      const dx = Math.abs(wx - centerWorldX) + ATOM_FRAMING_PADDING;
      const dy = Math.abs(wy - centerWorldY) + ATOM_FRAMING_PADDING;
      const dz = wz - centerWorldZ;

      const distX = dx / tanHalfHFov + dz;
      const distY = dy / tanHalfVFov + dz;

      if (distX > maxDistNeeded) maxDistNeeded = distX;
      if (distY > maxDistNeeded) maxDistNeeded = distY;
    }
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    centerWorldX,
    centerWorldY,
    centerWorldZ,
    maxDistNeeded,
  };
}

/**
 * Computes the world-space target Y that balances the top and bottom perspective
 * screen-space projections across all active nodes, avoiding bottom-heavy framing
 * caused by foreshortening at angled camera elevations.
 */
export function computeProjectedVerticalCenterY(
  activeNodes: ForceNodeData[],
  positions: Map<string, THREE.Vector3>,
  scale: number,
  positionY: number,
  centerWorldX: number,
  centerWorldY: number,
  centerWorldZ: number,
  camDirX: number,
  camDirY: number,
  camDirZ: number,
  distance: number,
): number {
  const dirLen = Math.hypot(camDirX, camDirY, camDirZ);
  if (dirLen <= 0.0001 || distance <= 0.01) return centerWorldY;

  const invDirLen = 1 / dirLen;
  const dxUnit = camDirX * invDirLen;
  const dyUnit = camDirY * invDirLen;
  const dzUnit = camDirZ * invDirLen;

  const fx = -dxUnit;
  const fy = -dyUnit;
  const fz = -dzUnit;
  const rLen = Math.hypot(fx, fz);
  if (rLen < 0.25) return centerWorldY;

  const rx = -fz / rLen;
  const rz = fx / rLen;
  const ux = -rz * fy;
  const uy = rLen;
  const uz = rx * fy;

  const camX = centerWorldX + dxUnit * distance;
  const camY = centerWorldY + dyUnit * distance;
  const camZ = centerWorldZ + dzUnit * distance;

  let minProjY = Infinity;
  let maxProjY = -Infinity;
  let depthAtMin = 0;
  let depthAtMax = 0;

  for (let i = 0; i < activeNodes.length; i++) {
    const node = activeNodes[i];
    if (!node) continue;
    const pos = positions.get(node.id);
    if (!pos) continue;

    const px = pos.x * scale - camX;
    const py = positionY + pos.y * scale - camY;
    const pz = (pos.z ?? 0) * scale - camZ;

    const depth = px * fx + py * fy + pz * fz;
    if (depth <= 1) continue;

    const up = px * ux + py * uy + pz * uz;
    const projY = up / depth;

    if (projY < minProjY) {
      minProjY = projY;
      depthAtMin = depth;
    }
    if (projY > maxProjY) {
      maxProjY = projY;
      depthAtMax = depth;
    }
  }

  if (minProjY === Infinity || depthAtMin <= 0 || depthAtMax <= 0) return centerWorldY;

  return centerWorldY + (minProjY + maxProjY) / (1 / depthAtMin + 1 / depthAtMax) / uy;
}

/** Computes desired orthographic zoom to frame the active world-space bounds. */
export function computeOrthoDesiredZoom(
  bounds: Pick<FramingBounds, 'minX' | 'maxX' | 'minY' | 'maxY'>,
  orthoCam: Pick<THREE.OrthographicCamera, 'left' | 'right' | 'top' | 'bottom'>,
  viewportWidth: number,
  viewportHeight: number,
  panelWidth: number,
): number {
  const rawVpWidth =
    orthoCam.right > orthoCam.left ? orthoCam.right - orthoCam.left : viewportWidth > 0 ? viewportWidth : 1200;
  const vpWidth = Math.max(320, rawVpWidth - panelWidth);
  const vpHeight =
    orthoCam.top > orthoCam.bottom ? orthoCam.top - orthoCam.bottom : viewportHeight > 0 ? viewportHeight : 800;

  const contentWidth = bounds.maxX - bounds.minX + 2 * ATOM_FRAMING_PADDING;
  const contentHeight = bounds.maxY - bounds.minY + 2 * ATOM_FRAMING_PADDING;

  const neededWorldWidth = Math.max(10, contentWidth * 1.35);
  const neededWorldHeight = Math.max(10, contentHeight * 1.35);

  const zoomX = vpWidth / neededWorldWidth;
  const zoomY = vpHeight / neededWorldHeight;
  return Math.max(0.5, Math.min(80, Math.min(zoomX, zoomY)));
}
