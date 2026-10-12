import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SVGLoader } from 'three-stdlib';
import { IconComponentProps } from '../types';

interface SvgIconProps extends IconComponentProps {
  svgPath: string;
}

export function SvgIcon({ theme, svgPath, position = [0, 0, 0], scale = 1, onClick }: SvgIconProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadSvg = async () => {
      try {
        const loader = new SVGLoader();
        const data = await loader.loadAsync(svgPath);
        if (cancelled) return;

        const shapes: THREE.Shape[] = [];
        for (const path of data.paths) {
          const pathShapes = SVGLoader.createShapes(path);
          shapes.push(...pathShapes);
        }

        if (shapes.length === 0) return;

        const extrudeSettings = { depth: 0.4, bevelEnabled: false };
        const geo = new THREE.ExtrudeGeometry(shapes, extrudeSettings);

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

        setGeometry(geo);
      } catch {
        // SVG load failed — keep null geometry
      }
    };

    loadSvg();
    return () => {
      cancelled = true;
    };
  }, [svgPath]);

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

  if (!geometry) return null;

  return (
    <group ref={groupRef} position={position} scale={scale} onClick={onClick}>
      <mesh geometry={geometry} material={material} />
    </group>
  );
}

export default SvgIcon;
