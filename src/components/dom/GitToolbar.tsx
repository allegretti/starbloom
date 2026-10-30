import React from 'react';
import { GlobalNav } from './AppHeader';
import { GitMenu, GitMenuProps } from './GitMenu';
import { useTranslation } from '@/i18n/I18nContext';

export { GitMenu };
export type { GitMenuProps };

export interface GitToolbarProps extends GitMenuProps {}

export function GitToolbar({ branches, status, offline }: GitToolbarProps = {}) {
  const { t } = useTranslation();

  return (
    <div
      role='toolbar'
      aria-label={t('header.toolbarAria')}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className='pointer-events-none fixed left-0 right-0 top-[54px] z-[90] flex h-[42px] items-center justify-between gap-3 bg-transparent px-4'
    >
      <div className='pointer-events-auto flex items-center gap-[0.45rem] overflow-x-auto rounded-full border border-white/10 bg-[var(--grove-bg,rgba(13,17,28,0.82))] p-[3px_8px] shadow-[0_4px_20px_-2px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.04)] [backdrop-filter:blur(var(--grove-glass-blur,14px))] [-webkit-backdrop-filter:blur(var(--grove-glass-blur,14px))] transition-all hover:border-white/[0.16] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
        <GlobalNav />
      </div>
    </div>
  );
}

export default GitToolbar;
