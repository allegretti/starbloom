import { FC, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SVGLoader } from 'three-stdlib';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { attachSvgIconMeta } from './iconMeta';
import { getIconRotation, setIconRotation } from './iconRotation';

export type SvgVariant = 'default' | 'sandwich' | 'sandwichSquare' | 'sandwichHex' | 'sandwichRounded' | 'cross';

interface SvgIconProps extends IconComponentProps {
  svgPath: string;
  variant?: SvgVariant;
  shapeGap?: number;
}

export interface SvgGeometryLayer {
  geometry: THREE.BufferGeometry;
  colorHex: string | null;
  zOffset: number;
}

const SANDWICH_OFFSET = 0.5;
const SANDWICH_CIRCLE_RADIUS = 2.1;
const SANDWICH_CIRCLE_HEIGHT = 0.3;
const SANDWICH_BOX_SIZE = 4.2;
const SANDWICH_BOX_HEIGHT = 0.3;
const SANDWICH_HEX_RADIUS = 2.4;
const SANDWICH_HEX_HEIGHT = 0.3;
const SANDWICH_ROUNDED_SIZE = 4.0;
const SANDWICH_ROUNDED_RADIUS = 1.6;
const SANDWICH_ROUNDED_HEIGHT = 0.3;

// Module-level cache: the same SVG (e.g. React logo) is used by many nodes.
// Extrude once per (svgPath, shapeGap) and share the resulting geometries & layers.
// Entries are never evicted — the set of SVGs is small and fixed at build time,
// and cached geometries must outlive individual component unmounts.
export const geometryCache = new Map<string, SvgGeometryLayer[]>();
export const inflightSvgCache = new Map<string, Promise<SvgGeometryLayer[]>>();
const sharedSvgLoader = new SVGLoader();

export function loadAndProcessSvg(svgPath: string, shapeGap: number): Promise<SvgGeometryLayer[]> {
  const cacheKey = `${svgPath}|${shapeGap}`;
  const cached = geometryCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existing = inflightSvgCache.get(cacheKey);
  if (existing) return existing;

  const promise = sharedSvgLoader
    .loadAsync(svgPath)
    .then((data) => {
      const processed = processSvgData(data, shapeGap);
      if (processed.length > 0) {
        geometryCache.set(cacheKey, processed);
      }
      inflightSvgCache.delete(cacheKey);
      return processed;
    })
    .catch(() => {
      inflightSvgCache.delete(cacheKey);
      return [];
    });

  inflightSvgCache.set(cacheKey, promise);
  return promise;
}

function createRoundedRectShape(size: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const half = size / 2;
  const r = radius;
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

// Module-level cache: material per theme color. The majority of nodes share
// the same primary colors across dependencies and devDependencies, so sharing
// cached materials reduces shader switches, GPU uniform bindings, and GC pauses.
export const svgMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export function getSvgMaterial(colorHex: string, highQuality = true): THREE.MeshStandardMaterial {
  let mat = svgMaterialCache.get(colorHex);
  const roughness = highQuality ? 0.28 : 0.95;
  const metalness = highQuality ? 0.32 : 0;
  const emissiveIntensity = highQuality ? 0.16 : 0.05;

  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness,
      metalness,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity,
      side: THREE.DoubleSide,
    });
    svgMaterialCache.set(colorHex, mat);
  } else {
    mat.roughness = roughness;
    mat.metalness = metalness;
    mat.emissive.set(colorHex);
    mat.emissiveIntensity = emissiveIntensity;
  }
  return mat;
}

// Module-level backing material and geometries for sandwich variants.
// Reusing these across all sandwich icons avoids thousands of geometry/material
// reallocations during graph rendering. Specular metalness creates an obsidian finish.
export const sandwichBlackMaterial = new THREE.MeshStandardMaterial({
  color: '#000000',
  roughness: 0.35,
  metalness: 0.55,
});

export const sandwichCircleGeometry = new THREE.CylinderGeometry(
  SANDWICH_CIRCLE_RADIUS,
  SANDWICH_CIRCLE_RADIUS,
  SANDWICH_CIRCLE_HEIGHT,
  32,
);

