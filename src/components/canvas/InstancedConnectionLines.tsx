import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ForceLink } from './NodeAtom/useForceLayout';

export interface InstancedConnectionLinesProps {
  links: ForceLink[];
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  addedSet: Set<string>;
  modifiedSet: Set<string>;
  selectedId: string | null;
  lineWidth?: number;
  lineColor?: string;
  lineOpacity?: number;
  syncKey?: number;
}

const sharedCylinderGeometry = new THREE.CylinderGeometry(0.025, 0.025, 1, 8, 1, true);
const scratchDirection = new THREE.Vector3();
const scratchMidPoint = new THREE.Vector3();
const scratchUp = new THREE.Vector3(0, 1, 0);
const scratchQuaternion = new THREE.Quaternion();
const scratchScale = new THREE.Vector3();
const scratchMatrix = new THREE.Matrix4();
const scratchColor = new THREE.Color();
const addedColor = new THREE.Color('#34d399');
const modifiedColor = new THREE.Color('#fbbf24');
const noopRaycast = () => {};

export const InstancedConnectionLines = memo(function InstancedConnectionLines({
  links,
  positions,
  isFrozen,
  addedSet,
  modifiedSet,
  selectedId,
  lineWidth = 0.025,
  lineColor = '#ffffff',
  lineOpacity = 0.35,
  syncKey = 0,
}: InstancedConnectionLinesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const syncedRef = useRef(false);

  // Power-of-two capacity bucketing avoids reallocating WebGL instance buffers on every progressive batch
  const capacity = useMemo(() => {
    if (links.length <= 0) return 0;
    return Math.max(128, Math.pow(2, Math.ceil(Math.log2(links.length))));
  }, [links.length]);

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: lineOpacity,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    material.opacity = lineOpacity;
    material.needsUpdate = true;
  }, [material, lineOpacity]);

  useEffect(
    () => () => {
      material.dispose();
    },
    [material],
  );

  // Whenever links, selection, diff sets, line styling, or layout settle version change, force a one-frame sync even if physics is frozen
  useEffect(() => {
    syncedRef.current = false;
  }, [links, addedSet, modifiedSet, selectedId, lineWidth, lineColor, capacity, syncKey]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh || links.length === 0) return;

    if (isFrozen() && syncedRef.current) return;

    mesh.count = links.length;
    const baseScale = lineWidth / 0.025;
    scratchColor.set(lineColor);

    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      const source = positions.get(link.source);
      const target = positions.get(link.target);

      if (!source || !target) {
        scratchScale.set(0, 0, 0);
        scratchMatrix.compose(scratchMidPoint, scratchQuaternion, scratchScale);
        mesh.setMatrixAt(i, scratchMatrix);
        continue;
      }

      scratchDirection.subVectors(target, source);
      const distance = scratchDirection.length();
      scratchMidPoint.addVectors(source, target).multiplyScalar(0.5);

      if (distance > 0.0001) {
        scratchDirection.multiplyScalar(1 / distance);
        scratchQuaternion.setFromUnitVectors(scratchUp, scratchDirection);
      } else {
        scratchQuaternion.identity();
      }

      const isAdded = addedSet.has(link.target);
      const isModified = !isAdded && modifiedSet.has(link.target);
      const isParentLink = selectedId !== null && link.target === selectedId;

      let radialScale = baseScale;
      if (isParentLink) {
        radialScale = baseScale * 2;
      } else if (isAdded || isModified) {
        radialScale = Math.max(baseScale, 2);
      }

      scratchScale.set(radialScale, distance, radialScale);
      scratchMatrix.compose(scratchMidPoint, scratchQuaternion, scratchScale);
      mesh.setMatrixAt(i, scratchMatrix);

      if (isAdded) {
        mesh.setColorAt(i, addedColor);
      } else if (isModified) {
        mesh.setColorAt(i, modifiedColor);
      } else {
        mesh.setColorAt(i, scratchColor);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    syncedRef.current = true;
  });

  if (capacity === 0) return null;

  return (
    <instancedMesh
      key={capacity}
      ref={meshRef}
      args={[sharedCylinderGeometry, material, capacity]}
      frustumCulled={false}
      raycast={noopRaycast}
    />
  );
});

export default InstancedConnectionLines;
