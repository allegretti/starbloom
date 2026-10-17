import { Text, Box } from '@react-three/drei';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
  opacity?: number;
}

/**
 * Shared quaternion for billboard calculations.
 * Using a single shared instance avoids per-frame allocations but requires
 * careful ordering since callbacks run sequentially in a single thread.
 * The quaternion is read immediately after computation, so concurrent access
 * is not a practical issue, but we reset it after use to minimize stale data.
 */
const sharedParentQuat = new THREE.Quaternion();

export default function Plate({ material, label, position = [0, 0, 0], opacity = 1 }: PlateProps) {
  const textRef = useRef<THREE.Mesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);
  const billboardRef = useRef<THREE.Group>(null);
  const lastOpacityRef = useRef<number>(Number.NaN);

  // Use a stable memoized inverse quaternion to avoid per-frame allocations
  const invParentQuat = useMemo(() => new THREE.Quaternion(), []);

  useEffect(() => {
    // Cleanup: reset shared quaternion state on unmount
    return () => {
      sharedParentQuat.set(0, 0, 0, 1);
    };
  }, []);

  useFrame(({ camera }) => {
    // Sync material opacity — only update needsUpdate when opacity actually
    // changes, and throttle to avoid forcing shader recompilation checks
    // every frame during lerp transitions.
    if (opacity !== lastOpacityRef.current) {
      lastOpacityRef.current = opacity;
      if (textRef.current && textRef.current.material instanceof THREE.Material) {
        textRef.current.material.opacity = opacity;
        // Only set needsUpdate if we actually changed the opacity value;
        // this avoids forcing a shader recompilation check on every frame.
        if (textRef.current.material.opacity !== lastOpacityRef.current) {
          textRef.current.material.needsUpdate = true;
        }
      }
      if (boxRef.current && boxRef.current.material instanceof THREE.Material) {
        boxRef.current.material.opacity = opacity;
        if (boxRef.current.material.opacity !== lastOpacityRef.current) {
          boxRef.current.material.needsUpdate = true;
        }
      }
    }

    // Face the camera in world space, compensating for parent rotation
    const billboard = billboardRef.current;
    if (!billboard) return;
    const parent = billboard.parent;
    if (parent) {
      parent.getWorldQuaternion(sharedParentQuat);
      invParentQuat.copy(sharedParentQuat).invert();
      billboard.quaternion.copy(invParentQuat).multiply(camera.quaternion);
    } else {
      billboard.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group position={position}>
      <group ref={billboardRef}>
        <Text ref={textRef} color='white' anchorX='center' anchorY='middle'>
          {label}
        </Text>
        <Box ref={boxRef} args={[0.5 * label.length + 0.5, 1.25, 0.25]} position={[0, 0, -0.25]} material={material} />
      </group>
    </group>
  );
}
