import * as THREE from 'three';
import { useMemo } from 'react';
import { Text, Line, Box, Sparkles, useCursor } from '@react-three/drei';

interface ReactLogoProps {
  hovered: boolean;
  onClickHandler: () => void;
  setHoveredHandler: (hovered: boolean) => void;
}

export default function ReactLogo({ hovered, onClickHandler, setHoveredHandler }: ReactLogoProps) {
  const points = useMemo(() => new THREE.EllipseCurve(0, 0, 3, 1.15, 0, 2 * Math.PI, false, 0).getPoints(50), []);

  useCursor(hovered);

  const primaryColor = hovered ? '#3da9db' : 'rgb(2, 153, 222)';
  const secondaryColor = hovered ? '#4ec7ff' : 'rgb(2, 118, 172)';

  return (
    <group key="logo" onPointerOver={() => setHoveredHandler(true)} onPointerOut={() => setHoveredHandler(false)}>
      {/* front text */}
      <group position={[2, -2, 1.125]}>
        {/* @ts-ignore */}
        <Text color="white" anchorX="center" anchorY="middle">
          React
        </Text>
        {/* @ts-ignore */}
        <Box args={[3, 1.25, 0.25]} position={[0, 0, -0.25]}>
          <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
        </Box>
      </group>

      {/* back text */}
      <group position={[-1.75, -2, -1.125]}>
        {/* @ts-ignore */}
        <Text color="white" anchorX="center" anchorY="middle" rotation={[0, Math.PI, 0]}>
          React
        </Text>
        {/* @ts-ignore */}
        <Box args={[3, 1.25, 0.25]} position={[0, 0, 0.25]}>
          <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
        </Box>
      </group>

      {/* @ts-ignore */}
      <Line worldUnits points={points} color={secondaryColor} lineWidth={0.15} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={primaryColor} lineWidth={0.075} position={[0, 0, 0.2]} />
      {/* @ts-ignore */}
      <Line worldUnits points={points} color={primaryColor} lineWidth={0.075} position={[0, 0, -0.2]} />

      {/* @ts-ignore */}
      <Line worldUnits points={points} color={secondaryColor} lineWidth={0.15} rotation={[0, 0, 1]} />
      {/* @ts-ignore */}
      <Line
        worldUnits
        points={points}
        color={primaryColor}
        lineWidth={0.075}
        rotation={[0, 0, 1]}
        position={[0, 0, 0.2]}
      />
      {/* @ts-ignore */}
      <Line
        worldUnits
        points={points}
        color={primaryColor}
        lineWidth={0.075}
        rotation={[0, 0, 1]}
        position={[0, 0, -0.2]}
      />

      {/* @ts-ignore */}
      <Line worldUnits points={points} color={secondaryColor} lineWidth={0.15} rotation={[0, 0, -1]} />
      {/* @ts-ignore */}
      <Line
        worldUnits
        points={points}
        color={primaryColor}
        lineWidth={0.075}
        rotation={[0, 0, -1]}
        position={[0, 0, 0.2]}
      />
      {/* @ts-ignore */}
      <Line
        worldUnits
        points={points}
        color={primaryColor}
        lineWidth={0.075}
        rotation={[0, 0, -1]}
        position={[0, 0, -0.2]}
      />

      <mesh
        onClick={() => onClickHandler()}
        onPointerOver={() => setHoveredHandler(true)}
        onPointerOut={() => setHoveredHandler(false)}>
        <sphereGeometry args={[0.55, 64, 64]} />
        <meshPhysicalMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {hovered && (
        <>
          {/* @ts-ignore */}
          <Sparkles count={50} speed={1} opacity={1} color="white" size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}
