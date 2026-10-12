import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function ThreeIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/threejs.svg' variant='cross' />;
}

export default ThreeIcon;
