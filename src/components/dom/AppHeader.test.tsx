import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AppHeader, { GlobalNav } from './AppHeader';
import pkg from '../../../package.json';

// Mock Next.js router
const mockUseRouter = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => mockUseRouter(),
}));

describe('AppHeader', () => {
  it('renders version badge on the left, brand name, and search button', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });

    render(<AppHeader />);

    expect(screen.getByText(`v${pkg.version}`)).toBeDefined();
    expect(screen.getByText('Star')).toBeDefined();
    expect(screen.getByText('Bloom')).toBeDefined();
    expect(screen.getByTestId('header-search-button')).toBeDefined();
  });

  it('renders search trigger button and dispatches starbloom:openspotlight on click', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });
    const openSpotlightSpy = vi.fn();
    window.addEventListener('starbloom:openspotlight', openSpotlightSpy);

    render(<AppHeader />);

    const searchBtn = screen.getByTestId('header-search-button');
    expect(searchBtn).toBeDefined();

    searchBtn.click();
    expect(openSpotlightSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('starbloom:openspotlight', openSpotlightSpy);
  });

  it('toggles /settings route on global Cmd+, / Ctrl+, shortcut', () => {
    const pushSpy = vi.fn();
    mockUseRouter.mockReturnValue({ pathname: '/timeline', push: pushSpy });

    const { rerender } = render(<AppHeader />);

    fireEvent.keyDown(window, { key: ',', metaKey: true });
    expect(pushSpy).toHaveBeenCalledWith('/settings');

    // Pressing Cmd+, while already on /settings returns to previous non-settings route (/timeline)
    mockUseRouter.mockReturnValue({ pathname: '/settings', push: pushSpy });
    rerender(<AppHeader />);

    fireEvent.keyDown(window, { key: ',', ctrlKey: true });
    expect(pushSpy).toHaveBeenCalledWith('/timeline');
  });
});

describe('GlobalNav navigation', () => {
  it('renders navigation links with active state on / (Project)', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });

    render(<GlobalNav />);

    expect(screen.getByText('Project')).toBeDefined();
    expect(screen.getByText('Timeline')).toBeDefined();
    expect(screen.getByText('Video')).toBeDefined();
    expect(screen.getByText('Diagnostics')).toBeDefined();
    expect(screen.getByText('Settings')).toBeDefined();

    const projectLink = screen.getByText('Project').closest('a');
    expect(projectLink?.getAttribute('aria-current')).toBe('page');

    const timelineLink = screen.getByText('Timeline').closest('a');
    expect(timelineLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Timeline as active on /timeline route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/timeline' });

    render(<GlobalNav />);

    const timelineLink = screen.getByText('Timeline').closest('a');
    expect(timelineLink?.getAttribute('aria-current')).toBe('page');

    const projectLink = screen.getByText('Project').closest('a');
    expect(projectLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Video as active on /video route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/video' });

    render(<GlobalNav />);

    const videoLink = screen.getByText('Video').closest('a');
    expect(videoLink?.getAttribute('aria-current')).toBe('page');

    const projectLink = screen.getByText('Project').closest('a');
    expect(projectLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Diagnostics as active on /diagnostics route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/diagnostics' });

    render(<GlobalNav />);

    const diagLink = screen.getByText('Diagnostics').closest('a');
    expect(diagLink?.getAttribute('aria-current')).toBe('page');

    const projectLink = screen.getByText('Project').closest('a');
    expect(projectLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Settings as active on /settings route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/settings' });

    render(<GlobalNav />);

    const settingsLink = screen.getByText('Settings').closest('a');
    expect(settingsLink?.getAttribute('aria-current')).toBe('page');
  });

  it('disables Timeline and Video links when project is not a git repository', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });
    render(<GlobalNav />);

    fireEvent(window, new CustomEvent('starbloom:gitstatus', { detail: { isGit: false } }));

    const disabledTimeline = screen.getByTitle('Timeline requires a Git repository');
    expect(disabledTimeline).toBeDefined();
    expect(disabledTimeline.getAttribute('aria-disabled')).toBe('true');

    const disabledVideo = screen.getByTitle('Video export requires a Git repository');
    expect(disabledVideo).toBeDefined();
    expect(disabledVideo.getAttribute('aria-disabled')).toBe('true');
  });

  it('renders external Docs and Buy me a coffee links in GlobalNav', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });
    render(<GlobalNav />);

    const docsLink = screen.getByText('Docs').closest('a');
    expect(docsLink?.getAttribute('href')).toBe('https://allegretti.github.io/starbloom/#/docs/introduction');
    expect(docsLink?.getAttribute('target')).toBe('_blank');
    expect(docsLink?.getAttribute('rel')).toBe('noopener noreferrer');

    const coffeeLink = screen.getByLabelText('Buy me a coffee');
    expect(coffeeLink.getAttribute('href')).toBe('https://buymeacoffee.com/allegretti');
    expect(coffeeLink.getAttribute('target')).toBe('_blank');
    expect(coffeeLink.getAttribute('rel')).toBe('noopener noreferrer');
  });
});
