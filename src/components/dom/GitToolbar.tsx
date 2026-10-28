import React from 'react';
import { ToolbarBar, ToolbarLeft } from './GitToolbar.style';
import { GlobalNav } from './AppHeader';
import { GitMenu, GitMenuProps } from './GitMenu';
import { useTranslation } from '@/i18n/I18nContext';

export { GitMenu };
export type { GitMenuProps };

export interface GitToolbarProps extends GitMenuProps {}

export function GitToolbar({ branches, status, offline }: GitToolbarProps = {}) {
  const { t } = useTranslation();

  return (
    <ToolbarBar
      role='toolbar'
      aria-label={t('header.toolbarAria')}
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
