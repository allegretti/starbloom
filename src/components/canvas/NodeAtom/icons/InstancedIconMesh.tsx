import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { IconStyle } from '@/context/SettingsContext';
import { svgIconCacheKey, type SvgIconMeta } from './iconMeta';
import { getIconRotation, setIconRotation } from './iconRotation';
import { geometryCache, type SvgGeometryLayer } from './SvgIcon';
import { buildIconParts, loadIconLayers } from './instancing';

export interface InstancedOcclusion {
  enabled: boolean;
  distance: number;
  /** Tree group scale and Y offset, to rebuild world-space positions. */
  scale: number;
  y: number;
}

export interface InstancedIconMeshProps {
  /** Icon descriptor (SVG path + variant) shared by every instance. */
  meta: SvgIconMeta;
  /** Node ids that share this icon. Instance order is stable per render. */
  ids: string[];
  /** Live node positions (owned by the force layout). */
  positions: Map<string, THREE.Vector3>;
  /** Per-node scale from the size calculation. */
  scales: Map<string, number>;
  color: string;
  iconStyle: IconStyle;
  highQuality: boolean;
  /** Global icon scale setting (nested inside the node scale). */
  iconScale?: number;
  /** 0 = full icon, 1 = single-sided front face, 2 = billboarded 2D impostor. */
  lodLevel?: 0 | 1 | 2;
  /** Mirrors `settings.rotateOrbitals`. */
  rotate?: boolean;
  hoveredId?: string | null;
  selectedId?: string | null;
  /** Mirrors `settings.occlusionCulling`; keeps culled atoms' icons hidden. */
  occlusion?: InstancedOcclusion;
  /** Node → parent map, used to reproduce the face-parent yaw of `PhysicsNode`. */
  parents?: Map<string, string>;
}

const HOVER_SCALE = 1.12;
const IDLE_SPEED_Y = 0.1;
const IDLE_SPEED_X = 0.05;
const ACTIVE_SPEED_Y = 0.3;
const ACTIVE_SPEED_X = 0.15;

/** Shared constants (module level to avoid per-frame allocations). */
const THREE_VEC_ZERO = new THREE.Vector3(0, 0, 0);
const THREE_QUAT_IDENTITY = new THREE.Quaternion();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Draws every node that shares an icon with a handful of `InstancedMesh`es
 * instead of one mesh per node. Transforms are written to the GPU from refs
 * every frame — never through React state.
 *
 * Visuals mirror `SvgIcon`: same layers, materials, backing, rotation speeds
 * and hover/selection scale. Nodes that are entering, exiting or taking part in
 * a diff keep the regular per-node path, so their choreography is untouched.
 */
