import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  HeaderBar,
  Brand,
  BrandName,
  NavContainer,
  NavItem,
  ActivePip,
  HeaderRight,
  SearchTriggerButton,
  VersionBadge,
} from './AppHeader.style';
import { NodeGroveLogo } from './NodeGroveLogo';
import { ExploreIcon, TimelineIcon, SettingsIcon } from './NavIcons';

interface NavLinkConfig {
  path: string;
  label: string;
  Icon: (props: { size?: number; className?: string }) => JSX.Element;
}

const NAV_LINKS: NavLinkConfig[] = [
  { path: '/', label: 'Explore', Icon: ExploreIcon },
  { path: '/timeline', label: 'Timeline', Icon: TimelineIcon },
  { path: '/settings', label: 'Settings', Icon: SettingsIcon },
];

/**
 * Clean, modern top header: Brand on the left, global navigation in the center,
 * and version/status on the right.
 */
export function AppHeader() {
  const router = useRouter();
  const currentPath = router.pathname;

  return (
    <HeaderBar role='banner' onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <Link href='/' passHref legacyBehavior>
        <Brand aria-label='Node Grove home'>
          <NodeGroveLogo size={22} />
          <BrandName>node grove</BrandName>
        </Brand>
      </Link>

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

      <HeaderRight>
        <SearchTriggerButton
          type='button'
          onClick={() => window.dispatchEvent(new CustomEvent('grove:openspotlight'))}
          title='Search nodes, scripts, configs (Shortcut: ⌘K)'
          aria-label='Search nodes, scripts, configs'
          data-testid='header-search-button'
        >
          <svg
            width='12'
            height='12'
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
          <span>Search</span>
          <kbd>⌘K</kbd>
        </SearchTriggerButton>
        <VersionBadge title='Node Grove version'>v0.2.26</VersionBadge>
      </HeaderRight>
    </HeaderBar>
  );
}

export default AppHeader;
