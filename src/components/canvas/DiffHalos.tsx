import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { prefersReducedMotion } from '@/lib/motion';

/** Hard cap: a diff bigger than this only labels the first 256 nodes. */
const MAX_DIFF_INSTANCES = 256;

/**
 * Group nodes scale up to ~2.5; letting the halo follow that makes huge rings
 * that swallow the whole tree, so the scale is dampened.
 */
const MAX_HALO_SCALE = 1.6;
const CORE_RADIUS = 4.6;
const OUTER_RADIUS = 5.4;
const noopRaycast = () => {};

interface DiffHalosProps {
  ids: string[];
  color: string;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  pulse?: boolean;
  opacity?: number;
}

/**
 * Instanced ring + soft outer ring around the nodes of one diff side.
 *
 * Two draw calls regardless of how many nodes are highlighted. The rings lie in
 * the XZ plane (an "orbit"), so they need no per-frame billboarding. An additive
 * sphere was tried first and rejected: as a translucent volume it tinted every
 * label behind it.
 */
export function DiffHalos({ ids, color, positions, scales, isFrozen, pulse = false, opacity }: DiffHalosProps) {
  const coreRef = useRef<THREE.InstancedMesh>(null);
  const outerRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const dirtyRef = useRef(true);

  const ringGeometry = useMemo(() => new THREE.RingGeometry(0.84, 1, 64), []);

  const baseOpacity = opacity ?? 0.9;

  const coreMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [color, baseOpacity],
  );

  // Same geometry, wider scale + additive blending: reads as a glow without
  // covering (and tinting) whatever sits behind the node.
  const outerMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: baseOpacity * 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [color, baseOpacity],
  );

  useEffect(
    () => () => {
      ringGeometry.dispose();
    },
    [ringGeometry],
  );

  useEffect(
    () => () => {
      coreMaterial.dispose();
      outerMaterial.dispose();
    },
    [coreMaterial, outerMaterial],
  );

  // Highlights change on step boundaries, not per frame.
  dirtyRef.current = true;

  useFrame(({ clock }) => {
    if (isFrozen() && !dirtyRef.current && !pulse) return;

    const core = coreRef.current;
    const outer = outerRef.current;
    if (!core || !outer) return;

    const time = clock.getElapsedTime();
    const shouldPulse = pulse && !prefersReducedMotion();

    const scalePulse = shouldPulse ? 1 + Math.sin(time * 3.2) * 0.08 : 1;
    const outerScalePulse = shouldPulse ? 1 + Math.sin(time * 2.8) * 0.12 : 1;

    if (shouldPulse) {
      const opacityMod = Math.sin(time * 3.2) * 0.08;
      coreMaterial.opacity = THREE.MathUtils.clamp(baseOpacity + opacityMod, 0.1, 1);
      outerMaterial.opacity = THREE.MathUtils.clamp(baseOpacity * 0.2 + opacityMod * 1.5, 0.02, 0.5);
    }

    const visible = ids.length > MAX_DIFF_INSTANCES ? ids.slice(0, MAX_DIFF_INSTANCES) : ids;
    let count = 0;

    for (const id of visible) {
      const pos = positions.get(id);
      if (!pos) continue;

      const nodeScale = Math.min(scales.get(id) ?? 1, MAX_HALO_SCALE);

      dummy.position.copy(pos);
      dummy.rotation.set(-Math.PI / 2, 0, 0);

      dummy.scale.setScalar(CORE_RADIUS * nodeScale * scalePulse);
      dummy.updateMatrix();
      core.setMatrixAt(count, dummy.matrix);

      dummy.scale.setScalar(OUTER_RADIUS * nodeScale * outerScalePulse);
      dummy.updateMatrix();
      outer.setMatrixAt(count, dummy.matrix);

      count += 1;
    }

    core.count = count;
    outer.count = count;
    core.instanceMatrix.needsUpdate = true;
    outer.instanceMatrix.needsUpdate = true;

    dirtyRef.current = isFrozen() && !pulse;
  });

  return (
    <>
      <instancedMesh
        ref={coreRef}
        args={[ringGeometry, coreMaterial, MAX_DIFF_INSTANCES]}
        frustumCulled={false}
        renderOrder={2}
        raycast={noopRaycast}
      />
      <instancedMesh
        ref={outerRef}
        args={[ringGeometry, outerMaterial, MAX_DIFF_INSTANCES]}
        frustumCulled={false}
        renderOrder={1}
        raycast={noopRaycast}
      />
    </>
  );
}

export default DiffHalos;
