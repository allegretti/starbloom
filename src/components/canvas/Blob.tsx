import { useState } from 'react';
import { useRouter } from 'next/router';
import { useCursor, MeshDistortMaterial } from '@react-three/drei';
import { MeshProps } from '@react-three/fiber';

interface BlobProps extends MeshProps {
  route: string;
}

export default function Blob({ route, ...props }: BlobProps) {
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  return (
    <mesh
      onClick={() => router.push(route)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      {...props}>
      <sphereGeometry args={[1, 64, 64]} />
      <MeshDistortMaterial roughness={0} color={hovered ? 'hotpink' : '#1fb2f5'} />
    </mesh>
  );
}
