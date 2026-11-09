import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function JestIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/jest.svg' variant='sandwichRounded' />;
}

export default JestIcon;
