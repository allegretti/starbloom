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

// Each card slab has depth 0.07 + 2 * 0.015 bevel = 0.10 -> spans [-0.05, +0.05]
const cardSlabGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.88, 1.42, 0.16), {
  depth: 0.07,
  bevelEnabled: true,
  bevelThickness: 0.015,
  bevelSize: 0.015,
  bevelSegments: 2,
}).center();

// Front & back terminal screen: spans [-0.01, +0.01] in local Z
const screenGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.64, 0.98, 0.09), {
  depth: 0.02,
  bevelEnabled: false,
}).center();

// Prompt chevron & cursor: spans [-0.01, +0.01] in local Z
const chevronGeo = new THREE.ExtrudeGeometry(createChevronShape(0.92), {
  depth: 0.02,
  bevelEnabled: false,
}).center();

const cursorGeo = new THREE.BoxGeometry(0.38, 0.09, 0.02);
const dotGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12);
const cardHeaderStripeGeo = new THREE.BoxGeometry(1.42, 0.1, 0.02);

const DOT_POSITIONS_X = [-0.66, -0.52, -0.38] as const;

interface HeroCardFaceProps {
  screenMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  dotMaterials: THREE.MeshStandardMaterial[];
  rotationY?: number;
}

function HeroCardFace({ screenMat, accentMat, dotMaterials, rotationY = 0 }: HeroCardFaceProps) {
  return (
    <group rotation={[0, rotationY, 0]}>
      {/* Card slab ends at z = 0.05; screen at z = 0.068 leaves 0.008 clearance */}
      <mesh geometry={screenGeo} material={screenMat} position={[0, -0.1, 0.068]} />
      {TERMINAL_TITLE_DOT_COLORS.map((color, idx) => (
        <mesh
          key={color}
          geometry={dotGeo}
          material={dotMaterials[idx]}
          position={[DOT_POSITIONS_X[idx] ?? -0.38, 0.52, 0.068]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      ))}
      {/* Chevron & cursor at z = 0.096 leaves 0.008 clearance above screen outer face (0.078) */}
      <mesh geometry={chevronGeo} material={accentMat} position={[-0.32, -0.1, 0.096]} />
      <mesh geometry={cursorGeo} material={accentMat} position={[0.16, -0.25, 0.096]} />
    </group>
  );
}

/**
 * Centered 3D fanned deck of Terminal Command Cards for the Scripts group node.
 * Interaction (hover/click) is delegated to NodeAtom's hitbox rather than inner meshes.
 */
export function ScriptsIcon({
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
  const primaryColor = theme?.primary || '#f59e0b';

  const heroBezelMat = getTerminalMaterial('deck-hero-bezel', '#1e293b', {
    emissive: isWireframe ? primaryColor : '#0f172a',
    emissiveIntensity: isWireframe ? 0.3 : 0.14,
    roughness: hq ? 0.34 : 0.85,
    metalness: hq ? 0.58 : 0.1,
    wireframe: isWireframe,
  });

  const midCardMat = getTerminalMaterial('deck-mid-bezel', '#162032', {
    emissive: isWireframe ? '#38bdf8' : '#0b1120',
    emissiveIntensity: isWireframe ? 0.25 : 0.1,
    roughness: hq ? 0.4 : 0.85,
    metalness: hq ? 0.5 : 0.1,
    wireframe: isWireframe,
  });

  const backCardMat = getTerminalMaterial('deck-back-bezel', '#111827', {
    emissive: isWireframe ? '#10b981' : '#090d16',
    emissiveIntensity: isWireframe ? 0.25 : 0.08,
    roughness: hq ? 0.45 : 0.85,
    metalness: hq ? 0.45 : 0.1,
    wireframe: isWireframe,
  });

  const screenMat = getTerminalMaterial('deck-screen', '#090d16', {
    roughness: hq ? 0.22 : 0.8,
    metalness: hq ? 0.35 : 0.05,
    wireframe: isWireframe,
  });

  const primaryAccentMat = getTerminalMaterial('deck-primary-accent', primaryColor, {
    emissive: primaryColor,
    emissiveIntensity: isActive ? 0.85 : 0.42,
    roughness: hq ? 0.24 : 0.8,
    metalness: hq ? 0.3 : 0.1,
    wireframe: isWireframe,
  });

  const skyAccentMat = getTerminalMaterial('deck-sky-accent', '#38bdf8', {
    emissive: '#38bdf8',
    emissiveIntensity: isActive ? 0.65 : 0.3,
    roughness: hq ? 0.28 : 0.85,
    metalness: hq ? 0.3 : 0.1,
    wireframe: isWireframe,
  });

  const emeraldAccentMat = getTerminalMaterial('deck-emerald-accent', '#10b981', {
    emissive: '#10b981',
    emissiveIntensity: isActive ? 0.65 : 0.3,
    roughness: hq ? 0.28 : 0.85,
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
      innerGroupRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group ref={outerGroupRef} position={position} scale={scale} onClick={onClick}>
      <group ref={innerGroupRef}>
        {/* Back card (z = -0.20, clearance >= 0.10 from middle card) */}
        <group position={[-0.22, 0.12, -0.2]} rotation={[0, 0, 0.18]}>
          <mesh geometry={cardSlabGeo} material={backCardMat} />
          <mesh geometry={cardHeaderStripeGeo} material={emeraldAccentMat} position={[0, 0.52, -0.068]} />
          <mesh geometry={screenGeo} material={screenMat} position={[0, -0.1, -0.068]} />
        </group>

        {/* Middle card (z = 0.0, clearance >= 0.10 from front & back cards) */}
        <group position={[0.2, 0.04, 0]} rotation={[0, 0, -0.14]}>
          <mesh geometry={cardSlabGeo} material={midCardMat} />
          <mesh geometry={cardHeaderStripeGeo} material={skyAccentMat} position={[0, 0.52, 0.068]} />
          <mesh geometry={cardHeaderStripeGeo} material={skyAccentMat} position={[0, 0.52, -0.068]} />
        </group>

        {/* Front hero card (z = +0.20, centered slightly lower so deck centroid stays at [0, 0, 0]) */}
        <group position={[0, -0.08, 0.2]}>
          <mesh geometry={cardSlabGeo} material={heroBezelMat} />
          <HeroCardFace screenMat={screenMat} accentMat={primaryAccentMat} dotMaterials={dotMaterials} rotationY={0} />
          <HeroCardFace
            screenMat={screenMat}
            accentMat={primaryAccentMat}
            dotMaterials={dotMaterials}
            rotationY={Math.PI}
          />
        </group>
      </group>
    </group>
  );
}

export default ScriptsIcon;
