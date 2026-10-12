import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function JavaScriptIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/javascript.svg' />;
}

export default JavaScriptIcon;
