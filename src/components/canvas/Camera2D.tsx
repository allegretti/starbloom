import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { OrthographicCamera } from '@react-three/drei';

export interface Camera2DProps {
  zoom?: number;
  position?: [number, number, number];
}

/**
 * Camera2D component for 2D orthographic visualization (Gource top-down planar style).
 * Renders Drei's OrthographicCamera with makeDefault enabled.
 * OrbitControls in Scene.tsx handles pan/zoom with rotation locked when in 2D mode.
 */
export default function Camera2D({ zoom = 20, position = [0, 0, 25] }: Camera2DProps) {
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const initialZoomRef = useRef(zoom);

  useEffect(() => {
    if (cameraRef.current && zoom !== initialZoomRef.current) {
      initialZoomRef.current = zoom;
      cameraRef.current.zoom = zoom;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [zoom]);

  return (
    <OrthographicCamera
      ref={cameraRef}
      makeDefault
      position={position}
      zoom={initialZoomRef.current}
      near={-250}
      far={1000}
    />
  );
}
