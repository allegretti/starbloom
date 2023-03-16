import { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame } from '@react-three/fiber';

import ReactLogo from './logos/ReactLogo';

export default function Logo({ route, ...props }) {
  const router = useRouter();
  const mesh = useRef(null);
  const [hoveredLogo, setHoveredLogo] = useState(false);

  useFrame((state, delta) => {
    // mesh.current.rotation.y += (hoveredLogo ? 2 : 0.5) * delta;
  });

  return (
    <group ref={mesh} {...props}>
      <ReactLogo
        label='react'
        hovered={hoveredLogo}
        onClickHandler={() => router.push(route)}
        setHoveredHandler={setHoveredLogo}
        position={[0, 0, 0]}
      />
      <ReactLogo
        label='react-query'
        hovered={hoveredLogo}
        onClickHandler={() => router.push(route)}
        setHoveredHandler={setHoveredLogo}
        position={[10, -5, 0]}
        scale={0.5}
      />
      <ReactLogo
        label='react-vitualize'
        hovered={hoveredLogo}
        onClickHandler={() => router.push(route)}
        setHoveredHandler={setHoveredLogo}
        position={[-10, -5, 0]}
        scale={0.5}
      />
      <ReactLogo
        label='react-testing-tools'
        hovered={hoveredLogo}
        onClickHandler={() => router.push(route)}
        setHoveredHandler={setHoveredLogo}
        position={[0, -5, 10]}
        scale={0.5}
      />
      <ReactLogo
        label='react-is'
        hovered={hoveredLogo}
        onClickHandler={() => router.push(route)}
        setHoveredHandler={setHoveredLogo}
        position={[0, -5, -10]}
        scale={0.5}
      />
    </group>
  );
}
