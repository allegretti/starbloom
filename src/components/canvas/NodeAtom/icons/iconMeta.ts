import type { FC } from 'react';
import type { IconComponentProps } from '../types';
import type { SvgVariant } from './SvgIcon';

/**
 * Metadata that lets the renderer rebuild an `SvgIcon` outside of React.
 *
 * Icons created through `createSvgIcon` (and the hand-written wrappers, which
 * register themselves in `icons/index.ts`) carry this descriptor so `Tree` can
 * group repeated icons and draw them with `InstancedMesh` instead of one mesh
 * per node. Custom, non-SVG icons simply do not have metadata and keep the
 * regular per-node path.
 */
export interface SvgIconMeta {
  svgPath: string;
  variant: SvgVariant;
  shapeGap: number;
}

const svgIconMeta = new WeakMap<FC<IconComponentProps>, SvgIconMeta>();

export function attachSvgIconMeta<T extends FC<IconComponentProps>>(component: T, meta: SvgIconMeta): T {
  svgIconMeta.set(component, meta);
  return component;
}

export function getSvgIconMeta(component: FC<IconComponentProps> | undefined | null): SvgIconMeta | null {
  if (!component) return null;
  return svgIconMeta.get(component) ?? null;
}

export function svgIconCacheKey(meta: SvgIconMeta): string {
  return `${meta.svgPath}|${meta.shapeGap}`;
}
