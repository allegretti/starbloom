import { PerspectiveCamera } from '@react-three/drei';
import { PerspectiveCameraProps } from '@react-three/fiber';

export const DEFAULT_CAMERA_DISTANCE = 25;
export const DEFAULT_CAMERA_ELEVATION_DEG = 10;
export const DEFAULT_CAMERA_ELEVATION_RAD = (DEFAULT_CAMERA_ELEVATION_DEG * Math.PI) / 180;
export const DEFAULT_CAMERA_POSITION: [number, number, number] = [
  0,
  Number((DEFAULT_CAMERA_DISTANCE * Math.sin(DEFAULT_CAMERA_ELEVATION_RAD)).toFixed(3)),
  Number((DEFAULT_CAMERA_DISTANCE * Math.cos(DEFAULT_CAMERA_ELEVATION_RAD)).toFixed(3)),
];

/**
 * Camera wrapper component.
 * Sets up a default perspective camera at distance 25 elevated ~10 degrees above
 * the horizontal plane looking at the origin so horizontal halos remain visible.
 * Uses Drei's PerspectiveCamera with makeDefault for automatic camera management.
 *
 * @component
 * @param {PerspectiveCameraProps} props - Additional props passed to PerspectiveCamera
 * @returns {JSX.Element} Configured PerspectiveCamera
 */
export default function Camera({ ...props }: PerspectiveCameraProps) {
  return <PerspectiveCamera makeDefault position={DEFAULT_CAMERA_POSITION} {...props} />;
}
