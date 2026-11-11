import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { SvgIconMeta } from './iconMeta';
import {
  buildIconParts,
  buildInstancedIconGroups,
  canInstanceIcons,
  collectInstancedIds,
  getImpostorMaterials,
} from './instancing';
import type { SvgGeometryLayer } from './SvgIcon';

const meta: SvgIconMeta = { svgPath: '/logos/test.svg', variant: 'sandwichSquare', shapeGap: 0 };

const layer = (): SvgGeometryLayer => ({
  geometry: new THREE.BoxGeometry(1, 1, 1),
  colorHex: null,
  zOffset: 0,
});

describe('canInstanceIcons', () => {
  it('enables instancing only once assembly is settled and no diff is playing', () => {
    expect(canInstanceIcons({ assemblySettled: false, diffActive: false })).toBe(false);
    expect(canInstanceIcons({ assemblySettled: true, diffActive: true })).toBe(false);
    expect(canInstanceIcons({ assemblySettled: true, diffActive: false })).toBe(true);
  });

  it('stays off for the ?instancing=off measurement baseline', () => {
    expect(canInstanceIcons({ assemblySettled: true, diffActive: false, measurementDisabled: true })).toBe(false);
  });

  it('returns to instancing when a diff ends', () => {
    const duringDiff = canInstanceIcons({ assemblySettled: true, diffActive: true });
    const afterDiff = canInstanceIcons({ assemblySettled: true, diffActive: false });

    expect(duringDiff).toBe(false);
    expect(afterDiff).toBe(true);
  });
});

describe('buildInstancedIconGroups', () => {
  const resolveMeta = () => meta;

  it('groups nodes sharing icon key, colour and style', () => {
    const groups = buildInstancedIconGroups({
      nodes: [
        { id: 'a', iconKey: 'typescript', color: '#3178c6' },
        { id: 'b', iconKey: 'typescript', color: '#3178c6' },
        { id: 'c', iconKey: 'typescript', color: '#3178c6' },
        { id: 'd', iconKey: 'typescript', color: '#ff0000' },
        { id: 'e', iconKey: 'typescript', color: '#ff0000' },
      ],
      resolveMeta,
      iconStyle: 'sandwich',
      canInstance: true,
      excludedIds: new Set(),
    });

    expect(groups).toHaveLength(2);
    expect(groups[0]!.ids).toEqual(['a', 'b', 'c']);
    expect(groups[1]!.ids).toEqual(['d', 'e']);
    expect(collectInstancedIds(groups)).toEqual(new Set(['a', 'b', 'c', 'd', 'e']));
  });

  it('keeps singleton icons on the per-node path', () => {
    const groups = buildInstancedIconGroups({
      nodes: [{ id: 'single', iconKey: 'react', color: '#61dafb' }],
      resolveMeta,
      iconStyle: 'sandwich',
      canInstance: true,
      excludedIds: new Set(),
    });

    expect(groups).toHaveLength(0);
  });

  it('never instances while an icon is animating or the tree is not settled', () => {
    const nodes = [
      { id: 'a', iconKey: 'typescript', color: '#3178c6' },
      { id: 'b', iconKey: 'typescript', color: '#3178c6' },
    ];

    expect(
      buildInstancedIconGroups({
        nodes,
        resolveMeta,
        iconStyle: 'sandwich',
        canInstance: true,
        excludedIds: new Set(['b']),
      }),
    ).toHaveLength(0);

    expect(
      buildInstancedIconGroups({
        nodes,
        resolveMeta,
        iconStyle: 'sandwich',
        canInstance: false,
        excludedIds: new Set(),
      }),
    ).toHaveLength(0);
  });

  it('ignores icons without SVG metadata and minimal icon styles', () => {
    const nodes = [
      { id: 'a', iconKey: 'react', color: '#61dafb' },
      { id: 'b', iconKey: 'react', color: '#61dafb' },
    ];

    const noMeta = buildInstancedIconGroups({
      nodes,
      resolveMeta: () => null,
      iconStyle: 'sandwich',
      canInstance: true,
      excludedIds: new Set(),
    });
    expect(noMeta).toHaveLength(0);

    const minimal = buildInstancedIconGroups({
      nodes,
      resolveMeta,
      iconStyle: 'tetrahedron',
      canInstance: true,
      excludedIds: new Set(),
    });
    expect(minimal).toHaveLength(0);
  });
});

describe('buildIconParts', () => {
  it('mirrors the sandwich layout: front, backing and mirrored back', () => {
    const parts = buildIconParts(meta, {
      layers: [layer()],
      themeColor: '#3178c6',
      iconStyle: 'sandwich',
      highQuality: true,
    });

    expect(parts).toHaveLength(3);
    const frontZ = new THREE.Vector3();
    const backZ = new THREE.Vector3();
    frontZ.setFromMatrixPosition(parts[0]!.base);
    backZ.setFromMatrixPosition(parts[2]!.base);

    expect(frontZ.z).toBeCloseTo(0.5);
    expect(backZ.z).toBeCloseTo(-0.5);
  });

  it('renders a single front face at LOD 1 and no backing', () => {
    const parts = buildIconParts(meta, {
      layers: [layer(), layer()],
      themeColor: '#3178c6',
      iconStyle: 'sandwich',
      highQuality: true,
      lodLevel: 1,
    });

    expect(parts).toHaveLength(2);
  });

  it('renders the billboarded impostor at LOD 2', () => {
    const parts = buildIconParts(meta, {
      layers: [layer()],
      themeColor: '#61dafb',
      iconStyle: 'sandwich',
      highQuality: true,
      lodLevel: 2,
    });

    expect(parts).toHaveLength(2);
    expect(parts[0]!.material).toBe(getImpostorMaterials('#61dafb').disc);
    expect(parts[1]!.material).toBe(getImpostorMaterials('#61dafb').ring);
  });

  it('expands the cross variant into three copies per layer', () => {
    const crossMeta: SvgIconMeta = { svgPath: '/logos/three.svg', variant: 'cross', shapeGap: 0 };
    const parts = buildIconParts(crossMeta, {
      layers: [layer()],
      themeColor: '#000000',
      iconStyle: 'sandwich',
      highQuality: true,
    });

    expect(parts).toHaveLength(3);
  });

  it('keeps wireframe and flat styles on the single-side path', () => {
    const wireframe = buildIconParts(meta, {
      layers: [layer()],
      themeColor: '#3178c6',
      iconStyle: 'wireframe',
      highQuality: true,
    });
    const flat = buildIconParts(meta, {
      layers: [layer()],
      themeColor: '#3178c6',
      iconStyle: 'flat',
      highQuality: true,
    });

    expect(wireframe).toHaveLength(1);
    expect(flat).toHaveLength(1);
  });
});
