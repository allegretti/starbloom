import { Text } from '@react-three/drei';
import { useMemo, useRef, useEffect, useState, ReactNode } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

interface PlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
  /**
   * Target opacity (0-1), read every frame so the plate can fade in/out without
   * triggering React re-renders. Omit to keep the plate fully opaque.
   */
  opacityRef?: React.MutableRefObject<number>;
  /**
   * Additional 0-1 multiplier used by the diff enter/exit animation. Kept
   * separate from `opacityRef` so the camera-side visibility logic stays
   * independent from the transition progress.
   */
  fadeRef?: React.MutableRefObject<number>;
  /** Label colour, used to tint diffed nodes without repainting the plate. */
  textColor?: string;
  /**
   * Secondary icon drawn at the top-right corner of the label. It lives in the
   * billboard group, so it faces the camera and is only shown while this plate
   * is the visible one.
   */
  badge?: ReactNode;
  /**
   * Small offset towards the camera along the billboard normal (+Z).
   * Moves the text plate slightly in front of orbital rings and halos,
   * while perspective scale compensation keeps its visual size constant.
   */
  cameraOffset?: number;
  /** Click handler to select the node when clicking on billboard or text */
  onClick?: (event: ThreeEvent<MouseEvent>) => void;
  /** Pointer over handler for hover state */
  onPointerOver?: (event: ThreeEvent<PointerEvent>) => void;
  /** Pointer out handler for hover state */
  onPointerOut?: (event: ThreeEvent<PointerEvent>) => void;
  /** When true, omits pointer raycast handlers on plate meshes so only the atom hitbox is raycasted */
  disableRaycast?: boolean;
}

/** Label box width for a given text length (also used to place the badge). */
export const plateWidth = (label?: string): number => 0.5 * (label?.length ?? 0) + 0.5;
const PLATE_HEIGHT = 1.25;
/** A badge is visible once its plate is more than half faded in. */
const BADGE_VISIBLE_OPACITY = 0.5;

/**
 * Default forward offset towards the camera along the billboard normal (+Z).
 * Moves the text plate away from the atom center and in front of orbital rings/halos,
 * preventing clipping with halos when viewing the node from steep or inclined angles.
 */
export const DEFAULT_PLATE_CAMERA_OFFSET = 1.5;

/**
 * Render order layers:
 * Halos use renderOrder 1 (outer) and 2 (core).
 * To ensure billboard text plates are never occluded by halos and always render on top,
 * we assign plate elements higher render orders: box (10), text (11), badge (12).
 */
export const PLATE_BOX_RENDER_ORDER = 10;
export const PLATE_TEXT_RENDER_ORDER = 11;
export const PLATE_BADGE_RENDER_ORDER = 12;

/**
 * Calculates the exact perspective scale reduction factor needed so that an object
 * shifted towards the camera by `offset` preserves its apparent visual size on screen.
 *
 * Perspective projection formula:
 * Apparent angular size is proportional to (Scale / Distance).
 * When shifted towards the camera by `offset`:
 *   Distance' = Distance - offset
 * To keep apparent size constant:
 *   Scale' / (Distance - offset) = Scale / Distance
 *   Scale' = Scale * (Distance - offset) / Distance = Scale * (1 - offset / Distance)
 */
export function computePerspectiveCompensatedScale(distance: number, offset: number): number {
  if (!Number.isFinite(distance) || distance <= offset || distance <= 0) {
    return 1;
  }
  return (distance - offset) / distance;
}

/** troika's Text mesh exposes `fillOpacity`, applied from its material uniform. */
type TroikaTextMesh = THREE.Mesh & { fillOpacity: number };

/**
 * Shared objects and unit box geometry for billboard and perspective compensation calculations.
 * Using shared instances avoids per-plate VBO and per-frame object allocations.
 */
const sharedPlateBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
const sharedParentQuat = new THREE.Quaternion();
const sharedInvParentQuat = new THREE.Quaternion();
const sharedParentPos = new THREE.Vector3();
const sharedCamPos = new THREE.Vector3();
const noopRaycast = () => {};
const defaultMeshRaycast = THREE.Mesh.prototype.raycast;

