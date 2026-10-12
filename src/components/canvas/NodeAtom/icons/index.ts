import { FC } from 'react';
import { IconComponentProps } from '../types';
import PackageJsonIcon from './PackageJsonIcon';
import ReactAtomIcon from './ReactAtomIcon';
import DefaultIcon from './DefaultIcon';

export { PackageJsonIcon, ReactAtomIcon, DefaultIcon };
export { default as IconBase } from './IconBase';

export const iconRegistry: Record<string, FC<IconComponentProps>> = {
  'package.json': PackageJsonIcon,
  react: ReactAtomIcon,
};
