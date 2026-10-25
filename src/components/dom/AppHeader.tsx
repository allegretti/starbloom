import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  HeaderBar,
  HeaderLeft,
  HeaderCenter,
  HeaderRight,
  Brand,
  BrandName,
  NavContainer,
  NavItem,
  ActivePip,
  SearchTriggerButton,
  VersionBadge,
} from './AppHeader.style';
import { NodeGroveLogo } from './NodeGroveLogo';
import { ProjectIcon, TimelineIcon, SettingsIcon } from './NavIcons';
import { GitMenu, GitMenuProps } from './GitMenu';

export interface NavLinkConfig {
  path: string;
  label: string;
  Icon: (props: { size?: number; className?: string }) => JSX.Element;
}

export const NAV_LINKS: NavLinkConfig[] = [
  { path: '/', label: 'Project', Icon: ProjectIcon },
  { path: '/timeline', label: 'Timeline', Icon: TimelineIcon },
  { path: '/settings', label: 'Settings', Icon: SettingsIcon },
];

/**
 * Reusable horizontal navigation tabs component, rendered in the secondary HUD bar.
 */
export function GlobalNav() {
  let currentPath = '/';
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const router = useRouter();
    currentPath = router?.pathname || '/';
  } catch {
    currentPath = '/';
  }

  return (
    <NavContainer aria-label='Global navigation'>
      {NAV_LINKS.map(({ path, label, Icon }) => {
        const isActive = currentPath === path;
        return (
          <Link key={path} href={path} passHref legacyBehavior>
            <NavItem $active={isActive} aria-current={isActive ? 'page' : undefined}>
              <Icon size={14} />
              <span>{label}</span>
              {isActive && <ActivePip />}
            </NavItem>
          </Link>
        );
      })}
    </NavContainer>
  );
}

export interface AppHeaderProps {
  gitProps?: GitMenuProps;
}

/**
 * Clean, modern top header: Version and Brand on the left, wide spotlight search in the center,
 * and Git repository controls combobox on the right.
 */
export function AppHeader({ gitProps }: AppHeaderProps = {}) {
  return (
    <HeaderBar role='banner' onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <HeaderLeft>
        <VersionBadge title='Node Grove version'>v0.2.29</VersionBadge>
        <Link href='/' passHref legacyBehavior>
          <Brand aria-label='Node Grove home'>
            <NodeGroveLogo size={22} />
            <BrandName>node grove</BrandName>
          </Brand>
        </Link>
      </HeaderLeft>

      <HeaderCenter>
        <SearchTriggerButton
          type='button'
          onClick={() => window.dispatchEvent(new CustomEvent('grove:openspotlight'))}
          title='Search nodes, scripts, configs (Shortcut: ⌘K)'
          aria-label='Search nodes, scripts, configs'
          data-testid='header-search-button'
        >
          <div className='search-left'>
            <svg
              width='14'
              height='14'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.2'
              strokeLinecap='round'
              strokeLinejoin='round'
              aria-hidden='true'
            >
              <circle cx='11' cy='11' r='8' />
              <line x1='21' y1='21' x2='16.65' y2='16.65' />
            </svg>
            <span className='search-text-full'>Search nodes, packages, scripts...</span>
          </div>
          <kbd>⌘K</kbd>
        </SearchTriggerButton>
      </HeaderCenter>

      <HeaderRight>
        <GitMenu {...gitProps} />
      </HeaderRight>
    </HeaderBar>
  );
}

export default AppHeader;
