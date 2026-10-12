import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function TypeScriptIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/typescript.svg' variant='sandwichSquare' />;
}

export default TypeScriptIcon;
