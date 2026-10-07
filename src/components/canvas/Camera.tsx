import { PerspectiveCamera } from '@react-three/drei';
import { PerspectiveCameraProps } from '@react-three/fiber';

/**
 * Camera wrapper component.
 * Sets up a default perspective camera positioned at [0, 0, 25] looking at origin.
 * Uses Drei's PerspectiveCamera with makeDefault for automatic camera management.
 * 
 * @component
 * @param {PerspectiveCameraProps} props - Additional props passed to PerspectiveCamera
 * @returns {JSX.Element} Configured PerspectiveCamera
 * 
 * @example
 * ```tsx
 * <Camera position={[0, 0, 30]} fov={60} />
 * ```
 */
export default function Camera({ ...props }: PerspectiveCameraProps) {
  return (
    <PerspectiveCamera
      makeDefault
      position={[0, 0, 25]}
      {...props}
    />
  );
}