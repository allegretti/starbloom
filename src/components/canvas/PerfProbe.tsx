import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';

export interface StarBloomPerfSnapshot {
  /** Draw calls issued by the previous frame. */
  calls: number;
  triangles: number;
  points: number;
  lines: number;
  /** Regular meshes in the scene (plates, icons, halos…). */
  meshes: number;
  instancedMeshes: number;
  /** Total instances across every InstancedMesh. */
  instances: number;
  /** Instanced icon groups (one group = one icon key/color/style). */
  iconGroups: number;
  /** Icon instances drawn by those groups. */
  iconInstances: number;
  /** Atoms currently mounted (`physics-node:*` groups). */
  nodes: number;
  frames: number;
  at: number;
}

declare global {
  interface Window {
    __starbloomPerf?: StarBloomPerfSnapshot;
  }
}

/**
 * Local-only diagnostic probe, enabled with `?perf=1`.
 *
 * Writes a snapshot of `gl.info.render` plus scene-mesh counts to
 * `window.__starbloomPerf` every 30 frames so a headless browser can read real draw
 * calls. It never runs (and adds no work) without the query flag, and it never
 * leaves the machine.
 */
export function PerfProbe() {
  const { gl, scene } = useThree();
  const enabledRef = useRef(false);
  const framesRef = useRef(0);

  useEffect(() => {
    enabledRef.current = new URLSearchParams(window.location.search).has('perf');
  }, []);

  useFrame(() => {
    if (!enabledRef.current) return;
    framesRef.current += 1;
    if (framesRef.current % 30 !== 0) return;

    let meshes = 0;
    let instancedMeshes = 0;
    let instances = 0;
    let nodes = 0;
    let iconGroups = 0;
    let iconInstances = 0;

    scene.traverse((object) => {
      if (object.name.startsWith('physics-node:')) nodes += 1;
      if (object.name === 'instanced-icon-group') iconGroups += 1;
      const mesh = object as THREE.Mesh & { isInstancedMesh?: boolean; count?: number };
      if (!mesh.isMesh) return;
      meshes += 1;
      if (mesh.isInstancedMesh) {
        instancedMeshes += 1;
        instances += mesh.count ?? 0;
        if (object.parent?.name === 'instanced-icon-group') iconInstances += mesh.count ?? 0;
      }
    });

    const render = gl.info.render;
    window.__starbloomPerf = {
      calls: render.calls,
      triangles: render.triangles,
      points: render.points,
      lines: render.lines,
      meshes,
      instancedMeshes,
      instances,
      iconGroups,
      iconInstances,
      nodes,
      frames: framesRef.current,
      at: Date.now(),
    };
  });

  return null;
}

export default PerfProbe;
