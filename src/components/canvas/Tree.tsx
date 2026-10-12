import * as THREE from 'three';
import { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame, GroupProps } from '@react-three/fiber';

import { NodeAtom, PackageJsonIcon, ReactLogo } from './NodeAtom';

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
 * Grandfather (package.json) at top, center atom (React) at origin, 
 * with 4 branches extending in X/Z axes.
 * 
 * @constant {LogoPosition[]} logoPositions
 * @default
 */
const logoPositions: LogoPosition[] = [
  { label: 'package.json', position: [0, 6, 0], scale: 1.5 },   // Grandfather - ABOVE React
  { label: 'react', position: [0, 0, 0], scale: 1 },             // Father - center
  { label: 'react-query', position: [8, -4, 0], scale: 0.6 },
  { label: 'react-virtualized', position: [-8, -4, 0], scale: 0.6 },
  { label: 'react-testing-tools', position: [0, -4, 8], scale: 0.6 },
  { label: 'react-is', position: [0, -4, -8], scale: 0.6 },
];

/**
 * Connection line from parent to child atom.
 * Straight white line using a thin cylinder mesh.
 * 
 * @component
 * @param {{ from: [number, number, number]; to: [number, number, number] }} props
 * @returns {JSX.Element} Straight line connecting two points
 */
function ConnectionLine({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const start = new THREE.Vector3(from[0], from[1], from[2]);
  const end = new THREE.Vector3(to[0], to[1], to[2]);
  const direction = new THREE.Vector3().subVectors(end, start);
  const distance = direction.length();
  const midPoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  
  // Calculate rotation to align cylinder (Y-up) with direction
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.clone().normalize()
  );
  const euler = new THREE.Euler().setFromQuaternion(quaternion);
  const rotation = [euler.x, euler.y, euler.z] as [number, number, number];
  
  return (
    <mesh position={midPoint.toArray()} rotation={rotation}>
      <cylinderGeometry args={[0.04, 0.04, distance, 8, 1, true]} />
      <meshBasicMaterial color="white" transparent opacity={0.4} />
    </mesh>
  );
}

/**
 * Main atom tree component - renders a static arrangement of atoms
 * with connection lines from parent to children.
 * 
 * @component
 * @param {TreeProps} props - Component props
 * @returns {JSX.Element} Group containing positioned atoms and connection lines
 * 
 * @example
 * ```tsx
 * <Tree route="/blob" positionY={-4} scale={0.5} />
 * ```
 */
export default function Tree({ route, positionY = -4, scale = 0.5, ...props }: TreeProps) {
  const router = useRouter();

  const centerPos: [number, number, number] = [0, 0, 0];

  return (
    <group position={[0, positionY, 0]} scale={scale} {...props}>
      {/* Connection line from package.json (grandfather) to react (father) */}
      <ConnectionLine
        from={[0, 6, 0]}
        to={[0, 0, 0]}
      />
      
      {/* Connection lines from react (father) to children */}
      {logoPositions
        .filter(p => p.label !== 'package.json')
        .map((child) => (
          <ConnectionLine
            key={`connection-${child.label}`}
            from={[0, 0, 0]}
            to={child.position}
          />
        ))}

      {/* Atoms */}
      {logoPositions.map(({ label, position, scale: logoScale }) => (
        label === 'package.json' ? (
          <NodeAtom
            key={label}
            label={label}
            onClickHandler={() => router.push('/')}
            position={position}
            scale={logoScale}
            Icon={PackageJsonIcon}
            primaryColor="#cb3837"
            textBgColor="#e04848"
          />
        ) : (
          <ReactLogo
            key={label}
            label={label}
            onClickHandler={() => router.push(route)}
            position={position}
            scale={logoScale}
          />
        )
      ))}
    </group>
  );
}