export function InstancedIconMesh({
  meta,
  ids,
  positions,
  scales,
  color,
  iconStyle,
  highQuality,
  iconScale = 1,
  lodLevel = 0,
  rotate = true,
  hoveredId = null,
  selectedId = null,
  occlusion,
  parents,
}: InstancedIconMeshProps) {
  const cacheKey = svgIconCacheKey(meta);
  const [layers, setLayers] = useState<SvgGeometryLayer[]>(() => geometryCache.get(cacheKey) ?? []);

  useEffect(() => {
    if (layers.length > 0) return;
    let cancelled = false;
    loadIconLayers(meta).then((loaded) => {
      if (!cancelled && loaded.length > 0) setLayers(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [meta, layers.length]);

  const parts = useMemo(
    () => buildIconParts(meta, { layers, themeColor: color, iconStyle, highQuality, lodLevel }),
    [meta, layers, color, iconStyle, highQuality, lodLevel],
  );

  const meshesRef = useRef<Array<THREE.InstancedMesh | null>>([]);
  const scratch = useRef({
    matrix: new THREE.Matrix4(),
    part: new THREE.Matrix4(),
    scale: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    iconQuaternion: new THREE.Quaternion(),
    yawQuaternion: new THREE.Quaternion(),
    euler: new THREE.Euler(),
    angles: new Map<string, { x: number; y: number }>(),
    hoverScales: new Map<string, number>(),
    yaws: new Map<string, number>(),
    prevMatrices: new Float32Array(0),
    syncedCount: 0,
  });

  // Keep the instance buffer as a dynamic buffer: physics and icon rotation can
  // change every frame.
  useEffect(() => {
    scratch.current.syncedCount = 0;
    for (const mesh of meshesRef.current) {
      if (mesh) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
  }, [parts, ids]);

  useFrame(({ camera }, delta) => {
    if (parts.length === 0 || ids.length === 0) return;

    const { matrix, part, scale, quaternion, iconQuaternion, yawQuaternion, euler, angles, hoverScales, yaws } =
      scratch.current;
    const neededLen = ids.length * 16;
    if (scratch.current.prevMatrices.length < neededLen) {
      scratch.current.prevMatrices = new Float32Array(neededLen);
      scratch.current.syncedCount = 0;
    }
    const prevMatrices = scratch.current.prevMatrices;
    const forceFullSync = scratch.current.syncedCount !== ids.length;
    let anyDirty = false;

    const billboard = lodLevel === 2;
    // Mirrors SvgIcon: rotation only advances at full detail, and the 2D
    // impostor has no hover scaling (it is a billboarded sprite).
    const canRotate = rotate && lodLevel === 0;
    const canHoverScale = lodLevel !== 2;
    const cullLimit = occlusion?.enabled && occlusion.distance > 0 ? occlusion.distance : 0;

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!;
      const position = positions.get(id);

      let culled = false;
      if (position && cullLimit > 0 && occlusion && id !== selectedId) {
        // Same world-space math as Tree's occlusion pass, which hides the
        // atom group. Without this the instanced icon would stay visible.
        const treeScale = occlusion.scale;
        const dx = camera.position.x - position.x * treeScale;
        const dy = camera.position.y - (occlusion.y + position.y * treeScale);
        const dz = camera.position.z - position.z * treeScale;
        culled = dx * dx + dy * dy + dz * dz > cullLimit * cullLimit;
      }

      if (!position || culled) {
        scale.set(0, 0, 0);
        matrix.compose(THREE_VEC_ZERO, THREE_QUAT_IDENTITY, scale);
      } else {
        const active = id === hoveredId || id === selectedId;
        let angle = angles.get(id);
        if (!angle) {
          // Continue from the angle the per-node icon was frozen/written at,
          // so the hand-off from SvgIcon is invisible.
          const saved = getIconRotation(id);
          angle = saved ? { x: saved.x, y: saved.y } : { x: 0, y: 0 };
          angles.set(id, angle);
        }
        if (canRotate) {
          angle.y += delta * (active ? ACTIVE_SPEED_Y : IDLE_SPEED_Y);
          angle.x += delta * (active ? ACTIVE_SPEED_X : IDLE_SPEED_X);
          // Keep the shared state fresh in case the node returns to the
          // per-node path (diff playback, re-mount).
          setIconRotation(id, angle.x, angle.y);
        }

        let hoverScale = hoverScales.get(id) ?? 1;
        const targetHover = canHoverScale && active ? HOVER_SCALE : 1;
        if (Math.abs(hoverScale - targetHover) > 0.001) {
          hoverScale = THREE.MathUtils.lerp(hoverScale, targetHover, Math.min(delta * 12, 1));
          hoverScales.set(id, hoverScale);
        } else if (hoverScale !== targetHover) {
          hoverScale = targetHover;
          hoverScales.set(id, hoverScale);
        }

        const baseScale = (scales.get(id) ?? 1) * iconScale * hoverScale;
        if (iconStyle === 'flat') {
          scale.set(baseScale, baseScale, baseScale * 0.08);
        } else {
          scale.setScalar(baseScale);
        }

        if (billboard) {
          quaternion.copy(camera.quaternion);
        } else {
          // PhysicsNode turns each atom to face its parent. Reproduce that yaw
          // (same smoothing used by Tree) so the icon keeps its world facing.
          const parentId = parents?.get(id);
          const parentPosition = parentId ? positions.get(parentId) : undefined;
          let yaw = yaws.get(id);
          if (yaw === undefined) {
            yaw = parentPosition ? Math.atan2(position.x - parentPosition.x, position.z - parentPosition.z) : 0;
            yaws.set(id, yaw);
          } else if (parentPosition) {
            const targetYaw = Math.atan2(position.x - parentPosition.x, position.z - parentPosition.z);
            let diffAngle = targetYaw - yaw;
            diffAngle = Math.atan2(Math.sin(diffAngle), Math.cos(diffAngle));
            if (Math.abs(diffAngle) > 1e-5) {
              yaw += diffAngle * 0.08;
              yaws.set(id, yaw);
            }
          }

          euler.set(angle.x, angle.y, 0, 'XYZ');
          iconQuaternion.setFromEuler(euler);
          yawQuaternion.setFromAxisAngle(Y_AXIS, yaw);
          quaternion.multiplyQuaternions(yawQuaternion, iconQuaternion);
        }

        matrix.compose(position, quaternion, scale);
      }

      const offset = i * 16;
      const me = matrix.elements;
      let changed = forceFullSync;
      if (!changed) {
        for (let k = 0; k < 16; k++) {
          if (me[k] !== prevMatrices[offset + k]) {
            changed = true;
            break;
          }
        }
      }

      if (changed) {
        prevMatrices.set(me, offset);
        anyDirty = true;
        for (let p = 0; p < parts.length; p++) {
          const mesh = meshesRef.current[p];
          if (!mesh) continue;
          part.multiplyMatrices(matrix, parts[p]!.base);
          mesh.setMatrixAt(i, part);
        }
      }
    }

    scratch.current.syncedCount = ids.length;
    if (anyDirty) {
      for (let p = 0; p < parts.length; p++) {
        const mesh = meshesRef.current[p];
        if (mesh) mesh.instanceMatrix.needsUpdate = true;
      }
    }
  });

  if (parts.length === 0 || ids.length === 0) return null;

  return (
    <group name='instanced-icon-group'>
      {parts.map((iconPart, index) => (
        <instancedMesh
          key={index}
          ref={(mesh) => {
            meshesRef.current[index] = mesh;
          }}
          args={[iconPart.geometry, iconPart.material, ids.length]}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

export default InstancedIconMesh;
