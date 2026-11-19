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

interface TimedHaloEntry {
  age: number;
  lastPos: THREE.Vector3;
  hasPos: boolean;
  lastScale: number;
}

export interface DiffHaloLifespan {
  holdSeconds: number;
  fadeSeconds: number;
}

interface DiffHalosProps {
  ids: string[];
  color: string;
  positions: Map<string, THREE.Vector3>;
  scales: Map<string, number>;
  isFrozen: () => boolean;
  pulse?: boolean;
  opacity?: number;
  /** Optional real-time lifespan (timeline mode): hold at full opacity then fade out independently per node. */
  timedLifespan?: DiffHaloLifespan;
}

function attachInstanceOpacityShader(material: THREE.MeshBasicMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float instanceOpacity;\nvarying float vInstanceOpacity;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceOpacity = instanceOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceOpacity;')
      .replace('#include <dithering_fragment>', 'gl_FragColor.a *= vInstanceOpacity;\n#include <dithering_fragment>');
  };
  material.customProgramCacheKey = () => 'diff-halos-instance-opacity';
}

/**
 * Instanced ring + soft outer ring around the nodes of one diff side.
 *
 * Two draw calls regardless of how many nodes are highlighted. The rings lie in
 * the XZ plane (an "orbit"), so they need no per-frame billboarding. An additive
 * sphere was tried first and rejected: as a translucent volume it tinted every
 * label behind it.
 */
export function DiffHalos({
  ids,
  color,
  positions,
  scales,
  isFrozen,
  pulse = false,
  opacity,
  timedLifespan,
}: DiffHalosProps) {
  const coreRef = useRef<THREE.InstancedMesh>(null);
  const outerRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const dirtyRef = useRef(true);
  const timedMapRef = useRef<Map<string, TimedHaloEntry>>(new Map());
  const useTimed = Boolean(timedLifespan);

  const { ringGeometry, opacityAttr, opacityArray } = useMemo(() => {
    const geo = new THREE.RingGeometry(0.84, 1, 64);
    const arr = new Float32Array(MAX_DIFF_INSTANCES);
    arr.fill(1);
    const attr = new THREE.InstancedBufferAttribute(arr, 1);
    geo.setAttribute('instanceOpacity', attr);
    return { ringGeometry: geo, opacityAttr: attr, opacityArray: arr };
  }, []);

  const baseOpacity = opacity ?? 0.9;

  const coreMaterial = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: baseOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    if (useTimed) attachInstanceOpacityShader(mat);
    return mat;
  }, [color, baseOpacity, useTimed]);

  // Same geometry, wider scale + additive blending: reads as a glow without
  // covering (and tinting) whatever sits behind the node.
  const outerMaterial = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: baseOpacity * 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    if (useTimed) attachInstanceOpacityShader(mat);
    return mat;
  }, [color, baseOpacity, useTimed]);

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

  // Sync incoming commit/diff ids into the independent timed halo pool
  useEffect(() => {
    if (!timedLifespan) {
      timedMapRef.current.clear();
      return;
    }
    const map = timedMapRef.current;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!;
      const livePos = positions.get(id);
      const liveScale = Math.min(scales.get(id) ?? 1, MAX_HALO_SCALE);
      const existing = map.get(id);
      if (existing) {
        existing.age = 0;
        if (livePos) {
          existing.lastPos.copy(livePos);
          existing.hasPos = true;
        }
        existing.lastScale = liveScale;
      } else {
        map.set(id, {
          age: 0,
          lastPos: livePos ? livePos.clone() : new THREE.Vector3(),
          hasPos: Boolean(livePos),
          lastScale: liveScale,
        });
      }
    }
    // Enforce cap by dropping oldest entries if needed
    while (map.size > MAX_DIFF_INSTANCES) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }, [ids, positions, scales, timedLifespan]);

  // Highlights change on step boundaries, not per frame.
  dirtyRef.current = true;

  useFrame(({ clock }, delta) => {
    const timedMap = timedMapRef.current;
    const hasTimedActive = Boolean(timedLifespan && timedMap.size > 0);
    const hasActiveStatic = !timedLifespan && ids.length > 0;
    if (
      !hasTimedActive &&
      !dirtyRef.current &&
      (isFrozen() || Boolean(timedLifespan)) &&
      (!pulse || !hasActiveStatic)
    ) {
      return;
    }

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

    let count = 0;

    if (timedLifespan) {
      const dt = Math.min(delta, 0.05);
      const holdS = Math.max(0, timedLifespan.holdSeconds);
      const fadeS = Math.max(0.01, timedLifespan.fadeSeconds);
      const totalS = holdS + fadeS;

      timedMap.forEach((entry, id) => {
        entry.age += dt;
        if (entry.age >= totalS) {
          timedMap.delete(id);
          return;
        }
        if (count >= MAX_DIFF_INSTANCES) return;

        const livePos = positions.get(id);
        if (livePos) {
          entry.lastPos.copy(livePos);
          entry.hasPos = true;
          entry.lastScale = Math.min(scales.get(id) ?? 1, MAX_HALO_SCALE);
        }
        if (!entry.hasPos) return;

        const fadeFactor = entry.age <= holdS ? 1 : Math.max(0, 1 - (entry.age - holdS) / fadeS);
        opacityArray[count] = fadeFactor;

        dummy.position.copy(entry.lastPos);
        dummy.rotation.set(-Math.PI / 2, 0, 0);

        dummy.scale.setScalar(CORE_RADIUS * entry.lastScale * scalePulse);
        dummy.updateMatrix();
        core.setMatrixAt(count, dummy.matrix);

        dummy.scale.setScalar(OUTER_RADIUS * entry.lastScale * outerScalePulse);
        dummy.updateMatrix();
        outer.setMatrixAt(count, dummy.matrix);

        count += 1;
      });
      opacityAttr.needsUpdate = true;
    } else {
      const visible = ids.length > MAX_DIFF_INSTANCES ? ids.slice(0, MAX_DIFF_INSTANCES) : ids;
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
    }

    core.count = count;
    outer.count = count;
    core.instanceMatrix.needsUpdate = true;
    outer.instanceMatrix.needsUpdate = true;

    dirtyRef.current = false;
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
