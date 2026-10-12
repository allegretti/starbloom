import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function StyledIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/styled-components.svg' />;
}

export default StyledIcon;
