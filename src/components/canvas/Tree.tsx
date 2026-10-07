import * as THREE from 'three';
import { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame, GroupProps } from '@react-three/fiber';

import ReactLogo from './logos/ReactLogo';

/**
 * Props for the Tree component.
 * Extends Three.js GroupProps for 3D transform properties (position, rotation, scale).
 * 
 * @interface TreeProps
 * @extends GroupProps
 * @property {string} route - Target route for navigation when atom is clicked
 * @property {number} [positionY=-4] - Vertical position of the entire tree
 * @property {number} [scale=0.5] - Global scale multiplier for the tree
 */
interface TreeProps extends GroupProps {
  route: string;
  positionY?: number;
  scale?: number;
}

/**
 * Configuration for a single atom position in the tree visualization.
 * 
 * @interface LogoPosition
 * @property {string} label - Display label for the atom (used as text and React key)
 * @property {[number, number, number]} position - 3D coordinates [x, y, z] relative to tree center
 * @property {number} [scale=1] - Size multiplier for this specific atom (0.5 = half size)
 */
interface LogoPosition {
  label: string;
  position: [number, number, number];
  scale?: number;
}

/**
 * Predefined atom positions forming a tree-like structure.
 * Center atom at origin with 4 branches extending in X/Z axes.
 * 
 * @constant {LogoPosition[]} logoPositions
 * @default
 */
const logoPositions: LogoPosition[] = [
  { label: 'react', position: [0, 0, 0], scale: 1 },
  { label: 'react-query', position: [8, -4, 0], scale: 0.6 },
  { label: 'react-virtualized', position: [-8, -4, 0], scale: 0.6 },
  { label: 'react-testing-tools', position: [0, -4, 8], scale: 0.6 },
  { label: 'react-is', position: [0, -4, -8], scale: 0.6 },
];

/**
 * Main atom tree component - renders a static arrangement of ReactLogo atoms.
 * Unlike the original design, this version does NOT rotate the entire group.
 * Each atom is positioned statically in a tree formation.
 * 
 * @component
 * @param {TreeProps} props - Component props
 * @returns {JSX.Element} Group containing positioned ReactLogo atoms
 * 
 * @example
 * ```tsx
 * <Tree route="/blob" positionY={-4} scale={0.5} />
 * ```
 */
export default function Tree({ route, positionY = -4, scale = 0.5, ...props }: TreeProps) {
  const router = useRouter();

  return (
    <group position={[0, positionY, 0]} scale={scale} {...props}>
      {logoPositions.map(({ label, position, scale: logoScale }) => (
        <ReactLogo
          key={label}
          label={label}
          hovered={false}
          onClickHandler={() => router.push(route)}
          setHoveredHandler={() => {}}
          position={position}
          scale={logoScale}
        />
      ))}
    </group>
  );
}