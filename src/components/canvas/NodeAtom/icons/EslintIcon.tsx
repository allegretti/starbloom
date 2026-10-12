import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function EslintIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/eslint.svg' variant='sandwichHex' />;
}

export default EslintIcon;
