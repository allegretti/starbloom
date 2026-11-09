import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { IconComponentProps } from '../types';
import { useSettings } from '@/context/SettingsContext';

const DEFAULT_FOLDER_COLOR = '#E3A857';

// Module-level geometries: created once and shared across all folder nodes
const backCoverGeometry = new THREE.BoxGeometry(2.3, 1.5, 0.06);
const tabGeometry = new THREE.BoxGeometry(0.85, 0.32, 0.06);
const frontFlapGeometry = new THREE.BoxGeometry(2.3, 1.05, 0.06);
const paperSheetBackGeo = new THREE.BoxGeometry(1.95, 1.35, 0.02);
const paperSheetFrontGeo = new THREE.BoxGeometry(1.8, 1.25, 0.02);
const paperHeaderGeo = new THREE.BoxGeometry(1.4, 0.08, 0.025);

// Module-level singleton materials for interior document sheets
const paperMaterial = new THREE.MeshStandardMaterial({
  color: 0xf7f4eb,
  roughness: 0.95,
  metalness: 0,
});

const paperAccentMaterial = new THREE.MeshStandardMaterial({
  color: 0xded8c8,
  roughness: 0.9,
  metalness: 0,
});

// Cache for folder materials by hex color string
const folderMaterialCache = new Map<
  string,
  {
    bodyMaterial: THREE.MeshStandardMaterial;
    flapMaterial: THREE.MeshStandardMaterial;
  }
>();

function getFolderMaterials(primaryColor?: string) {
  const key = primaryColor ?? DEFAULT_FOLDER_COLOR;
  let cached = folderMaterialCache.get(key);
  if (!cached) {
    const baseColor = new THREE.Color(key);
    // Flap has slightly brighter / warmer tone for visual depth and separation
    const flapColor = baseColor.clone().offsetHSL(0.01, 0.05, 0.06);

    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.65,
      metalness: 0.05,
    });
    const flapMaterial = new THREE.MeshStandardMaterial({
      color: flapColor,
      roughness: 0.6,
      metalness: 0.05,
    });
    cached = { bodyMaterial, flapMaterial };
    folderMaterialCache.set(key, cached);
  }
  return cached;
}

export function FolderIcon({
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  hovered = false,
  iconStyle = 'sandwich',
}: IconComponentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const sheetsGroupRef = useRef<THREE.Group>(null);
  const flapRef = useRef<THREE.Mesh>(null);
  const { settings } = useSettings();
  const hq = settings?.highQualityMaterials ?? true;
  const isWireframe = iconStyle === 'wireframe';
  const isFlat = iconStyle === 'flat';

  const isPointerOverRef = useRef(false);
  const hoverScaleRef = useRef(1);
  const targetScaleRef = useRef(1);
  const sheetsYRef = useRef(0);
  const flapRotRef = useRef(-0.1);

  const materials = useMemo(() => getFolderMaterials(theme?.primary), [theme?.primary]);

  useEffect(() => {
    materials.bodyMaterial.wireframe = isWireframe;
    materials.flapMaterial.wireframe = isWireframe;
    materials.bodyMaterial.roughness = hq ? 0.45 : 0.85;
    materials.bodyMaterial.metalness = hq ? 0.18 : 0.02;
    materials.flapMaterial.roughness = hq ? 0.4 : 0.82;
    materials.flapMaterial.metalness = hq ? 0.2 : 0.02;
    materials.bodyMaterial.needsUpdate = true;
    materials.flapMaterial.needsUpdate = true;
  }, [materials, isWireframe, hq]);

  useFrame((_, delta) => {
    const isHovered = hovered || isPointerOverRef.current;
    const targetScale = isHovered ? 1.08 : 1;
    const targetSheetsY = isHovered ? 0.22 : 0;
    const targetFlapRot = isFlat ? 0 : isHovered ? -0.2 : -0.1;

    // Fast path when folder animation has settled
    if (
      Math.abs(hoverScaleRef.current - targetScale) <= 0.0005 &&
      Math.abs(sheetsYRef.current - targetSheetsY) <= 0.0005 &&
      Math.abs(flapRotRef.current - targetFlapRot) <= 0.0005
    ) {
      return;
    }

    targetScaleRef.current = targetScale;

    // Smooth hover scale
    hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetScaleRef.current, Math.min(delta * 8, 1));

    // Sheets peek out smoothly when hovered
    sheetsYRef.current = THREE.MathUtils.lerp(sheetsYRef.current, targetSheetsY, Math.min(delta * 10, 1));

    // Flap tilts forward slightly when hovered
    flapRotRef.current = THREE.MathUtils.lerp(flapRotRef.current, targetFlapRot, Math.min(delta * 8, 1));

    if (groupRef.current) {
      const baseS = typeof scale === 'number' ? scale : 1;
      const s = hoverScaleRef.current * baseS;
      groupRef.current.scale.set(s, s, isFlat ? s * 0.15 : s);
    }
    if (sheetsGroupRef.current) {
      sheetsGroupRef.current.position.y = sheetsYRef.current;
    }
    if (flapRef.current) {
      flapRef.current.rotation.x = flapRotRef.current;
    }
  });

  const handlePointerOver = () => {
    isPointerOverRef.current = true;
  };

  const handlePointerOut = () => {
    isPointerOverRef.current = false;
  };

  const handleClick = () => {
    onClick?.();
  };

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}>
      {/* Back Cover: Main backing */}
      <mesh geometry={backCoverGeometry} material={materials.bodyMaterial} position={[0, 0, -0.05]} />

      {/* Back Cover: Top-left index tab */}
      <mesh geometry={tabGeometry} material={materials.bodyMaterial} position={[-0.62, 0.82, -0.05]} />

      {/* Interior document sheets (peeking out) */}
      <group ref={sheetsGroupRef} position={[0, 0, 0]}>
        {/* Back document sheet */}
        <group position={[-0.04, 0.12, -0.01]} rotation={[0, 0, -0.035]}>
          <mesh geometry={paperSheetBackGeo} material={paperMaterial} />
          {/* Subtle header line on paper */}
          <mesh geometry={paperHeaderGeo} material={paperAccentMaterial} position={[0, 0.45, 0.005]} />
        </group>

        {/* Front document sheet */}
        <group position={[0.06, 0.06, 0.03]} rotation={[0, 0, 0.03]}>
          <mesh geometry={paperSheetFrontGeo} material={paperMaterial} />
          {/* Subtle header line on paper */}
          <mesh geometry={paperHeaderGeo} material={paperAccentMaterial} position={[0, 0.4, 0.005]} />
        </group>
      </group>

      {/* Front pocket flap (stepped and tilted forward) */}
      <mesh
        ref={flapRef}
        geometry={frontFlapGeometry}
        material={materials.flapMaterial}
        position={[0, -0.22, 0.08]}
        rotation={[-0.1, 0, 0]}
      />
    </group>
  );
}

export default FolderIcon;
