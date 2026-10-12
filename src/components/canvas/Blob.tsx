import { useState } from 'react';
import { useRouter } from 'next/router';
import { useCursor, MeshDistortMaterial } from '@react-three/drei';
import { MeshProps } from '@react-three/fiber';

/**
 * Props for the Blob component.
 * Extends Three.js MeshProps for mesh properties.
 *
 * @interface BlobProps
 * @extends MeshProps
 * @property {string} route - Target route for navigation when blob is clicked
 */
interface BlobProps extends MeshProps {
  route: string;
}

/**
 * Interactive blob/sphere component for the /blob route.
 * Features:
 * - Color change on hover (blue → pink)
 * - Cursor change on hover (pointer)
 * - Click navigation to specified route
 * - MeshDistortMaterial for organic distortion effect
 *
 * @component
 * @param {BlobProps} props - Component props including route
 * @returns {JSX.Element} Mesh with sphere geometry and interactive material
 *
 * @example
 * ```tsx
 * <Blob route="/" positionY={-0.75} />
 * ```
 */
export default function Blob({ route, ...props }: BlobProps) {
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  return (
    <mesh
      onClick={() => router.push(route)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      {...props}
    >
      <sphereGeometry args={[1, 64, 64]} />
      <MeshDistortMaterial roughness={0} color={hovered ? 'hotpink' : '#1fb2f5'} />
    </mesh>
  );
}
