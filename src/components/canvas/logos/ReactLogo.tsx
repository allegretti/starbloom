import { Text, Box, Sparkles, useCursor, Billboard } from '@react-three/drei';

/**
 * Props for the ReactLogo atom component.
 * Represents a single atom with nucleus, orbital rings, and text labels.
 * 
 * @interface ReactLogoProps
 * @property {string} label - Text to display on front/back labels
 * @property {number[]} [position=[0,0,0]] - 3D position [x, y, z] in scene
 * @property {number} [scale=1] - Uniform scale multiplier
 * @property {boolean} hovered - Whether mouse is over this atom
 * @property {() => void} onClickHandler - Callback when nucleus is clicked
 * @property {(hovered: boolean) => void} setHoveredHandler - Callback to update hover state
 */
type ReactLogoProps = {
  label: string;
  position?: [number, number, number];
  scale?: number;
  hovered: boolean;
  onClickHandler: () => void;
  setHoveredHandler: (hovered: boolean) => void;
};

/**
 * Atom visualization component - renders a stylized atom with:
 * - Front text label with background plate (Billboard facing camera)
 * - Back text label with background plate (Billboard facing camera)
 * - Three orthogonal torus rings representing electron orbitals (XY, YZ, XZ planes)
 * - Central sphere (nucleus) with click/hover interactions
 * - Sparkles effect on hover
 * 
 * The Billboard components ensure text always faces the camera regardless of atom rotation.
 * Torus rings are centered at origin with scale [1, 0.4, 1] for elliptical orbitals.
 * 
 * @component
 * @param {ReactLogoProps} props - Component props
 * @returns {JSX.Element} Group containing the complete atom visualization
 * 
 * @example
 * ```tsx
 * <ReactLogo
 *   label="react"
 *   position={[0, 0, 0]}
 *   scale={1}
 *   hovered={false}
 *   onClickHandler={() => router.push('/blob')}
 *   setHoveredHandler={setHovered}
 * />
 * ```
 */
export default function ReactLogo({
  label,
  hovered,
  onClickHandler,
  setHoveredHandler,
  position = [0, 0, 0],
  scale = 1,
}: ReactLogoProps) {
  useCursor(hovered);

  const primaryColor = hovered ? '#3da9db' : 'rgb(2, 153, 222)';
  const secondaryColor = hovered ? '#4ec7ff' : 'rgb(2, 118, 172)';

  return (
    <group key={'logo'} position={position} scale={scale}>
      {/* front text - positioned at positive Z, faces camera via Billboard */}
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

      {/* back text - positioned at negative Z, also faces camera via Billboard */}
      <group>
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <Text color='white' anchorX='center' anchorY='middle'>
            {label}
          </Text>
          <Box args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]}>
            <meshStandardMaterial color={secondaryColor} metalness={0.75} roughness={0.75} />
          </Box>
        </Billboard>
      </group>

      {/* torus rings - centered at origin (atom center) */}
      {/* XY plane - horizontal orbital */}
      <mesh scale={[1, 0.5, 1]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      {/* YZ plane - vertical orbital (rotated 90° on X axis) */}
      <mesh scale={[1, 0.5, 1]} rotation={[Math.PI / 4, Math.PI / 8, 0]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>
      {/* XZ plane - depth orbital (rotated 90° on Z axis) */}
      <mesh scale={[1, 0.5, 1]} rotation={[0, Math.PI / 4, -Math.PI / 8]}>
        <torusGeometry args={[3, 0.15, 16, 128]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {/* central sphere (nucleus) - interactive element */}
      <mesh
        onClick={() => onClickHandler()}
        onPointerOver={() => setHoveredHandler(true)}
        onPointerOut={() => setHoveredHandler(false)}>
        <sphereGeometry args={[0.55, 64, 64]} />
        <meshStandardMaterial roughness={0.75} color={primaryColor} />
      </mesh>

      {/* hover sparkles effect */}
      {hovered && (
        <>
          <Sparkles count={50} speed={1} opacity={1} color='white' size={2} scale={10} noise={1} />
        </>
      )}
    </group>
  );
}
