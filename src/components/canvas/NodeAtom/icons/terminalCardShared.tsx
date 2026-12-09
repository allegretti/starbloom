import * as THREE from 'three';

export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  return shape;
}

export function createChevronShape(scale = 1): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22 * scale, 0.24 * scale);
  shape.lineTo(0.18 * scale, 0);
  shape.lineTo(-0.22 * scale, -0.24 * scale);
  shape.lineTo(-0.3 * scale, -0.15 * scale);
  shape.lineTo(-0.02 * scale, 0);
  shape.lineTo(-0.3 * scale, 0.15 * scale);
  shape.closePath();
  return shape;
}

const terminalMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export interface TerminalMaterialOptions {
  emissive?: string;
  emissiveIntensity?: number;
  roughness: number;
  metalness: number;
  wireframe: boolean;
}

export function getTerminalMaterial(
  key: string,
  color: string,
  options: TerminalMaterialOptions,
): THREE.MeshStandardMaterial {
  const fullKey = `${key}|${color}|${options.emissive ?? ''}|${options.emissiveIntensity ?? 0}|${options.wireframe ? 1 : 0}|${options.roughness}|${options.metalness}`;
  let mat = terminalMaterialCache.get(fullKey);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      emissive: options.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: options.emissiveIntensity ?? 0,
      roughness: options.roughness,
      metalness: options.metalness,
      wireframe: options.wireframe,
    });
    terminalMaterialCache.set(fullKey, mat);
  }
  return mat;
}

export const TERMINAL_TITLE_DOT_COLORS = ['#ef4444', '#f59e0b', '#22c55e'] as const;

export function getTerminalDotMaterials(isActive: boolean, hq: boolean, isWireframe: boolean) {
  return TERMINAL_TITLE_DOT_COLORS.map((color) =>
    getTerminalMaterial('dot', color, {
      emissive: color,
      emissiveIntensity: isActive ? 0.55 : 0.25,
      roughness: hq ? 0.3 : 0.85,
      metalness: hq ? 0.2 : 0.05,
      wireframe: isWireframe,
    }),
  );
}
