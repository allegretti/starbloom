import { Text, Box, Sparkles, useCursor, Billboard } from '@react-three/drei';

type ReactLogoProps = {
  hovered: boolean;
  onClickHandler: () => void;
  setHoveredHandler: (boolean) => void;
};

export default function ReactLogo({ hovered, onClickHandler, setHoveredHandler }: ReactLogoProps) {
  useCursor(hovered);

  const primaryColor = hovered ? '#3da9db' : 'rgb(2, 153, 222)';
  const secondaryColor = hovered ? '#4ec7ff' : 'rgb(2, 118, 172)';

  return (
    <group key={'logo'}>
      <group position={[2, -2, 1.75]}>
        {/* @ts-ignore */}
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          {/* @ts-ignore */}
          <Text color='white' anchorX='center' anchorY='middle'>
            React
          </Text>
          {/* @ts-ignore */}
          <Box args={[3, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      <mesh scale={[1, 0.4, 1]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[0, 0, 1]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      <mesh scale={[1, 0.4, 1]} rotation={[0, 0, -1]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      <mesh
        onClick={() => onClickHandler()}
        onPointerOver={() => setHoveredHandler(true)}
        onPointerOut={() => setHoveredHandler(false)}>
        <sphereGeometry args={[0.55, 64, 64]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {hovered && (
        <>
          {/* @ts-ignore */}
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}
