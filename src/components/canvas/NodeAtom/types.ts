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
  /**
   * Stable per-node key used to keep icon rotation continuous when the tree
   * hands a node over from `SvgIcon` to `InstancedIconMesh`.
   */
  rotationKey?: string;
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
  /** Whether pointer hover and click selection are enabled on this atom (disabled in timeline). */
  interactive?: boolean;
  iconStyle?: 'sandwich' | 'extrude' | 'flat' | 'wireframe' | 'tetrahedron' | 'cube';
  /**
   * The parent `<Tree>` already draws this node's icon through an
   * `InstancedMesh`; the atom must not mount its own icon meshes.
   */
  instancedIcon?: boolean;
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
