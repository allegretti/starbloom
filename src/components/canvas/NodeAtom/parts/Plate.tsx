import { Text, Box } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PlateProps {
  material: THREE.Material;
  label: string;
  position?: [number, number, number];
  opacity?: number;
}

const parentQuat = new THREE.Quaternion();

export default function Plate({ material, label, position = [0, 0, 0], opacity = 1 }: PlateProps) {
  const textRef = useRef<THREE.Mesh | null>(null);
  const boxRef = useRef<THREE.Mesh | null>(null);
  const billboardRef = useRef<THREE.Group>(null);

  const invParentQuat = useMemo(() => new THREE.Quaternion(), []);

  useFrame(({ camera }) => {
    // Sync text material opacity
    if (textRef.current && textRef.current.material instanceof THREE.Material) {
      textRef.current.material.opacity = opacity;
      textRef.current.material.needsUpdate = true;
    }
    // Sync box material opacity
    if (boxRef.current && boxRef.current.material instanceof THREE.Material) {
      boxRef.current.material.opacity = opacity;
      boxRef.current.material.needsUpdate = true;
    }

    // Face the camera in world space, compensating for parent rotation
    // (drei's Billboard copies camera.quaternion as a LOCAL quaternion,
    // which breaks when PhysicsNode rotates its group).
    const billboard = billboardRef.current;
    if (!billboard) return;
    const parent = billboard.parent;
    if (parent) {
      parent.getWorldQuaternion(parentQuat);
      invParentQuat.copy(parentQuat).invert();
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
