import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';

import Camera from './Camera';

/**
 * Props for the Scene component.
 * Accepts arbitrary props passed to Canvas, plus children for page-specific 3D content.
 * 
 * @interface SceneProps
 * @property {ReactNode} children - Page-specific 3D content (swapped on route change)
 * @property {Record<string, unknown>} [props] - Additional props spread to Canvas
 */
interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

/**
 * Persistent 3D scene wrapper - the Canvas and its persistent contents live here.
 * KEY CONCEPT: This component mounts once and persists across route changes.
 * Only `children` are swapped when navigating between pages.
 * 
 * Persistent elements (mounted once):
 * - Camera
 * - Lights (directional, ambient, point)
 * - OrbitControls for camera interaction
 * - Stars background
 * - Preload for asset preloading
 * 
 * Swapped per route (via children):
 * - Tree (home page)
 * - Blob (blob page)
 * 
 * @component
 * @param {SceneProps} props - Component props including children
 * @returns {JSX.Element} Canvas with persistent 3D scene setup
 * 
 * @example
 * ```tsx
 * // In _app.tsx
 * <Scene>
 *   {Component.canvas(pageProps)}  // Page-specific 3D content
 * </Scene>
 * ```
 */
export default function Scene({ children, ...props }: SceneProps) {
  return (
    <Canvas shadows {...props}>
      <Camera {...props} />
      <directionalLight intensity={1} />
      <ambientLight intensity={0.05} />
      <pointLight position={[10, 10, 10]} />
      <pointLight position={[30, 30, 30]} />
      <Preload all />
      <OrbitControls />
      <Stars radius={100} depth={50} count={750} factor={4} saturation={0} fade speed={0.5} />
      {children}
    </Canvas>
  );
}