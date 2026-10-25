import React from 'react';
import { ToolbarBar, ToolbarLeft } from './GitToolbar.style';
import { GlobalNav } from './AppHeader';
import { GitMenu, GitMenuProps } from './GitMenu';

export { GitMenu };
export type { GitMenuProps };

export interface GitToolbarProps extends GitMenuProps {}

export function GitToolbar({ branches, status, offline }: GitToolbarProps = {}) {
  return (
    <ToolbarBar
      role='toolbar'
      aria-label='Navigation and git repository toolbar'
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <ToolbarLeft>
        <GlobalNav />
      </ToolbarLeft>
    </ToolbarBar>
  );
}

export default GitToolbar;