export default function Plate({
  material,
  label = '',
  position = [0, 0, 0],
  opacityRef,
  fadeRef,
  textColor,
  badge,
  cameraOffset = DEFAULT_PLATE_CAMERA_OFFSET,
  onClick,
  onPointerOver,
  onPointerOut,
  disableRaycast = false,
}: PlateProps) {
  const textRef = useRef<TroikaTextMesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);
  const billboardRef = useRef<THREE.Group>(null);
  const contentRef = useRef<THREE.Group>(null);
  const badgeRef = useRef<THREE.Group>(null);
  // Last opacity we actually pushed to the GPU; -1 forces a first-frame apply.
  const appliedOpacityRef = useRef<number>(-1);

  // Lazily mount Troika <Text> only once this plate has non-zero opacity.
  // Back plates start at opacity 0 and remain at 0 unless the camera orbits behind the node,
  // avoiding 50% of Troika SDF text layout & shader allocations during tree assembly.
  const initialVisible = (opacityRef ? opacityRef.current : 1) * (fadeRef ? fadeRef.current : 1) > 0.001;
  const [textMounted, setTextMounted] = useState<boolean>(initialVisible);
  const textMountedRef = useRef<boolean>(initialVisible);

  // Plate materials are cached and shared by every node with the same theme, so
  // writing `opacity` on the shared instance would fade unrelated atoms too. A
  // diffing node gets its own clone (bounded: only nodes taking part in a diff)
  // and copies the colour back each frame so hover keeps working.
  const fading = fadeRef !== undefined;
  const boxMaterial = useMemo(() => (fading ? material.clone() : material), [material, fading]);
  useEffect(
    () => () => {
      if (fading) boxMaterial.dispose();
    },
    [boxMaterial, fading],
  );

  useFrame(({ camera }) => {
    // Read the live opacity and push it to the GPU only when it changed.
    const visibility = opacityRef ? opacityRef.current : 1;
    const fade = fadeRef ? fadeRef.current : 1;
    const opacity = visibility * fade;
    const visible = opacity > 0.001;

    if (visible && !textMountedRef.current) {
      textMountedRef.current = true;
      setTextMounted(true);
      // Force opacity sync on next frame once <Text> ref attaches
      appliedOpacityRef.current = -1;
    }

    // The clone is private, so mirror the shared material's hover colour when visible.
    if (fading && visible) {
      (boxMaterial as THREE.MeshStandardMaterial).color.copy((material as THREE.MeshStandardMaterial).color);
    }

    const text = textRef.current;
    if (Math.abs(opacity - appliedOpacityRef.current) > 0.0005 || (visible && text && !text.visible)) {
      appliedOpacityRef.current = opacity;

      const box = boxRef.current;
      if (box) {
        box.visible = visible;
        box.raycast = visible ? defaultMeshRaycast : noopRaycast;
        box.renderOrder = PLATE_BOX_RENDER_ORDER;
        const boxMat = box.material as THREE.Material;
        boxMat.transparent = true;
        // Transparent billboards must not write depth or they flicker as the
        // camera moves (planes fight each other in the depth buffer).
        // depthTest is disabled so 3D icons, halos, and geometry never occlude or clip text plates.
        boxMat.depthWrite = false;
        boxMat.depthTest = false;
        boxMat.opacity = opacity;
      }

      // Materials of the badge icon are shared, so toggle visibility instead of
      // fading: it follows the plate crossfade at its midpoint.
      if (badgeRef.current) {
        badgeRef.current.visible = opacity > BADGE_VISIBLE_OPACITY;
        badgeRef.current.renderOrder = PLATE_BADGE_RENDER_ORDER;
      }

      if (text) {
        text.visible = visible;
        text.raycast = visible ? defaultMeshRaycast : noopRaycast;
        text.renderOrder = PLATE_TEXT_RENDER_ORDER;
        // troika reads `fillOpacity` on every render (onBeforeRender) and feeds
        // it to the fill alpha uniform, so no text.sync()/re-layout is needed.
        text.fillOpacity = opacity;
        const textMaterial = text.material as THREE.Material;
        textMaterial.transparent = true;
        textMaterial.depthWrite = false;
        textMaterial.depthTest = false;
        textMaterial.opacity = opacity;
      }
    }

    // Skip all matrix, quaternion, and distance math when the plate is completely hidden.
    if (!visible) return;

    // Face the camera in world space, compensating for parent rotation
    const billboard = billboardRef.current;
    if (!billboard) return;
    const parent = billboard.parent;
    if (parent) {
      parent.getWorldQuaternion(sharedParentQuat);
      sharedInvParentQuat.copy(sharedParentQuat).invert();
      billboard.quaternion.copy(sharedInvParentQuat).multiply(camera.quaternion);
    } else {
      billboard.quaternion.copy(camera.quaternion);
    }

    // In perspective projection, an object shifted closer to the camera by cameraOffset
    // appears larger by factor D / (D - cameraOffset).
    // To ensure the plate does not visually grow, scale it down by (D - cameraOffset) / D.
    if (contentRef.current) {
      const isOrtho =
        'isOrthographicCamera' in camera && Boolean((camera as THREE.OrthographicCamera).isOrthographicCamera);

      let scaleFactor = 1;
      if (!isOrtho && cameraOffset > 0) {
        if (parent?.matrixWorld) {
          sharedParentPos.setFromMatrixPosition(parent.matrixWorld);
        } else if (parent?.position) {
          sharedParentPos.copy(parent.position);
        } else {
          sharedParentPos.setFromMatrixPosition(billboard.matrixWorld);
        }

        if (camera.matrixWorld) {
          sharedCamPos.setFromMatrixPosition(camera.matrixWorld);
        } else if (camera.position) {
          sharedCamPos.copy(camera.position);
        }

        const dist = sharedCamPos.distanceTo(sharedParentPos);
        scaleFactor = computePerspectiveCompensatedScale(dist, cameraOffset);
      }

      contentRef.current.scale.setScalar(scaleFactor);
    }
  });

  const width = plateWidth(label);

  return (
    <group position={position}>
      <group ref={billboardRef}>
        <group ref={contentRef} position={[0, 0, cameraOffset]}>
          {textMounted && (
            <Text
              ref={textRef}
              color={textColor ?? 'white'}
              anchorX='center'
              anchorY='middle'
              renderOrder={PLATE_TEXT_RENDER_ORDER}
              onClick={disableRaycast ? undefined : onClick}
              onPointerOver={disableRaycast ? undefined : onPointerOver}
              onPointerOut={disableRaycast ? undefined : onPointerOut}>
              {label}
            </Text>
          )}
          <mesh
            ref={boxRef}
            geometry={sharedPlateBoxGeometry}
            scale={[width, PLATE_HEIGHT, 0.25]}
            position={[0, 0, -0.25]}
            material={boxMaterial}
            renderOrder={PLATE_BOX_RENDER_ORDER}
            onClick={disableRaycast ? undefined : onClick}
            onPointerOver={disableRaycast ? undefined : onPointerOver}
            onPointerOut={disableRaycast ? undefined : onPointerOut}
          />
          {badge && (
            <group
              ref={badgeRef}
              position={[width / 2, PLATE_HEIGHT / 2, 0.3]}
              visible={false}
              renderOrder={PLATE_BADGE_RENDER_ORDER}>
              {badge}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
