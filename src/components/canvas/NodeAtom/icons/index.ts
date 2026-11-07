import { FC } from 'react';
import { IconComponentProps } from '../types';
import PackageJsonIcon from './PackageJsonIcon';
import CrateStackIcon from './CrateStackIcon';
import ScriptsIcon from './ScriptsIcon';
import ScriptIcon from './ScriptIcon';
import ReactAtomIcon from './ReactAtomIcon';
import DefaultIcon from './DefaultIcon';
import TypeScriptIcon from './TypeScriptIcon';
import JavaScriptIcon from './JavaScriptIcon';
import EslintIcon from './EslintIcon';
import PrettierIcon from './PrettierIcon';
import JestIcon from './JestIcon';
import NextIcon from './NextIcon';
import ThreeIcon from './ThreeIcon';
import StyledIcon from './StyledIcon';
import GearIcon from './GearIcon';
import RootIcon from './RootIcon';
import FolderIcon from './FolderIcon';
import MinimalNodeIcon from './MinimalNodeIcon';
import { createSvgIcon } from './SvgIcon';
import { TECH_CATALOG } from '@/config/techCatalog';

export {
  PackageJsonIcon,
  CrateStackIcon,
  ScriptsIcon,
  ScriptIcon,
  ReactAtomIcon,
  DefaultIcon,
  TypeScriptIcon,
  JavaScriptIcon,
  EslintIcon,
  PrettierIcon,
  JestIcon,
  NextIcon,
  ThreeIcon,
  StyledIcon,
  GearIcon,
  RootIcon,
  FolderIcon,
  MinimalNodeIcon,
  createSvgIcon,
};
export { default as IconBase } from './IconBase';
export { default as SvgIcon } from './SvgIcon';

export const iconRegistry: Record<string, FC<IconComponentProps>> = {
  'package.json': PackageJsonIcon,
  deps: CrateStackIcon,
  devDeps: CrateStackIcon,
  scripts: ScriptsIcon,
  script: ScriptIcon,
  react: ReactAtomIcon,
  typescript: TypeScriptIcon,
  javascript: JavaScriptIcon,
  eslint: EslintIcon,
  prettier: PrettierIcon,
  jest: JestIcon,
  next: NextIcon,
  three: ThreeIcon,
  styled: StyledIcon,
  configs: GearIcon,
  root: RootIcon,
  folder: FolderIcon,
};

// Dynamically register all technology catalog icons that provide an SVG asset
for (const [key, tech] of Object.entries(TECH_CATALOG)) {
  if (tech.svgPath && !iconRegistry[key]) {
    iconRegistry[key] = createSvgIcon(tech.svgPath, tech.variant);
  }
}