export const sandwichBoxGeometry = new THREE.BoxGeometry(SANDWICH_BOX_SIZE, SANDWICH_BOX_SIZE, SANDWICH_BOX_HEIGHT);

export const sandwichHexGeometry = new THREE.CylinderGeometry(
  SANDWICH_HEX_RADIUS,
  SANDWICH_HEX_RADIUS,
  SANDWICH_HEX_HEIGHT,
  6,
);

export const wireframeMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

export function getWireframeMaterial(colorHex: string): THREE.MeshStandardMaterial {
  let mat = wireframeMaterialCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      wireframe: true,
      roughness: 0.4,
    });
    wireframeMaterialCache.set(colorHex, mat);
  }
  return mat;
}

export const sandwichRoundedGeometry = (() => {
  const geo = new THREE.ExtrudeGeometry([createRoundedRectShape(SANDWICH_ROUNDED_SIZE, SANDWICH_ROUNDED_RADIUS)], {
    depth: SANDWICH_ROUNDED_HEIGHT,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
})();

function createSafeExtrudeGeometry(
  shapes: THREE.Shape | THREE.Shape[],
  settings: THREE.ExtrudeGeometryOptions,
): THREE.BufferGeometry {
  try {
    return new THREE.ExtrudeGeometry(shapes, settings);
  } catch {
    return new THREE.ExtrudeGeometry(shapes, { depth: settings.depth ?? 0.35, bevelEnabled: false });
  }
}

interface SvgShapePath extends THREE.ShapePath {
  userData?: {
    style?: {
      fill?: string;
    };
  };
}

/**
 * Parses and processes SVG paths into extruded 3D layers, preserving original SVG colors
 * when multiple colors exist and applying subtle Z-offsets to avoid z-fighting between overlapping layers.
 */
export function processSvgData(data: { paths: SvgShapePath[] }, shapeGap = 0): SvgGeometryLayer[] {
  const hasAnyFill = data.paths.some((p) => p.userData?.style?.fill !== 'none');
  const colorSet = new Set<string>();

  for (const path of data.paths) {
    if (hasAnyFill && path.userData?.style?.fill === 'none') continue;
    const fill = path.userData?.style?.fill;
    if (fill && fill !== 'none' && fill !== 'currentColor' && path.color) {
      colorSet.add('#' + path.color.getHexString());
    }
  }

  const isMultiColor = colorSet.size > 1;

  interface PathGroup {
    colorHex: string | null;
    shapes: THREE.Shape[];
  }
  const grouped: PathGroup[] = [];

  for (const path of data.paths) {
    if (hasAnyFill && path.userData?.style?.fill === 'none') continue;
    const shapes = SVGLoader.createShapes(path);
    if (!shapes || shapes.length === 0) continue;

    const fill = path.userData?.style?.fill;
    const colorHex =
      fill && fill !== 'none' && fill !== 'currentColor' && path.color ? '#' + path.color.getHexString() : null;

    const last = grouped[grouped.length - 1];
    if (shapeGap === 0 && last && last.colorHex === colorHex) {
      last.shapes.push(...shapes);
    } else {
      grouped.push({ colorHex, shapes: [...shapes] });
    }
  }

  if (grouped.length === 0) return [];

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelOffset: 0,
    bevelSegments: 1,
    curveSegments: 5,
  };

  const layerZStep = shapeGap > 0 ? shapeGap : 0.04;
  const layers: SvgGeometryLayer[] = [];

  for (let i = 0; i < grouped.length; i++) {
    const group = grouped[i]!;
    const geo = createSafeExtrudeGeometry(group.shapes, extrudeSettings);
    geo.computeBoundingBox();
    layers.push({
      geometry: geo,
      colorHex: isMultiColor ? group.colorHex : null,
      zOffset: i * layerZStep,
    });
  }

  // Compute union bounding box across all layer geometries
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const layer of layers) {
    const bb = layer.geometry.boundingBox!;
    minX = Math.min(minX, bb.min.x);
    minY = Math.min(minY, bb.min.y);
    maxX = Math.max(maxX, bb.max.x);
    maxY = Math.max(maxY, bb.max.y);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const sizeX = maxX - minX;
  const sizeY = maxY - minY;
  const maxSize = Math.max(sizeX, sizeY) || 1;
  const normalizationScale = 4 / maxSize;

  for (const layer of layers) {
    layer.geometry.translate(-centerX, -centerY, 0);
    layer.geometry.scale(normalizationScale, -normalizationScale, normalizationScale);
    layer.geometry.computeVertexNormals();
  }

  return layers;
}

export function SvgIcon({
  theme,
  svgPath,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  variant = 'default',
  shapeGap = 0,
  diffState,
  hovered = false,
  selected = false,
  iconStyle,
  lodLevel = 0,
  rotationKey,
}: SvgIconProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const cacheKey = `${svgPath}|${shapeGap}`;
  const [layers, setLayers] = useState<SvgGeometryLayer[]>(() => geometryCache.get(cacheKey) ?? []);

  useEffect(() => {
    const cached = geometryCache.get(cacheKey);
    if (cached) {
      setLayers((prev) => (prev === cached ? prev : cached));
      return;
    }

    let cancelled = false;
    loadAndProcessSvg(svgPath, shapeGap).then((processed) => {
      if (!cancelled && processed.length > 0) {
        setLayers(processed);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, svgPath, shapeGap]);

  const { settings } = useSettings();

  // Resume from the angle left by the instanced renderer when a node returns
  // to the per-node path (diff playback, LOD reset). Runs once per key.
  const seededRotationRef = useRef<string | null>(null);
  useEffect(() => {
    if (!rotationKey || !groupRef.current || seededRotationRef.current === rotationKey) return;
    seededRotationRef.current = rotationKey;
    const saved = getIconRotation(rotationKey);
    if (saved) {
      groupRef.current.rotation.x = saved.x;
      groupRef.current.rotation.y = saved.y;
    }
  }, [rotationKey, layers.length]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      if (settings?.rotateOrbitals !== false && lodLevel === 0) {
        const isSpeedUp = diffState === 'modified' || hovered || selected;
        const speedY = isSpeedUp ? 0.3 : 0.1;
        const speedX = isSpeedUp ? 0.15 : 0.05;
        groupRef.current.rotation.y += delta * speedY;
        groupRef.current.rotation.x += delta * speedX;
        if (rotationKey) {
          setIconRotation(rotationKey, groupRef.current.rotation.x, groupRef.current.rotation.y);
        }
      }

      const targetHoverScale = hovered || selected ? 1.12 : 1.0;
      if (Math.abs(hoverScaleRef.current - targetHoverScale) > 0.001) {
        hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetHoverScale, Math.min(delta * 12, 1));
        const baseScale = typeof scale === 'number' ? scale : 1;
        if (iconStyle === 'flat') {
          groupRef.current.scale.set(
            baseScale * hoverScaleRef.current,
            baseScale * hoverScaleRef.current,
            baseScale * hoverScaleRef.current * 0.08,
          );
        } else {
          groupRef.current.scale.setScalar(baseScale * hoverScaleRef.current);
        }
      }
    }
  });

  const renderedLayers = useMemo(() => {
    const isHighQuality = settings?.highQualityMaterials ?? true;
    return layers.map((layer) => {
      const color = layer.colorHex ?? theme.primary;
      const material = getSvgMaterial(color, isHighQuality);
      const wireframeMaterial = getWireframeMaterial(color);
      return {
        ...layer,
        color,
        material,
        wireframeMaterial,
      };
    });
  }, [layers, theme.primary, settings?.highQualityMaterials]);

  if (!renderedLayers.length) return null;

  const nonSandwichZ = (layer: SvgGeometryLayer) => {
    if (renderedLayers.length <= 1) return 0;
    const layerZStep = shapeGap > 0 ? shapeGap : 0.04;
    const centerOffset = ((renderedLayers.length - 1) * layerZStep) / 2;
    return layer.zOffset - centerOffset;
  };

  const clickGroupProps = onClick ? { onClick } : undefined;

  // At medium LOD (lodLevel === 1), render a single-sided front mesh without sandwich backing or duplicate back/cross layers
  if (lodLevel >= 1) {
    return (
      <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`lod1_${i}`}
            geometry={layer.geometry}
            material={iconStyle === 'wireframe' ? layer.wireframeMaterial : layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
          />
        ))}
      </group>
    );
  }

  const renderSandwich = (backing: ReactNode) => (
    <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
      {renderedLayers.map((layer, i) => (
        <mesh
          key={`f${i}`}
          geometry={layer.geometry}
          material={layer.material}
          position={[0, 0, SANDWICH_OFFSET + layer.zOffset]}
        />
      ))}
      {backing}
      {renderedLayers.map((layer, i) => (
        <mesh
          key={`b${i}`}
          geometry={layer.geometry}
          material={layer.material}
          position={[0, 0, -SANDWICH_OFFSET - layer.zOffset]}
          rotation={[0, Math.PI, 0]}
        />
      ))}
    </group>
  );

  if (iconStyle === 'wireframe') {
    return (
      <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`wf${i}`}
            geometry={layer.geometry}
            material={layer.wireframeMaterial}
            position={[0, 0, nonSandwichZ(layer)]}
          />
        ))}
      </group>
    );
  }

  if (iconStyle === 'extrude') {
    return (
      <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`ex${i}`}
            geometry={layer.geometry}
            material={layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
          />
        ))}
      </group>
    );
  }

  if (iconStyle === 'flat') {
    const flatScale: [number, number, number] = [
      typeof scale === 'number' ? scale : 1,
      typeof scale === 'number' ? scale : 1,
      typeof scale === 'number' ? scale * 0.08 : 0.08,
    ];
    return (
      <group ref={groupRef} position={position} scale={flatScale} {...clickGroupProps}>
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`fl${i}`}
            geometry={layer.geometry}
            material={layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
          />
        ))}
      </group>
    );
  }

  if (variant === 'sandwich') {
    return renderSandwich(
      <mesh rotation={[Math.PI / 2, 0, 0]} geometry={sandwichCircleGeometry} material={sandwichBlackMaterial} />,
    );
  }

  if (variant === 'sandwichSquare') {
    return renderSandwich(<mesh geometry={sandwichBoxGeometry} material={sandwichBlackMaterial} />);
  }

  if (variant === 'sandwichHex') {
    return renderSandwich(
      <group rotation={[0, 0, Math.PI / 3]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} geometry={sandwichHexGeometry} material={sandwichBlackMaterial} />
      </group>,
    );
  }

  if (variant === 'sandwichRounded') {
    return renderSandwich(<mesh geometry={sandwichRoundedGeometry} material={sandwichBlackMaterial} />);
  }

  if (variant === 'cross') {
    return (
      <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`c0_${i}`}
            geometry={layer.geometry}
            material={layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
          />
        ))}
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`c1_${i}`}
            geometry={layer.geometry}
            material={layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
            rotation={[0, Math.PI / 2, 0]}
          />
        ))}
        {renderedLayers.map((layer, i) => (
          <mesh
            key={`c2_${i}`}
            geometry={layer.geometry}
            material={layer.material}
            position={[0, 0, nonSandwichZ(layer)]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        ))}
      </group>
    );
  }

  return (
    <group ref={groupRef} position={position} scale={scale} {...clickGroupProps}>
      {renderedLayers.map((layer, i) => (
        <mesh
          key={`d_${i}`}
          geometry={layer.geometry}
          material={layer.material}
          position={[0, 0, nonSandwichZ(layer)]}
        />
      ))}
    </group>
  );
}

export function createSvgIcon(
  svgPath: string,
  variant: SvgVariant = 'sandwichRounded',
  shapeGap = 0,
): FC<IconComponentProps> {
  const DynamicSvgIcon: FC<IconComponentProps> = (props) => (
    <SvgIcon {...props} svgPath={svgPath} variant={variant} shapeGap={shapeGap} />
  );
  DynamicSvgIcon.displayName = `SvgIcon(${svgPath})`;
  return attachSvgIconMeta(DynamicSvgIcon, { svgPath, variant, shapeGap });
}

export default SvgIcon;
