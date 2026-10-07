import { Text, Box, Sparkles, useCursor, Billboard } from '@react-three/drei';
import { useState } from 'react';

type ReactLogoProps = {
  label: string;
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
};

export default function ReactLogo({
  label,
  onClickHandler,
  position = [0, 0, 0],
  scale = 1,
}: ReactLogoProps) {
  const [hovered, setHovered] = useState(false);

  useCursor(hovered);

  const primaryColor = hovered ? '#3da9db' : 'rgb(2, 153, 222)';
  const secondaryColor = hovered ? '#4ec7ff' : 'rgb(2, 118, 172)';

  const handlePointerOver = () => setHovered(true);
  const handlePointerOut = () => setHovered(false);
  const handleClick = () => onClickHandler();

  // Hit-box radius covers nucleus (0.55), torus rings (3.0), text plates (~2.5)
  const HIT_BOX_RADIUS = 4;

  return (
    <group key={'logo'} position={position} scale={scale}>
      {/* Invisible hit-box for reliable mouse interaction across entire atom */}
      <mesh
        visible={false}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}>
        <sphereGeometry args={[HIT_BOX_RADIUS, 32, 32]} />
        <meshBasicMaterial />
      </mesh>

      {/* Front text plate - positioned at +Z, Billboard faces camera */}
      <group position={[2, -2, 1.75]}>
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <Text color='white' anchorX='center' anchorY='middle'>
            {label}
          </Text>
          <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      {/* Back text plate - positioned at -Z, Billboard faces camera */}
      <group position={[-1.75, -2, -1.75]}>
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <Text color='white' anchorX='center' anchorY='middle'>
            {label}
          </Text>
          <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      {/* Orbital rings - elliptical torus (scale [1, 0.4, 1]) with arbitrary orientations */}
      <mesh scale={[1, 0.4, 1]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[Math.PI / 4, Math.PI / 8, 0]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[0, Math.PI / 4, -Math.PI / 8]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {/* Central nucleus sphere */}
      <mesh>
        <sphereGeometry args={[0.55, 64, 64]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {/* Hover sparkles effect */}
      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}