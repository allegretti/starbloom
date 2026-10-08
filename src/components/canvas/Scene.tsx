import { Canvas } from '@react-three/fiber';
import { OrbitControls, Preload, Stars } from '@react-three/drei';
import { ReactNode } from 'react';

import Camera from './Camera';

interface SceneProps {
  children: ReactNode;
  [key: string]: unknown;
}

export default function Scene({ children, ...props }: SceneProps) {
  return (
    <Canvas shadows {...props}>
      <Camera {...props} />
      <directionalLight intensity={0.5} position={[5, 10, 5]} />
      <ambientLight intensity={0.1} />
      <pointLight position={[10, 10, 10]} intensity={0.3} />
      <pointLight position={[-10, 10, -10]} intensity={0.2} />
      <Preload all />
      <OrbitControls />
      <Stars radius={100} depth={50} count={750} factor={4} saturation={0} fade speed={0.5} />
      {children}
    </Canvas>
  );
}
