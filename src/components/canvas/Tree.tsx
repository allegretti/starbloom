import * as THREE from 'three';
import { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame, GroupProps } from '@react-three/fiber';

import ReactLogo from './ReactLogo';

interface TreeProps extends GroupProps {
  route: string;
  positionY?: number;
  scale?: number;
}

export default function Tree({ route, positionY = -4, scale = 0.5, ...props }: TreeProps) {
  const router = useRouter();
  const mesh = useRef<THREE.Group>(null);

  const [hoveredLogo, setHoveredLogo] = useState(false);

  useFrame((_, delta) => {
    if (mesh.current) {
      mesh.current.rotation.y += (hoveredLogo ? 2 : 0.5) * delta;
    }
  });

  return (
    <group ref={mesh} position={[0, positionY, 0]} scale={scale} {...props}>
      <ReactLogo hovered={hoveredLogo} onClickHandler={() => router.push(route)} setHoveredHandler={setHoveredLogo} />
    </group>
  );
}
