import * as THREE from 'three';
import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ArchitectureLink } from '@/lib/architectureMesh';

export interface ArchitectureMeshProps {
  links: ArchitectureLink[];
  positions: Map<string, THREE.Vector3>;
  isFrozen: () => boolean;
  selectedNodeId?: string | null;
  enabled?: boolean;
  intensity?: number;
  syncKey?: number;
}

const SEGMENTS_PER_LINK = 4;
const VERTICES_PER_LINK = SEGMENTS_PER_LINK * 2; // 8 vertices per arc

// Colors
const COLOR_INTERNAL = new THREE.Color('#c084fc'); // cyber amethyst
const COLOR_EXTERNAL = new THREE.Color('#2dd4bf'); // neon teal
const COLOR_OUTBOUND = new THREE.Color('#38bdf8'); // electric cyan (imports)
const COLOR_INBOUND = new THREE.Color('#fbbf24'); // golden amber (dependents)

// Scratch objects
const scratchStart = new THREE.Vector3();
const scratchEnd = new THREE.Vector3();
const scratchCurrent = new THREE.Vector3();
const scratchNext = new THREE.Vector3();
const noopRaycast = () => {};

export function ArchitectureMesh({
  links,
  positions,
  isFrozen,
  selectedNodeId,
  enabled = true,
  intensity = 0.25,
  syncKey = 0,
}: ArchitectureMeshProps) {
  const lineSegmentsRef = useRef<THREE.LineSegments>(null);
  const geometryRef = useRef<THREE.BufferGeometry>(null);
  const positionBufferRef = useRef<Float32Array | null>(null);
  const colorBufferRef = useRef<Float32Array | null>(null);
  const syncedPositionsRef = useRef(false);

  // Active links that have valid positions for both source and target
  const activeLinks = useMemo(() => {
    if (!enabled || links.length === 0) return [];
    return links.filter((link) => positions.has(link.source) && positions.has(link.target));
  }, [links, positions, enabled]);

  // Pre-allocate buffers when active links count changes
  const totalVertices = activeLinks.length * VERTICES_PER_LINK;
  useEffect(() => {
    if (totalVertices === 0) {
      positionBufferRef.current = null;
      colorBufferRef.current = null;
      return;
    }

    const posArray = new Float32Array(totalVertices * 3);
    const colArray = new Float32Array(totalVertices * 3);
    positionBufferRef.current = posArray;
    colorBufferRef.current = colArray;

    const geo = geometryRef.current;
    if (geo) {
      geo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colArray, 3));
      if (geo.attributes['position']) geo.attributes['position'].needsUpdate = true;
      if (geo.attributes['color']) geo.attributes['color'].needsUpdate = true;
    }
    syncedPositionsRef.current = false;
  }, [totalVertices, activeLinks, syncKey]);

  // Update vertex colors whenever selectedNodeId or intensity changes
  useEffect(() => {
    const colArray = colorBufferRef.current;
    if (!colArray || activeLinks.length === 0) return;

    let colOffset = 0;
    const baseAlpha = Math.max(0.04, intensity);

    for (let i = 0; i < activeLinks.length; i++) {
      const link = activeLinks[i];
      if (!link) continue;

      const isOutbound = selectedNodeId ? link.source === selectedNodeId : false;
      const isInbound = selectedNodeId ? link.target === selectedNodeId : false;

      let r: number, g: number, b: number;
      if (selectedNodeId) {
        if (isOutbound) {
          r = COLOR_OUTBOUND.r * 1.0;
          g = COLOR_OUTBOUND.g * 1.0;
          b = COLOR_OUTBOUND.b * 1.0;
        } else if (isInbound) {
          r = COLOR_INBOUND.r * 1.0;
          g = COLOR_INBOUND.g * 1.0;
          b = COLOR_INBOUND.b * 1.0;
        } else {
          // Dim non-connected links
          const dimFactor = 0.03 * baseAlpha;
          const baseColor = link.kind === 'external' ? COLOR_EXTERNAL : COLOR_INTERNAL;
          r = baseColor.r * dimFactor;
          g = baseColor.g * dimFactor;
          b = baseColor.b * dimFactor;
        }
      } else {
        const baseColor = link.kind === 'external' ? COLOR_EXTERNAL : COLOR_INTERNAL;
        r = baseColor.r * baseAlpha;
        g = baseColor.g * baseAlpha;
        b = baseColor.b * baseAlpha;
      }

      for (let v = 0; v < VERTICES_PER_LINK; v++) {
        colArray[colOffset] = r;
        colArray[colOffset + 1] = g;
        colArray[colOffset + 2] = b;
        colOffset += 3;
      }
    }

    const geo = geometryRef.current;
    const colorAttr = geo?.attributes['color'];
    if (colorAttr) {
      colorAttr.needsUpdate = true;
    }
  }, [activeLinks, selectedNodeId, intensity]);

  // Per-frame position sync (gated by physics freeze)
  useFrame(() => {
    if (!enabled || activeLinks.length === 0) return;

    // Skip if layout is frozen and positions were already populated
    if (isFrozen() && syncedPositionsRef.current) return;

    const posArray = positionBufferRef.current;
    if (!posArray) return;

    let posOffset = 0;

    for (let i = 0; i < activeLinks.length; i++) {
      const link = activeLinks[i];
      if (!link) continue;

      const p1 = positions.get(link.source);
      const p2 = positions.get(link.target);
      if (!p1 || !p2) continue;

      scratchStart.copy(p1);
      scratchEnd.copy(p2);

      const dist = scratchStart.distanceTo(scratchEnd);
      const arcElevation = Math.min(2.8, dist * 0.1);

      for (let s = 0; s < SEGMENTS_PER_LINK; s++) {
        const t1 = s / SEGMENTS_PER_LINK;
        const t2 = (s + 1) / SEGMENTS_PER_LINK;

        // Start of segment
        scratchCurrent.lerpVectors(scratchStart, scratchEnd, t1);
        scratchCurrent.y += Math.sin(t1 * Math.PI) * arcElevation;

        // End of segment
        scratchNext.lerpVectors(scratchStart, scratchEnd, t2);
        scratchNext.y += Math.sin(t2 * Math.PI) * arcElevation;

        posArray[posOffset] = scratchCurrent.x;
        posArray[posOffset + 1] = scratchCurrent.y;
        posArray[posOffset + 2] = scratchCurrent.z;

        posArray[posOffset + 3] = scratchNext.x;
        posArray[posOffset + 4] = scratchNext.y;
        posArray[posOffset + 5] = scratchNext.z;

        posOffset += 6;
      }
    }

    const geo = geometryRef.current;
    const posAttr = geo?.attributes['position'];
    if (geo && posAttr) {
      posAttr.needsUpdate = true;
      geo.computeBoundingSphere();
    }
    syncedPositionsRef.current = true;
  });

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    const geo = geometryRef.current;
    return () => {
      geo?.dispose();
    };
  }, [totalVertices, enabled, activeLinks.length]);

  if (!enabled || activeLinks.length === 0) return null;

  return (
    <lineSegments ref={lineSegmentsRef} material={material} frustumCulled={false} raycast={noopRaycast}>
      <bufferGeometry key={totalVertices} ref={geometryRef} />
    </lineSegments>
  );
}
