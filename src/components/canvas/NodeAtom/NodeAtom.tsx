import { memo, useRef, useState, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Sparkles, Text } from '@react-three/drei';
import { useFrame, ThreeEvent } from '@react-three/fiber';

import { Plate } from './parts';
import { DefaultIcon, MinimalNodeIcon } from './icons';
import { IMPOSTOR_DISC_GEOMETRY, IMPOSTOR_RING_GEOMETRY, getImpostorMaterials } from './icons/instancing';
import { usePlateVisibility, useIconMaterials, updateMaterialsOnHover } from './hooks';
import { NodeAtomProps, ColorTheme, IconComponentProps } from './types';
import { prefersReducedMotion } from '@/lib/motion';
import { readSettingsPanelWidth } from '@/lib/panelLayout';
import { DIFF_TRANSITION_S } from '@/lib/diffTiming';
import { useSettings } from '@/context/SettingsContext';

/** Default diff enter/exit duration (seconds). Matches the DOM card transition feel. */
const ENTER_SECONDS = DIFF_TRANSITION_S;
/** Time-boxed particle burst when a node is added by a diff. */
const BURST_MS = 800;

const DIFF_TEXT_COLOR = {
  added: '#6ee7b7',
  removed: '#fca5a5',
  modified: '#fcd34d',
} as const;

// Shared singleton geometry & material for raycast hitboxes.
// Setting `visible: false` on the material causes WebGLRenderer to skip sorting and
// drawing the hitbox mesh completely (0 draw calls), while THREE.Raycaster still
// raycasts against the mesh normally.
const sharedHitboxGeometry = new THREE.BoxGeometry(1, 1, 1);
const sharedHitboxMaterial = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
  visible: false,
});
const sharedSimpleBadgeGeo = new THREE.CircleGeometry(0.5, 16);
const sharedImpostorParentQuat = new THREE.Quaternion();
const sharedImpostorInvQuat = new THREE.Quaternion();
const sharedModifiedBadgeBoxGeo = new THREE.BoxGeometry(0.95, 0.95, 0.2);
const sharedModifiedBadgeBoxMat = new THREE.MeshBasicMaterial({
  color: '#451a03',
  transparent: true,
  opacity: 0.88,
});
const simpleBadgeMatCache = new Map<string, THREE.MeshBasicMaterial>();

function getSimpleBadgeMaterial(color: string): THREE.MeshBasicMaterial {
  let mat = simpleBadgeMatCache.get(color);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color });
    simpleBadgeMatCache.set(color, mat);
  }
  return mat;
}

