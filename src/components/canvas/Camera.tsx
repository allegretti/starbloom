import { PerspectiveCamera } from '@react-three/drei';

export default function Camera({ ...props }: any) {
  return (
    <PerspectiveCamera
      makeDefault
      position={[0, 0, 25]}
      {...props}
    />
  );
}