import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@react-three/drei';

/**
 * Camera2D component for 2D orthographic visualization.
 * Renders an OrthographicCamera within a React Three Fiber canvas.
 *
 * The camera is placed inside a <mesh> to attach it to the R3F scene.
 * OrbitControls is configured for pan/zoom only (rotate disabled).
 */
export default function Camera2D({ zoom = 20, minZoom = 5, maxZoom = 100 }: any) {
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.zoom = zoom;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [zoom]);

  return (
    <group>
      <orthographicCamera ref={cameraRef} args={[-zoom, zoom, zoom, -zoom, minZoom, maxZoom]} />
      <OrbitControls enableRotate={false} enablePan={true} enableZoom={true} makeDefault />
    </group>
  );
}