function ImpostorNodeSprite({ primaryColor, scale = 1 }: { primaryColor: string; scale?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const { disc, ring } = useMemo(() => getImpostorMaterials(primaryColor), [primaryColor]);

  useFrame(({ camera }) => {
    const group = groupRef.current;
    if (!group) return;
    if (group.parent) {
      group.parent.getWorldQuaternion(sharedImpostorParentQuat);
      sharedImpostorInvQuat.copy(sharedImpostorParentQuat).invert();
      group.quaternion.copy(sharedImpostorInvQuat).multiply(camera.quaternion);
    } else {
      group.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group ref={groupRef} name='impostor-sprite' scale={scale}>
      <mesh geometry={IMPOSTOR_DISC_GEOMETRY} material={disc} />
      <mesh geometry={IMPOSTOR_RING_GEOMETRY} material={ring} position={[0, 0, 0.01]} />
    </group>
  );
}

function NodeAtomComponent({
  nodeId,
  label,
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClickHandler,
  onPointerOver,
  onPointerOut,
  onNodeClick,
  onNodePointerOver,
  onNodePointerOut,
  primaryColor,
  textBgColor,
  Icon,
  BadgeIcon,
  badgeScale = 0.3,
  diffState,
  entering = false,
  exiting = false,
  selected = false,
  interactive = true,
  kind,
  iconStyle,
  instancedIcon = false,
}: NodeAtomProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const isHovered = interactive && hovered;
  const { settings } = useSettings();
  const transitionSecRef = useRef(ENTER_SECONDS);
  transitionSecRef.current = Math.max(0.08, settings?.diffTransitionDuration ?? ENTER_SECONDS);

  // Reduced motion: skip the scale/fade choreography entirely.
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);
  const animateIn = entering && !reducedMotion;

  /** 0..1 transition progress; lives in a ref (never triggers a re-render). */
  const progressRef = useRef(animateIn ? 0 : 1);
  const fadeRef = useRef(animateIn ? 0 : 1);
  const phaseRef = useRef<'enter' | 'exit' | 'idle'>(animateIn ? 'enter' : 'idle');
  const activeRef = useRef(animateIn);
  // Keep initial JSX scale constant so React re-renders never overwrite an
  // in-flight useFrame entrance/exit scale transition.
  const initialScaleRef = useRef(scale * (animateIn ? 0.0001 : 1));

  // Diff nodes get one short particle burst on entrance driven by frame delta
  // so it stays deterministic under Video Studio's virtual clock.
  const [burst, setBurst] = useState(diffState === 'added' && !reducedMotion);
  const burstActiveRef = useRef(diffState === 'added' && !reducedMotion);
  const burstElapsedRef = useRef(0);
  useEffect(() => {
    if (!burst) return;
    if (reducedMotion) {
      burstActiveRef.current = false;
      setBurst(false);
    }
  }, [burst, reducedMotion]);

  // Start the exit animation when the node is flagged as leaving.
  useEffect(() => {
    if (!exiting) return;
    if (reducedMotion) {
      progressRef.current = 0;
      fadeRef.current = 0;
      phaseRef.current = 'idle';
      activeRef.current = false;
      return;
    }
    progressRef.current = 1;
    fadeRef.current = 1;
    phaseRef.current = 'exit';
    activeRef.current = true;
  }, [exiting, reducedMotion]);

  // Replay the entrance if the diff is applied again to an already-mounted node.
  useEffect(() => {
    if (!entering || reducedMotion) return;
    progressRef.current = 0;
    fadeRef.current = 0;
    phaseRef.current = 'enter';
    activeRef.current = true;
    groupRef.current?.scale.setScalar(0.0001);
    if (diffState === 'added') {
      burstElapsedRef.current = 0;
      burstActiveRef.current = true;
      setBurst(true);
    }
  }, [entering, reducedMotion, diffState]);

  useFrame((_, delta) => {
    if (burstActiveRef.current) {
      burstElapsedRef.current += Math.max(0, delta) * 1000;
      if (burstElapsedRef.current >= BURST_MS) {
        burstActiveRef.current = false;
        setBurst(false);
      }
    }

    if (!activeRef.current) return;

    const duration = transitionSecRef.current;
    if (phaseRef.current === 'enter') {
      progressRef.current = Math.min(1, progressRef.current + delta / duration);
      if (progressRef.current >= 1) phaseRef.current = 'idle';
    } else if (phaseRef.current === 'exit') {
      progressRef.current = Math.max(0, progressRef.current - delta / duration);
      if (progressRef.current <= 0) phaseRef.current = 'idle';
    }

    const p = progressRef.current;
    // Enter: ease-out-cubic (fast, then settles). Exit: ease-in (slow, then out).
    const eased = exiting ? p * p : 1 - (1 - p) * (1 - p) * (1 - p);
    fadeRef.current = eased;
    groupRef.current?.scale.setScalar(Math.max(scale * eased, 0.0001));

    if (phaseRef.current === 'idle') activeRef.current = false;
  });

  const isRemoved = diffState === 'removed';

  const mergedTheme = useMemo<ColorTheme>(
    () => ({
      primary: isRemoved ? '#ef4444' : (theme?.primary ?? primaryColor ?? '#3da9db'),
      textBackground: isRemoved ? '#450a0a' : (theme?.textBackground ?? textBgColor ?? '#4ec7ff'),
      hoverPrimary: isRemoved ? '#f87171' : (theme?.hoverPrimary ?? theme?.primary),
      hoverTextBackground: isRemoved ? '#7f1d1d' : (theme?.hoverTextBackground ?? theme?.textBackground),
      connection: isRemoved ? '#ef4444' : theme?.connection,
    }),
    [theme, primaryColor, textBgColor, isRemoved],
  );

  // Use the new icon materials hook
  const materials = useIconMaterials(mergedTheme);

  const isAdded = diffState === 'added' || entering;

  const labelDistance = settings?.labelDistance ?? 35;
  const nearDistance = Math.round(labelDistance * 0.6);
  const farDistance = labelDistance;
  const addedLabelFadeIn = (settings?.addedLabelFadeIn ?? 250) / 1000;
  const addedLabelHold = (settings?.addedLabelHold ?? 1000) / 1000;
  const addedLabelFadeOut = (settings?.addedLabelFadeOut ?? 1000) / 1000;

  const isStructuralAnchor = kind === 'group' || nodeId === 'root' || nodeId === 'package.json';
  const isDiffActive = Boolean(diffState && diffState !== 'unchanged');

  // Plate opacities are exposed as refs and read inside <Plate>.useFrame.
  // Passing them as props would require a React re-render every frame.
  const { frontOpacityRef, backOpacityRef, lodLevel, platesMounted } = usePlateVisibility({
    groupRef,
    labelMode: settings?.labelMode ?? 'proximity',
    selected,
    hovered: isHovered,
    isDiff: isDiffActive,
    isAdded,
    nearDistance,
    farDistance,
    addedFadeIn: addedLabelFadeIn,
    addedHold: addedLabelHold,
    addedFadeOut: addedLabelFadeOut,
    lodMode: settings?.lodMode ?? 'off',
    virtualizeLabels: settings?.virtualizeLabels ?? false,
    isStructuralAnchor,
  });

  // Each node owns its plate materials. They are mutated per frame (opacity)
  // and on hover (color); using lightweight unlit MeshBasicMaterial avoids
  // compiling and running 2 PBR lighting shaders per node for flat 2D plates.
  const frontPlateMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  if (!frontPlateMaterialRef.current) {
    const mat = new THREE.MeshBasicMaterial({
      color: materials.defaultStates.frontPlate,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      wireframe: isRemoved,
      opacity: isRemoved ? 0.55 : 1,
    });
    frontPlateMaterialRef.current = mat;
  }
  const frontPlateMaterial = frontPlateMaterialRef.current!;

  const backPlateMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  if (!backPlateMaterialRef.current) {
    const mat = new THREE.MeshBasicMaterial({
      color: materials.defaultStates.backPlate,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      wireframe: isRemoved,
      opacity: isRemoved ? 0.55 : 0,
    });
    backPlateMaterialRef.current = mat;
  }
  const backPlateMaterial = backPlateMaterialRef.current!;

  useEffect(() => {
    return () => {
      frontPlateMaterialRef.current?.dispose();
      frontPlateMaterialRef.current = null;
      backPlateMaterialRef.current?.dispose();
      backPlateMaterialRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (isRemoved) {
      frontPlateMaterial.wireframe = true;
      backPlateMaterial.wireframe = true;
      frontPlateMaterial.opacity = 0.55;
      backPlateMaterial.opacity = 0.55;
    } else {
      frontPlateMaterial.wireframe = false;
      backPlateMaterial.wireframe = false;
    }
  }, [isRemoved, frontPlateMaterial, backPlateMaterial]);

  useEffect(() => {
    updateMaterialsOnHover(
      frontPlateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  }, [materials, frontPlateMaterial, backPlateMaterial]);

  const handlePointerOver = (e?: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e?.stopPropagation?.();
    setHovered(true);
    onPointerOver?.(e);
    if (nodeId !== undefined) onNodePointerOver?.(nodeId, e);
    updateMaterialsOnHover(frontPlateMaterial, backPlateMaterial, materials.hoverStates, materials.defaultStates, true);
  };
  const handlePointerOut = (e?: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e?.stopPropagation?.();
    setHovered(false);
    onPointerOut?.(e);
    if (nodeId !== undefined) onNodePointerOut?.(nodeId, e);
    updateMaterialsOnHover(
      frontPlateMaterial,
      backPlateMaterial,
      materials.hoverStates,
      materials.defaultStates,
      false,
    );
  };
  const handleClick = (e?: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e?.stopPropagation?.();
    // 1. Ignora cliques com coordenadas dentro da largura do painel de settings
    if (typeof window !== 'undefined') {
      const settingsWidth = readSettingsPanelWidth();
      const clientX = e?.clientX ?? (e?.nativeEvent as MouseEvent)?.clientX;
      if (settingsWidth > 0 && clientX !== undefined && clientX >= window.innerWidth - settingsWidth) {
        return;
      }
    }
    // 2. Ignora cliques originados em elementos interativos HTML do DOM
    const nativeTarget = (e?.nativeEvent as MouseEvent)?.target as HTMLElement | null;
    if (
      nativeTarget?.closest?.(
        'button, input, textarea, select, a, nav, aside, header, footer, [role="button"], [role="switch"], [data-settings-panel], [data-overlay]',
      )
    ) {
      return;
    }
    // 3. Ignora cliques decorrentes de arrasto de mouse / rotação de câmera
    if (e && typeof e.delta === 'number' && e.delta > 5) {
      return;
    }
    onClickHandler?.(e);
    if (nodeId !== undefined) onNodeClick?.(nodeId, e);
  };

  // Use typed position to avoid TypeScript error
  const iconPosition: [number, number, number] = [0, 0, 0];
  const effectiveIconStyle = iconStyle ?? settings?.iconStyle ?? 'sandwich';
  const effectiveScale = settings?.iconScale ?? 1;
  const plateOffsetScale = Math.max(0.85, 0.45 + effectiveScale * 0.55);

  const iconProps = {
    theme: mergedTheme,
    position: iconPosition,
    scale: effectiveScale,
    hovered,
    diffState,
    selected,
    iconStyle: effectiveIconStyle,
    lodLevel,
    rotationKey: nodeId,
  } as IconComponentProps;

  const badgeProps = {
    theme: mergedTheme,
    position: [0, 0, 0] as [number, number, number],
    scale: 1,
    hovered,
    diffState,
    selected,
    iconStyle: effectiveIconStyle,
    lodLevel,
  } as IconComponentProps;

  const isModified = diffState === 'modified';

  const labelColor =
    diffState === 'added'
      ? DIFF_TEXT_COLOR.added
      : diffState === 'removed'
        ? DIFF_TEXT_COLOR.removed
        : isModified
          ? DIFF_TEXT_COLOR.modified
          : undefined;

  // Only diffing nodes need a private plate material for the fade; everyone
  // else keeps sharing the cached theme materials.
  const plateFadeRef = diffState === 'added' || diffState === 'removed' ? fadeRef : undefined;

  const modifiedBadge = isModified ? (
    <group position={BadgeIcon ? [-1.3, 0, 0] : [0, 0, 0]} scale={0.75}>
      {/* @ts-ignore */}
      <Text color='#fbbf24' fontSize={0.75} anchorX='center' anchorY='middle' position={[0, 0, 0.1]}>
        ~
      </Text>
      <mesh geometry={sharedModifiedBadgeBoxGeo} material={sharedModifiedBadgeBoxMat} position={[0, 0, 0]} />
    </group>
  ) : null;

  const showBadge = settings?.badgeMode !== 'hidden';
  const isSimpleBadge = settings?.badgeMode === 'simple';
  const simpleBadgeMat = useMemo(
    () => getSimpleBadgeMaterial(settings?.accentColor ?? '#38bdf8'),
    [settings?.accentColor],
  );

  const badgeContent = BadgeIcon ? (
    isSimpleBadge ? (
      <group position={[0, 0, 0.1]} scale={0.4}>
        <mesh geometry={sharedSimpleBadgeGeo} material={simpleBadgeMat} />
      </group>
    ) : (
      <group scale={badgeScale}>
        <BadgeIcon {...badgeProps} />
      </group>
    )
  ) : null;

  // Rendered inside each plate, so only the camera-facing label shows it.
  const badge =
    showBadge && (BadgeIcon || isModified) ? (
      <group>
        {badgeContent}
        {modifiedBadge}
      </group>
    ) : undefined;

  const isLabelVisible = settings?.labelMode === 'hidden' ? selected : true;
  const hitboxScale = effectiveScale * 3;

  // The tiny start scale only belongs to an *active* entrance/exit. Deriving it
  // from `animateIn` collapsed every atom on any unrelated re-render (e.g.
  // changing node size in Settings) once its entrance had already finished.
  // Sync group scale when `scale` or `exiting` updates while no animation is active.
  useEffect(() => {
    if (!activeRef.current && groupRef.current) {
      groupRef.current.scale.setScalar(exiting ? 0.0001 : scale);
    }
  }, [scale, exiting]);

  return (
    <group ref={groupRef} key={'atom'} position={position} scale={initialScaleRef.current}>
      {/* Hit box com eventos de mouse integrados */}
      <mesh
        name='hitbox'
        geometry={sharedHitboxGeometry}
        material={sharedHitboxMaterial}
        scale={[hitboxScale, hitboxScale, hitboxScale]}
        position={[0, 0, 0]}
        onPointerOver={interactive ? handlePointerOver : undefined}
        onPointerOut={interactive ? handlePointerOut : undefined}
        onClick={interactive ? handleClick : undefined}
      />

      {isLabelVisible && platesMounted && (
        <>
          <Plate
            material={frontPlateMaterial}
            label={label}
            position={[2 * plateOffsetScale, -2 * plateOffsetScale, 1.75 * plateOffsetScale]}
            opacityRef={frontOpacityRef}
            fadeRef={plateFadeRef}
            textColor={labelColor}
            badge={badge}
            onClick={interactive ? handleClick : undefined}
            onPointerOver={interactive ? handlePointerOver : undefined}
            onPointerOut={interactive ? handlePointerOut : undefined}
          />

          <Plate
            material={backPlateMaterial}
            label={label}
            position={[-1.75 * plateOffsetScale, -2 * plateOffsetScale, -1.75 * plateOffsetScale]}
            opacityRef={backOpacityRef}
            fadeRef={plateFadeRef}
            textColor={labelColor}
            badge={badge}
            onClick={interactive ? handleClick : undefined}
            onPointerOver={interactive ? handlePointerOver : undefined}
            onPointerOut={interactive ? handlePointerOut : undefined}
          />
        </>
      )}

      {instancedIcon ? null : lodLevel === 2 ? (
        <ImpostorNodeSprite primaryColor={mergedTheme.primary} scale={effectiveScale} />
      ) : effectiveIconStyle === 'tetrahedron' || effectiveIconStyle === 'cube' ? (
        <MinimalNodeIcon {...iconProps} iconStyle={effectiveIconStyle} />
      ) : Icon ? (
        <Icon {...iconProps} />
      ) : (
        <DefaultIcon {...iconProps} />
      )}

      {settings?.showSparkles !== false && burst && diffState === 'added' && (
        // @ts-ignore
        <Sparkles count={45} speed={1.2} opacity={0.9} color='#34d399' size={2.5} scale={8} noise={1.2} />
      )}

      {settings?.showSparkles !== false && selected && (
        // @ts-ignore
        <Sparkles
          count={45}
          speed={1.3}
          opacity={0.9}
          color={settings?.accentColor ?? '#38bdf8'}
          size={2.5}
          scale={9}
          noise={1.2}
        />
      )}

      {settings?.showSparkles !== false && hovered && (
        // @ts-ignore
        <Sparkles count={40} speed={1} opacity={0.8} color='white' size={2} scale={10} noise={1} />
      )}
    </group>
  );
}

export const NodeAtom = memo(NodeAtomComponent);
export default NodeAtom;
