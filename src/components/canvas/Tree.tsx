import * as THREE from 'three';
import { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame } from '@react-three/fiber';

import ReactLogo from './ReactLogo';

export default function Logo({ route, ...props }) {
  const router = useRouter();
  const mesh = useRef(null);
  const [hoveredLogo, setHoveredLogo] = useState(false);

  useFrame((state, delta) => {
    mesh.current.rotation.y += (hoveredLogo ? 2 : 0.5) * delta;
  });

  return (
    <group ref={mesh} {...props}>
      <ReactLogo hovered={hoveredLogo} onClickHandler={() => router.push(route)} setHoveredHandler={setHoveredLogo} />
    </group>
  );
}
