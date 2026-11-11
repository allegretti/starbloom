import * as THREE from 'three';
import type { IconStyle } from '@/context/SettingsContext';
import type { SvgIconMeta } from './iconMeta';
import {
  geometryCache,
  getSvgMaterial,
  getWireframeMaterial,
  loadAndProcessSvg,
  sandwichBlackMaterial,
  sandwichBoxGeometry,
  sandwichCircleGeometry,
  sandwichHexGeometry,
  sandwichRoundedGeometry,
  type SvgGeometryLayer,
} from './SvgIcon';

/** Kept in sync with `SvgIcon`'s sandwich offset. */
const SANDWICH_OFFSET = 0.5;
const LAYER_Z_STEP = 0.04;

/**
 * A single instanced draw unit. `base` is the transform of the part inside the
 * icon (front/back face, backing, cross copy) and is multiplied by the
 * per-instance node transform every frame.
 */
export interface IconPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  base: THREE.Matrix4;
}

/** A billboarded 2D impostor: disc + ring, camera-facing. */
export const IMPOSTOR_DISC_GEOMETRY = new THREE.CircleGeometry(1.15, 16);
export const IMPOSTOR_RING_GEOMETRY = new THREE.RingGeometry(1.25, 1.48, 16);

export const impostorMaterialCache = new Map<
  string,
  { disc: THREE.MeshBasicMaterial; ring: THREE.MeshBasicMaterial }
>();

