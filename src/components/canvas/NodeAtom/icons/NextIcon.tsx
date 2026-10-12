import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function NextIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/nextjs.svg' variant='sandwich' />;
}

export default NextIcon;
