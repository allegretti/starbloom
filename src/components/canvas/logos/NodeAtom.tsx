import { Text, Box, Sparkles, useCursor, Billboard } from '@react-three/drei';
import { useState, ReactNode } from 'react';

/**
 * Generic atom visualization - used for ALL file types in the visualization.
 * 
 * Usage:
 * - Base atom for any package/module
 * - React ecosystem: wrapped by ReactLogo.tsx
 * - Other ecosystems: create their own wrapper (VueLogo, PythonLogo, GoLogo, etc.)
 * - Custom: use directly with props
 * 
 * Props:
 * - label: Text to display on front/back plates
 * - textBgColor: Background color for text plates (default: secondaryColor)
 * - primaryColor: Color for orbitals and nucleus (default: blue theme)
 * - logo: Optional custom logo/icon (ReactNode) rendered at center
 * - onClickHandler: Click callback
 * 
 * @component
 */
interface NodeAtomProps {
  label?: string;
  children?: ReactNode; // Alternative to label
  textBgColor?: string;
  primaryColor?: string;
  logo?: ReactNode;
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
}

export default function NodeAtom({
  label,
  children,
  textBgColor,
  primaryColor,
  logo,
  position = [0, 0, 0],
  scale = 1,
  onClickHandler,
}: NodeAtomProps) {
  const [hovered, setHovered] = useState(false);

  useCursor(hovered);

  // Default colors (React theme)
  const defaultPrimary = '#3da9db';
  const defaultSecondary = '#4ec7ff';
  const defaultTextBg = '#4ec7ff';

  const resolvedPrimary = primaryColor ?? defaultPrimary;
  const resolvedSecondary = textBgColor ?? defaultSecondary;
  const resolvedTextBg = textBgColor ?? defaultTextBg;

  const primaryColorFinal = hovered ? resolvedPrimary : 'rgb(2, 153, 222)';
  const secondaryColorFinal = hovered ? resolvedSecondary : 'rgb(2, 118, 172)';
  const textBgColorFinal = hovered ? resolvedTextBg : 'rgb(2, 118, 172)';

  const handlePointerOver = () => setHovered(true);
  const handlePointerOut = () => setHovered(false);
  const handleClick = () => onClickHandler();

  const HIT_BOX_RADIUS = 4;

  // Resolve label from props or children
  const displayLabel = label ?? (typeof children === 'string' ? children : '');

  return (
    <group key={'atom'} position={position} scale={scale}>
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
            {displayLabel}
          </Text>
          <Box args={[0.5 * displayLabel.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={textBgColorFinal} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      {/* Back text plate - positioned at -Z, Billboard faces camera */}
      <group position={[-1.75, -2, -1.75]}>
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <Text color='white' anchorX='center' anchorY='middle'>
            {displayLabel}
          </Text>
          <Box args={[0.5 * displayLabel.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={textBgColorFinal} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      {/* Custom logo at center (optional) - replaces nucleus sphere if provided */}
      {logo ? (
        <group position={[0, 0, 0]} scale={0.8}>
          {logo}
        </group>
      ) : (
        <>
          {/* Orbital rings - elliptical torus (scale [1, 0.4, 1]) with arbitrary orientations */}
          <mesh scale={[1, 0.4, 1]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[3, 0.15, 16, 128]} />
            <meshStandardMaterial roughness={0.75} color={primaryColorFinal} />
          </mesh>
          <mesh scale={[1, 0.4, 1]} rotation={[Math.PI / 4, Math.PI / 8, 0]}>
            <torusGeometry args={[3, 0.15, 16, 128]} />
            <meshStandardMaterial roughness={0.75} color={primaryColorFinal} />
          </mesh>
          <mesh scale={[1, 0.4, 1]} rotation={[0, Math.PI / 4, -Math.PI / 8]}>
            <torusGeometry args={[3, 0.15, 16, 128]} />
            <meshStandardMaterial roughness={0.75} color={primaryColorFinal} />
          </mesh>

          {/* Central nucleus sphere */}
          <mesh>
            <sphereGeometry args={[0.55, 64, 64]} />
            <meshStandardMaterial roughness={0.75} color={primaryColorFinal} />
          </mesh>
        </>
      )}

      {/* Hover sparkles effect */}
      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}