import * as THREE from 'three';
import { ReactNode } from 'react';

export interface ColorTheme {
  primary: string;
  textBackground: string;
  hoverPrimary?: string;
  hoverTextBackground?: string;
  connection?: string;
}

export interface NodeAtomProps {
  label: string;
  theme?: ColorTheme;
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
  primaryColor?: string;
  textBgColor?: string;
}

export interface LogoComponentProps {
  position?: [number, number, number];
  scale?: number;
  onClickHandler: () => void;
}

export type LogoComponent = React.FC<LogoComponentProps>;

export interface LogoPosition {
  label: string;
  position: [number, number, number];
  scale?: number;
}