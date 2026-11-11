export interface ColorTheme {
  primary: string;
  textBackground: string;
  hoverPrimary?: string;
  hoverTextBackground?: string;
  connection?: string;
}

export interface IconAnimationConfig {
  hoverScale?: number;
  clickScale?: number;
  duration?: number;
}

import { ThreeEvent } from '@react-three/fiber';

export interface IconComponentProps {
  theme: ColorTheme;
  position?: [number, number, number];
  scale?: number;
  onClick?: (event?: ThreeEvent<MouseEvent>) => void;
  animation?: IconAnimationConfig;
  hovered?: boolean;
  diffState?: 'added' | 'removed' | 'modified' | 'unchanged';
  selected?: boolean;
  iconStyle?: 'sandwich' | 'extrude' | 'flat' | 'wireframe' | 'tetrahedron' | 'cube';
  lodLevel?: 0 | 1 | 2;
}

export interface NodeAtomProps {
  nodeId?: string;
  label: string;
  theme?: ColorTheme;
  position?: [number, number, number];
  scale?: number;
  onClickHandler?: (event?: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (event?: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (event?: ThreeEvent<PointerEvent>) => void;
  onNodeClick?: (nodeId: string, event?: ThreeEvent<MouseEvent>) => void;
  onNodePointerOver?: (nodeId: string, event?: ThreeEvent<PointerEvent>) => void;
  onNodePointerOut?: (nodeId: string, event?: ThreeEvent<PointerEvent>) => void;
  primaryColor?: string;
  textBgColor?: string;
  kind?: 'dep' | 'devDep' | 'group' | 'config' | 'folder' | 'file';
  Icon?: React.FC<IconComponentProps>;
  /** Small secondary icon rendered at the top-right of each label plate */
  BadgeIcon?: React.FC<IconComponentProps>;
  badgeScale?: number;
  diffState?: 'added' | 'removed' | 'modified' | 'unchanged';
  /** Diff transition: play the mount (scale/fade in) animation. */
  entering?: boolean;
  /** Diff transition: play the unmount (scale/fade out) animation. */
  exiting?: boolean;
  /** Selected node in 3D scene (focused by camera). */
  selected?: boolean;
  iconStyle?: 'sandwich' | 'extrude' | 'flat' | 'wireframe' | 'tetrahedron' | 'cube';
  /**
   * Effective detail budget, resolved by the scene (large-graph mode may lower
   * it). Falls back to the user settings when omitted, e.g. outside `<Tree>`.
   */
  lodMode?: 'off' | 'balanced' | 'aggressive';
  virtualizeLabels?: boolean;
}

export type LogoComponent = React.FC<IconComponentProps>;

export interface LogoPosition {
  label: string;
  position: [number, number, number];
  scale?: number;
}

export interface IconMaterialConfig {
  primary?: {
    color: string;
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
  };
  secondary?: {
    color: string;
    roughness?: number;
    metalness?: number;
  };
  accent?: {
    color: string;
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
  };
  plate?: {
    color: string;
    roughness?: number;
    metalness?: number;
  };
}
