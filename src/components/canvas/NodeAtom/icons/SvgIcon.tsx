import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SVGLoader } from 'three-stdlib';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';

export type SvgVariant = 'default' | 'sandwich' | 'sandwichSquare' | 'sandwichHex' | 'sandwichRounded' | 'cross';

interface SvgIconProps extends IconComponentProps {
  svgPath: string;
  variant?: SvgVariant;
  shapeGap?: number;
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
// Extrude once per (svgPath, shapeGap) and share the resulting geometries.
// Entries are never evicted — the set of SVGs is small and fixed at build time,
// and cached geometries must outlive individual component unmounts.
const geometryCache = new Map<string, THREE.BufferGeometry[]>();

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
  64,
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
}: SvgIconProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const [geometries, setGeometries] = useState<THREE.BufferGeometry[]>([]);

  useEffect(() => {
    let cancelled = false;

    const cacheKey = `${svgPath}|${shapeGap}`;
    const cached = geometryCache.get(cacheKey);
    if (cached) {
      setGeometries(cached);
      return;
    }

    const loadSvg = async () => {
      try {
        const loader = new SVGLoader();
        const data = await loader.loadAsync(svgPath);
        if (cancelled) return;

        const allShapes: THREE.Shape[] = [];
        for (const path of data.paths) {
          const pathShapes = SVGLoader.createShapes(path);
          allShapes.push(...pathShapes);
        }

        if (allShapes.length === 0) return;

        const extrudeSettings: THREE.ExtrudeGeometryOptions = {
          depth: 0.35,
          bevelEnabled: true,
          bevelThickness: 0.035,
          bevelSize: 0.025,
          bevelOffset: 0,
          bevelSegments: 2,
        };

        if (shapeGap > 0) {
          const geos: THREE.BufferGeometry[] = [];
          for (const shape of allShapes) {
            const geo = createSafeExtrudeGeometry(shape, extrudeSettings);
            geo.computeBoundingBox();
            geos.push(geo);
          }

          let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;
          for (const g of geos) {
            const bb = g.boundingBox!;
            minX = Math.min(minX, bb.min.x);
            minY = Math.min(minY, bb.min.y);
            maxX = Math.max(maxX, bb.max.x);
            maxY = Math.max(maxY, bb.max.y);
          }

          const centerX = (minX + maxX) / 2;
          const centerY = (minY + maxY) / 2;
          const maxSize = Math.max(maxX - minX, maxY - minY);
          const normalizationScale = 4 / maxSize;

          for (const g of geos) {
            g.translate(-centerX, -centerY, 0);
            g.scale(normalizationScale, -normalizationScale, normalizationScale);
            g.computeVertexNormals();
          }

          geometryCache.set(cacheKey, geos);
          setGeometries(geos);
        } else {
          const geo = createSafeExtrudeGeometry(allShapes, extrudeSettings);
          geo.computeBoundingBox();
          const bb = geo.boundingBox!;
          const centerX = (bb.min.x + bb.max.x) / 2;
          const centerY = (bb.min.y + bb.max.y) / 2;
          const sizeX = bb.max.x - bb.min.x;
          const sizeY = bb.max.y - bb.min.y;
          const maxSize = Math.max(sizeX, sizeY);
          const normalizationScale = 4 / maxSize;

          geo.translate(-centerX, -centerY, 0);
          geo.scale(normalizationScale, -normalizationScale, normalizationScale);
          geo.computeVertexNormals();

          const result = [geo];
          geometryCache.set(cacheKey, result);
          setGeometries(result);
        }
      } catch {
        // SVG load failed — keep empty
      }
    };

    loadSvg();
    return () => {
      cancelled = true;
    };
  }, [svgPath, shapeGap]);

  const { settings } = useSettings();

  useFrame((_, delta) => {
    if (groupRef.current) {
      if (settings?.rotateOrbitals !== false) {
        const isSpeedUp = diffState === 'modified' || hovered || selected;
        const speedY = isSpeedUp ? 0.9 : 0.3;
        const speedX = isSpeedUp ? 0.45 : 0.15;
        groupRef.current.rotation.y += delta * speedY;
        groupRef.current.rotation.x += delta * speedX;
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

  const material = useMemo(
    () => getSvgMaterial(theme.primary, settings?.highQualityMaterials ?? true),
    [theme.primary, settings?.highQualityMaterials],
  );

  if (!geometries.length) return null;

  const geometry = geometries[0]!;

  if (iconStyle === 'wireframe') {
    const wfMat = getWireframeMaterial(theme.primary);
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        {geometries.map((g, i) => (
          <mesh key={`wf${i}`} geometry={g} material={wfMat} position={[0, 0, i * shapeGap]} />
        ))}
      </group>
    );
  }

  if (iconStyle === 'extrude') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        {geometries.map((g, i) => (
          <mesh key={`ex${i}`} geometry={g} material={material} position={[0, 0, i * shapeGap]} />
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
      <group ref={groupRef} position={position} scale={flatScale} onClick={onClick}>
        {geometries.map((g, i) => (
          <mesh key={`fl${i}`} geometry={g} material={material} position={[0, 0, i * shapeGap]} />
        ))}
      </group>
    );
  }

  if (variant === 'sandwich') {
    const layers =
      shapeGap > 0
        ? geometries.map((g, i) => (
            <mesh key={`f${i}`} geometry={g} material={material} position={[0, 0, SANDWICH_OFFSET + i * shapeGap]} />
          ))
        : [<mesh key='f' geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />];

    const backLayers =
      shapeGap > 0
        ? geometries.map((g, i) => (
            <mesh
              key={`b${i}`}
              geometry={g}
              material={material}
              position={[0, 0, -SANDWICH_OFFSET - i * shapeGap]}
              rotation={[0, Math.PI, 0]}
            />
          ))
        : [
            <mesh
              key='b'
              geometry={geometry}
              material={material}
              position={[0, 0, -SANDWICH_OFFSET]}
              rotation={[0, Math.PI, 0]}
            />,
          ];

    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        {layers}
        <mesh rotation={[Math.PI / 2, 0, 0]} geometry={sandwichCircleGeometry} material={sandwichBlackMaterial} />
        {backLayers}
      </group>
    );
  }

  if (variant === 'sandwichSquare') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <mesh geometry={sandwichBoxGeometry} material={sandwichBlackMaterial} />
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} rotation={[0, Math.PI, 0]} />
      </group>
    );
  }

  if (variant === 'sandwichHex') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <group rotation={[0, 0, Math.PI / 3]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} geometry={sandwichHexGeometry} material={sandwichBlackMaterial} />
        </group>
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} rotation={[0, Math.PI, 0]} />
      </group>
    );
  }

  if (variant === 'sandwichRounded') {
    if (shapeGap > 0 && geometries.length > 1) {
      return (
        <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
          {geometries.map((g, i) => (
            <mesh key={`f${i}`} geometry={g} material={material} position={[0, 0, SANDWICH_OFFSET + i * shapeGap]} />
          ))}
          <mesh geometry={sandwichRoundedGeometry} material={sandwichBlackMaterial} />
          {geometries.map((g, i) => (
            <mesh
              key={`b${i}`}
              geometry={g}
              material={material}
              position={[0, 0, -SANDWICH_OFFSET - i * shapeGap]}
              rotation={[0, Math.PI, 0]}
            />
          ))}
        </group>
      );
    }

    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <mesh geometry={sandwichRoundedGeometry} material={sandwichBlackMaterial} />
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} rotation={[0, Math.PI, 0]} />
      </group>
    );
  }

  if (variant === 'cross') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} />
        <mesh geometry={geometry} material={material} rotation={[0, Math.PI / 2, 0]} />
        <mesh geometry={geometry} material={material} rotation={[Math.PI / 2, 0, 0]} />
      </group>
    );
  }

  return (
    <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
      <mesh geometry={geometry} material={material} />
    </group>
  );
}

export function createSvgIcon(svgPath: string, variant: SvgVariant = 'sandwichRounded'): FC<IconComponentProps> {
  const DynamicSvgIcon: FC<IconComponentProps> = (props) => <SvgIcon {...props} svgPath={svgPath} variant={variant} />;
  DynamicSvgIcon.displayName = `SvgIcon(${svgPath})`;
  return DynamicSvgIcon;
}

export default SvgIcon;