export function getImpostorMaterials(primaryColor: string) {
  let cached = impostorMaterialCache.get(primaryColor);
  if (!cached) {
    const disc = new THREE.MeshBasicMaterial({
      color: new THREE.Color(primaryColor),
      side: THREE.DoubleSide,
    });
    const ring = new THREE.MeshBasicMaterial({
      color: new THREE.Color(primaryColor).multiplyScalar(0.65),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    cached = { disc, ring };
    impostorMaterialCache.set(primaryColor, cached);
  }
  return cached;
}

const rotY180 = new THREE.Matrix4().makeRotationY(Math.PI);
const rotX90 = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const rotY90 = new THREE.Matrix4().makeRotationY(Math.PI / 2);
const rotZ60 = new THREE.Matrix4().makeRotationZ(Math.PI / 3);

function translateZ(z: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(0, 0, z);
}

function translateZRotated(z: number, rotation: THREE.Matrix4): THREE.Matrix4 {
  return translateZ(z).multiply(rotation);
}

function nonSandwichZ(layer: SvgGeometryLayer, layerCount: number, shapeGap: number): number {
  if (layerCount <= 1) return 0;
  const step = shapeGap > 0 ? shapeGap : LAYER_Z_STEP;
  const centerOffset = ((layerCount - 1) * step) / 2;
  return layer.zOffset - centerOffset;
}

function layerMaterial(layer: SvgGeometryLayer, themeColor: string, highQuality: boolean, wireframe: boolean) {
  return wireframe
    ? getWireframeMaterial(layer.colorHex ?? themeColor)
    : getSvgMaterial(layer.colorHex ?? themeColor, highQuality);
}

function backingPart(variant: SvgIconMeta['variant']): IconPart | null {
  switch (variant) {
    case 'sandwich':
      return { geometry: sandwichCircleGeometry, material: sandwichBlackMaterial, base: rotX90.clone() };
    case 'sandwichSquare':
      return { geometry: sandwichBoxGeometry, material: sandwichBlackMaterial, base: new THREE.Matrix4() };
    case 'sandwichHex':
      return {
        geometry: sandwichHexGeometry,
        material: sandwichBlackMaterial,
        base: rotZ60.clone().multiply(rotX90),
      };
    case 'sandwichRounded':
      return { geometry: sandwichRoundedGeometry, material: sandwichBlackMaterial, base: new THREE.Matrix4() };
    default:
      return null;
  }
}

export interface BuildIconPartsOptions {
  layers: SvgGeometryLayer[];
  themeColor: string;
  iconStyle: IconStyle;
  highQuality: boolean;
  lodLevel?: 0 | 1 | 2;
}

/**
 * Rebuilds the meshes an `SvgIcon` would render as a list of instanced parts.
 * Mirrors the branch order in `SvgIcon` so visuals stay identical.
 */
export function buildIconParts(
  meta: SvgIconMeta,
  { layers, themeColor, iconStyle, highQuality, lodLevel = 0 }: BuildIconPartsOptions,
): IconPart[] {
  if (lodLevel === 2) {
    const { disc, ring } = getImpostorMaterials(themeColor);
    return [
      { geometry: IMPOSTOR_DISC_GEOMETRY, material: disc, base: new THREE.Matrix4() },
      { geometry: IMPOSTOR_RING_GEOMETRY, material: ring, base: translateZ(0.01) },
    ];
  }
  if (layers.length === 0) return [];

  const wireframe = iconStyle === 'wireframe';

  // LOD >= 1, wireframe, extrude and flat all render a single-sided front face.
  // Flat squashes Z through the instance matrix instead of the geometry.
  if (lodLevel >= 1 || wireframe || iconStyle === 'extrude' || iconStyle === 'flat') {
    return layers.map((layer) => ({
      geometry: layer.geometry,
      material: layerMaterial(layer, themeColor, highQuality, wireframe),
      base: translateZ(nonSandwichZ(layer, layers.length, meta.shapeGap)),
    }));
  }

  if (iconStyle === 'sandwich') {
    if (meta.variant === 'cross') {
      const parts: IconPart[] = [];
      for (const layer of layers) {
        const z = nonSandwichZ(layer, layers.length, meta.shapeGap);
        const material = layerMaterial(layer, themeColor, highQuality, false);
        parts.push({ geometry: layer.geometry, material, base: translateZ(z) });
        parts.push({ geometry: layer.geometry, material, base: translateZRotated(z, rotY90) });
        parts.push({ geometry: layer.geometry, material, base: translateZRotated(z, rotX90) });
      }
      return parts;
    }

    const backing = backingPart(meta.variant);
    if (backing) {
      const parts: IconPart[] = [];
      for (const layer of layers) {
        parts.push({
          geometry: layer.geometry,
          material: layerMaterial(layer, themeColor, highQuality, false),
          base: translateZ(SANDWICH_OFFSET + layer.zOffset),
        });
      }
      parts.push(backing);
      for (const layer of layers) {
        parts.push({
          geometry: layer.geometry,
          material: layerMaterial(layer, themeColor, highQuality, false),
          base: translateZRotated(-SANDWICH_OFFSET - layer.zOffset, rotY180),
        });
      }
      return parts;
    }
  }

  // Generic front-only fallback (also covers `variant: 'default'`).
  return layers.map((layer) => ({
    geometry: layer.geometry,
    material: layerMaterial(layer, themeColor, highQuality, wireframe),
    base: translateZ(nonSandwichZ(layer, layers.length, meta.shapeGap)),
  }));
}

export interface InstancingGate {
  /** Progressive assembly finished revealing every atom. */
  assemblySettled: boolean;
  /** A ref-to-ref diff is on screen (playback or isolation). */
  diffActive: boolean;
  /** `?instancing=off` diagnostic baseline for draw-call A/B measurements. */
  measurementDisabled?: boolean;
}

/**
 * Structural gate that decides whether repeated icons may be instanced.
 *
 * Instancing must wait for the assembly reveal and must stay off during a diff,
 * because every animated node keeps the per-node path (scale/fade choreography,
 * halos and the shared icon rotation). The diagnostic flag exists only to
 * measure the pre-instancing baseline on the same build; it is not a setting.
 */
export function canInstanceIcons({
  assemblySettled,
  diffActive,
  measurementDisabled = false,
}: InstancingGate): boolean {
  return assemblySettled && !diffActive && !measurementDisabled;
}

export interface IconGroupNode {
  id: string;
  iconKey: string | null;
  color: string;
}

export interface InstancedIconGroup {
  key: string;
  iconKey: string;
  meta: SvgIconMeta;
  color: string;
  iconStyle: IconStyle;
  ids: string[];
}

export interface BuildInstancedIconGroupsParams {
  nodes: IconGroupNode[];
  resolveMeta: (iconKey: string) => SvgIconMeta | null;
  iconStyle: IconStyle;
  /** When false, no icon is instanced (assembly or diff playback). */
  canInstance: boolean;
  /** Nodes currently animating (entering/exiting/diff) keep the per-node path. */
  excludedIds: ReadonlySet<string>;
  /** Minimum number of nodes sharing an icon before instancing pays off. */
  minCount?: number;
}

/**
 * Groups nodes that can share a single instanced icon.
 *
 * Instancing is purely structural: it never depends on the total node count and
 * never changes visual quality. A single-node group keeps the regular path.
 */
export function buildInstancedIconGroups({
  nodes,
  resolveMeta,
  iconStyle,
  canInstance,
  excludedIds,
  minCount = 2,
}: BuildInstancedIconGroupsParams): InstancedIconGroup[] {
  if (!canInstance) return [];
  if (iconStyle === 'tetrahedron' || iconStyle === 'cube') return [];

  const groups = new Map<string, InstancedIconGroup>();

  for (const node of nodes) {
    if (!node.iconKey || excludedIds.has(node.id)) continue;
    const meta = resolveMeta(node.iconKey);
    if (!meta) continue;

    const key = `${node.iconKey}|${node.color}|${iconStyle}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, iconKey: node.iconKey, meta, color: node.color, iconStyle, ids: [] };
      groups.set(key, group);
    }
    group.ids.push(node.id);
  }

  return Array.from(groups.values()).filter((group) => group.ids.length >= minCount);
}

/** All node ids covered by at least one instanced group. */
export function collectInstancedIds(groups: InstancedIconGroup[]): Set<string> {
  const ids = new Set<string>();
  for (const group of groups) {
    for (const id of group.ids) ids.add(id);
  }
  return ids;
}

/** Loads (and caches) the extruded layers for an icon, if not cached yet. */
export function loadIconLayers(meta: SvgIconMeta): Promise<SvgGeometryLayer[]> {
  const key = `${meta.svgPath}|${meta.shapeGap}`;
  const cached = geometryCache.get(key);
  if (cached) return Promise.resolve(cached);
  return loadAndProcessSvg(meta.svgPath, meta.shapeGap);
}
