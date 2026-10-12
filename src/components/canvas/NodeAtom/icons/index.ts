import { FC } from 'react';
import { IconComponentProps } from '../types';
import PackageJsonIcon from './PackageJsonIcon';
import CrateStackIcon from './CrateStackIcon';
import ScriptsIcon from './ScriptsIcon';
import ScriptIcon from './ScriptIcon';
import ReactAtomIcon from './ReactAtomIcon';
import DefaultIcon from './DefaultIcon';

export { PackageJsonIcon, CrateStackIcon, ScriptsIcon, ScriptIcon, ReactAtomIcon, DefaultIcon };
export { default as IconBase } from './IconBase';

export const iconRegistry: Record<string, FC<IconComponentProps>> = {
  'package.json': PackageJsonIcon,
  deps: CrateStackIcon,
  devDeps: CrateStackIcon,
  scripts: ScriptsIcon,
  script: ScriptIcon,
  react: ReactAtomIcon,
};
