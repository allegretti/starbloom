import * as THREE from 'three';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useFrame } from '@react-three/fiber';
import { Line, useCursor } from '@react-three/drei';

export default function Logo({ route, ...props }) {
  const router = useRouter();
  const mesh = useRef(null);
  const [hovered, hover] = useState(false);
  const points = useMemo(() => new THREE.EllipseCurve(0, 0, 3, 1.15, 0, 2 * Math.PI, false, 0).getPoints(50), []);

  useCursor(hovered);
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    mesh.current.rotation.y += (hovered ? 2 : 0.5) * delta;
  });

  const color = hovered ? '#3da9db' : 'rgb(2, 153, 222)';
  const colorDark = hovered ? '#4ec7ff' : 'rgb(2, 118, 172)';

  return (
    <group ref={mesh} {...props}>
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={colorDark} lineWidth={0.15} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} position={[0, 0, 0.2]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} position={[0, 0, -0.2]} />

      {/* @ts-ignore */}
      <Line worldUnits points={points} color={colorDark} lineWidth={0.15} rotation={[0, 0, 1]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} rotation={[0, 0, 1]} position={[0, 0, 0.2]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} rotation={[0, 0, 1]} position={[0, 0, -0.2]} />

      {/* @ts-ignore */}
      <Line worldUnits points={points} color={colorDark} lineWidth={0.15} rotation={[0, 0, -1]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} rotation={[0, 0, -1]} position={[0, 0, 0.2]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={color} lineWidth={0.075} rotation={[0, 0, -1]} position={[0, 0, -0.2]} />

      <mesh onClick={() => router.push(route)} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)}>
        <sphereGeometry args={[0.55, 64, 64]} />
        <meshPhysicalMaterial roughness={0.75} color={color} />
      </mesh>
    </group>
  );
}
