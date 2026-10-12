import { SvgIcon } from './SvgIcon';
import { IconComponentProps } from '../types';

export function FolderIcon(props: IconComponentProps) {
  return <SvgIcon {...props} svgPath='/logos/folder.svg' variant='default' />;
}

export default FolderIcon;
