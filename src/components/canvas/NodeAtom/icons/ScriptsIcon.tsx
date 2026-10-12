import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';

const COVER_DARK = 0x2c1810;
const COVER_RED = 0x8b2500;
const COVER_BLUE = 0x1a3a5c;
const PAGES = 0xf5f0e0;
const SPINE_GOLD = 0xc9a84c;

export function ScriptsIcon({ theme, position = [0, 0, 0], scale = 1, onClick }: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const targetScaleRef = useRef(1);

  const coverDark = useMemo(
    () => new THREE.MeshStandardMaterial({ color: COVER_DARK, roughness: 0.8, metalness: 0 }),
    [],
  );
  const coverRed = useMemo(
    () => new THREE.MeshStandardMaterial({ color: COVER_RED, roughness: 0.8, metalness: 0 }),
    [],
  );
  const coverBlue = useMemo(
    () => new THREE.MeshStandardMaterial({ color: COVER_BLUE, roughness: 0.8, metalness: 0 }),
    [],
  );
  const pagesMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAGES, roughness: 0.95, metalness: 0 }), []);
  const spineMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: SPINE_GOLD, roughness: 0.4, metalness: 0.3 }),
    [],
  );

  const coverGeo = useMemo(() => new THREE.BoxGeometry(1.8, 0.12, 1.4), []);
  const pagesGeo = useMemo(() => new THREE.BoxGeometry(1.7, 0.18, 1.3), []);
  const spineGeo = useMemo(() => new THREE.BoxGeometry(0.08, 0.4, 1.4), []);

  useFrame((_, delta) => {
    hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetScaleRef.current, Math.min(delta * 8, 1));
    if (groupRef.current) {
      groupRef.current.scale.setScalar(hoverScaleRef.current * scale);
    }
  });

  const handlePointerOver = () => {
    targetScaleRef.current = 1.05;
  };
  const handlePointerOut = () => {
    targetScaleRef.current = 1;
  };
  const handleClick = () => {
    targetScaleRef.current = 1.05;
    onClick?.();
  };

  const books = [
    { y: 0, cover: coverRed, rotY: 0 },
    { y: 0.35, cover: coverBlue, rotY: 0.08 },
    { y: 0.7, cover: coverDark, rotY: -0.05 },
    { y: 1.05, cover: coverRed, rotY: 0.1 },
    { y: 1.4, cover: coverBlue, rotY: -0.08 },
  ];

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {books.map((book, i) => (
        <group key={i} position={[0, book.y, 0]} rotation={[0, book.rotY, 0]}>
          <mesh geometry={coverGeo} material={book.cover} position={[0, 0, 0]} />
          <mesh geometry={pagesGeo} material={pagesMat} position={[0.05, 0, 0]} />
          <mesh geometry={spineGeo} material={spineMat} position={[-0.9, 0, 0]} />
        </group>
      ))}
    </group>
  );
}

export default ScriptsIcon;
