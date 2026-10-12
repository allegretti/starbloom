import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SVGLoader } from 'three-stdlib';
import { IconComponentProps } from '../types';

type SvgVariant = 'default' | 'sandwich' | 'sandwichSquare' | 'sandwichHex' | 'sandwichRounded' | 'cross';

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

export function SvgIcon({
  theme,
  svgPath,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  variant = 'default',
  shapeGap = 0,
}: SvgIconProps) {
  const groupRef = useRef<THREE.Group>(null);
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

        const extrudeSettings = { depth: 0.4, bevelEnabled: false };

        if (shapeGap > 0) {
          const geos: THREE.BufferGeometry[] = [];
          for (const shape of allShapes) {
            const geo = new THREE.ExtrudeGeometry([shape], extrudeSettings);
            geo.computeBoundingBox();
            geos.push(geo);
          }

          const combined = new THREE.BufferGeometry();
          for (const g of geos) {
            combined.computeBoundingBox();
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
          }

          geometryCache.set(cacheKey, geos);
          setGeometries(geos);
        } else {
          const geo = new THREE.ExtrudeGeometry(allShapes, extrudeSettings);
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

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.3;
      groupRef.current.rotation.x += delta * 0.15;
    }
  });

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.primary),
        roughness: 0.6,
        metalness: 0.1,
      }),
    [theme.primary],
  );

  const roundedGeo = useMemo(
    () =>
      new THREE.ExtrudeGeometry([createRoundedRectShape(SANDWICH_ROUNDED_SIZE, SANDWICH_ROUNDED_RADIUS)], {
        depth: SANDWICH_ROUNDED_HEIGHT,
        bevelEnabled: false,
      }),
    [],
  );

  if (!geometries.length) return null;

  const geometry = geometries[0]!;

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
            <mesh key={`b${i}`} geometry={g} material={material} position={[0, 0, -SANDWICH_OFFSET - i * shapeGap]} />
          ))
        : [<mesh key='b' geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} />];

    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        {layers}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[SANDWICH_CIRCLE_RADIUS, SANDWICH_CIRCLE_RADIUS, SANDWICH_CIRCLE_HEIGHT, 64]} />
          <meshStandardMaterial color='#000000' roughness={0.9} metalness={0} />
        </mesh>
        {backLayers}
      </group>
    );
  }

  if (variant === 'sandwichSquare') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <mesh>
          <boxGeometry args={[SANDWICH_BOX_SIZE, SANDWICH_BOX_SIZE, SANDWICH_BOX_HEIGHT]} />
          <meshStandardMaterial color='#000000' roughness={0.9} metalness={0} />
        </mesh>
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} />
      </group>
    );
  }

  if (variant === 'sandwichHex') {
    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <group rotation={[0, 0, Math.PI / 3]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[SANDWICH_HEX_RADIUS, SANDWICH_HEX_RADIUS, SANDWICH_HEX_HEIGHT, 6]} />
            <meshStandardMaterial color='#000000' roughness={0.9} metalness={0} />
          </mesh>
        </group>
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} />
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
          <mesh geometry={roundedGeo}>
            <meshStandardMaterial color='#000000' roughness={0.9} metalness={0} />
          </mesh>
          {geometries.map((g, i) => (
            <mesh key={`b${i}`} geometry={g} material={material} position={[0, 0, -SANDWICH_OFFSET - i * shapeGap]} />
          ))}
        </group>
      );
    }

    return (
      <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
        <mesh geometry={geometry} material={material} position={[0, 0, SANDWICH_OFFSET]} />
        <mesh geometry={roundedGeo}>
          <meshStandardMaterial color='#000000' roughness={0.9} metalness={0} />
        </mesh>
        <mesh geometry={geometry} material={material} position={[0, 0, -SANDWICH_OFFSET]} />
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

export default SvgIcon;
