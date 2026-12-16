import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { prefersReducedMotion } from '@/lib/motion';
import {
  createChevronShape,
  createRoundedRectShape,
  getTerminalDotMaterials,
  getTerminalMaterial,
  TERMINAL_TITLE_DOT_COLORS,
} from './terminalCardShared';

// Module-level geometries centered around origin with >= 0.008 Z clearance between layers
// Bezel total Z: 0.14 + 2 * 0.02 = 0.18 -> spans [-0.09, +0.09]
const bezelGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.0, 1.52, 0.18), {
  depth: 0.14,
  bevelEnabled: true,
  bevelThickness: 0.02,
  bevelSize: 0.02,
  bevelSegments: 2,
}).center();

// Recessed screen total Z: 0.02 -> placed at z = +/-0.108 -> inner face at +/-0.098
const screenGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.76, 1.08, 0.1), {
  depth: 0.02,
  bevelEnabled: false,
}).center();

// Prompt chevron & cursor total Z: 0.02 -> placed at z = +/-0.136 -> inner face at +/-0.126
const chevronGeo = new THREE.ExtrudeGeometry(createChevronShape(1), {
  depth: 0.02,
  bevelEnabled: false,
}).center();

const cursorGeo = new THREE.BoxGeometry(0.42, 0.1, 0.02);
const dotGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12);

const DOT_POSITIONS_X = [-0.72, -0.57, -0.42] as const;

interface TerminalFaceProps {
  screenMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  dotMaterials: THREE.MeshStandardMaterial[];
  rotationY?: number;
}

function TerminalFace({ screenMat, accentMat, dotMaterials, rotationY = 0 }: TerminalFaceProps) {
  return (
    <group rotation={[0, rotationY, 0]}>
      <mesh geometry={screenGeo} material={screenMat} position={[0, -0.11, 0.108]} />
      {TERMINAL_TITLE_DOT_COLORS.map((color, idx) => (
        <mesh
          key={color}
          geometry={dotGeo}
          material={dotMaterials[idx]}
          position={[DOT_POSITIONS_X[idx] ?? -0.42, 0.57, 0.108]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      ))}
      <mesh geometry={chevronGeo} material={accentMat} position={[-0.36, -0.1, 0.136]} />
      <mesh geometry={cursorGeo} material={accentMat} position={[0.16, -0.27, 0.136]} />
    </group>
  );
}

/**
 * Centered 3D beveled Terminal Command Card icon for individual npm scripts.
 */
export function ScriptIcon({
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  hovered = false,
  selected = false,
  iconStyle = 'sandwich',
}: IconComponentProps) {
  const outerGroupRef = useRef<THREE.Group>(null);
  const innerGroupRef = useRef<THREE.Group>(null);
  const hoverScaleRef = useRef(1);
  const { settings } = useSettings();

  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe';
  const isActive = Boolean(hovered || selected);
  const accentColor = theme?.primary || '#10b981';

  const bezelMat = getTerminalMaterial('script-bezel', '#1e293b', {
    emissive: isWireframe ? accentColor : '#0f172a',
    emissiveIntensity: isWireframe ? 0.3 : 0.12,
    roughness: hq ? 0.34 : 0.85,
    metalness: hq ? 0.58 : 0.1,
    wireframe: isWireframe,
  });

  const screenMat = getTerminalMaterial('script-screen', '#090d16', {
    roughness: hq ? 0.22 : 0.8,
    metalness: hq ? 0.35 : 0.05,
    wireframe: isWireframe,
  });

  const accentMat = getTerminalMaterial('script-accent', accentColor, {
    emissive: accentColor,
    emissiveIntensity: isActive ? 0.85 : 0.4,
    roughness: hq ? 0.24 : 0.8,
    metalness: hq ? 0.3 : 0.1,
    wireframe: isWireframe,
  });

  const dotMaterials = getTerminalDotMaterials(isActive, hq, isWireframe);

  useFrame((_, delta) => {
    if (!innerGroupRef.current) return;
    if (outerGroupRef.current?.parent?.visible === false) return;

    const targetScale = hovered ? 1.12 : 1;
    if (hoverScaleRef.current !== targetScale) {
      const next = THREE.MathUtils.lerp(hoverScaleRef.current, targetScale, Math.min(1, delta * 10));
      hoverScaleRef.current = Math.abs(next - targetScale) <= 0.001 ? targetScale : next;
      innerGroupRef.current.scale.setScalar(hoverScaleRef.current);
    }

    if (settings?.rotateOrbitals !== false && getAdaptiveTier() === 0 && !prefersReducedMotion()) {
      innerGroupRef.current.rotation.y += delta * 0.13;
    }
  });

  return (
    <group ref={outerGroupRef} position={position} scale={scale} onClick={onClick}>
      <group ref={innerGroupRef}>
        <mesh geometry={bezelGeo} material={bezelMat} />
        <TerminalFace screenMat={screenMat} accentMat={accentMat} dotMaterials={dotMaterials} rotationY={0} />
        <TerminalFace screenMat={screenMat} accentMat={accentMat} dotMaterials={dotMaterials} rotationY={Math.PI} />
      </group>
    </group>
  );
}

export default ScriptIcon;
