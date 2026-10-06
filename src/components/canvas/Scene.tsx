import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';

import Camera from './Camera';

interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

export default function Scene({ children, ...props }: SceneProps) {
  // Everything defined in here will persist between route changes, only children are swapped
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