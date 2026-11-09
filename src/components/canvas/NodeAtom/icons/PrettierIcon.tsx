import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function PrettierIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/prettier.svg' variant='sandwichRounded' />;
}

export default PrettierIcon;
