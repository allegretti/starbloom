import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AppHeader from './AppHeader';

// Mock Next.js router
const mockUseRouter = vi.fn();
vi.mock('next/router', () => ({
  useRouter: () => mockUseRouter(),
}));

describe('AppHeader navigation', () => {
  it('renders brand and navigation links with active state on /', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });

    render(<AppHeader />);

    expect(screen.getByText('node grove')).toBeDefined();
    expect(screen.getByText('Explore')).toBeDefined();
    expect(screen.getByText('Timeline')).toBeDefined();
    expect(screen.getByText('Settings')).toBeDefined();

    const exploreLink = screen.getByText('Explore').closest('a');
    expect(exploreLink?.getAttribute('aria-current')).toBe('page');

    const timelineLink = screen.getByText('Timeline').closest('a');
    expect(timelineLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Timeline as active on /timeline route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/timeline' });

    render(<AppHeader />);

    const timelineLink = screen.getByText('Timeline').closest('a');
    expect(timelineLink?.getAttribute('aria-current')).toBe('page');

    const exploreLink = screen.getByText('Explore').closest('a');
    expect(exploreLink?.getAttribute('aria-current')).toBeNull();
  });

  it('marks Settings as active on /settings route', () => {
    mockUseRouter.mockReturnValue({ pathname: '/settings' });

    render(<AppHeader />);

    const settingsLink = screen.getByText('Settings').closest('a');
    expect(settingsLink?.getAttribute('aria-current')).toBe('page');
  });

  it('renders search trigger button and dispatches grove:openspotlight on click', () => {
    mockUseRouter.mockReturnValue({ pathname: '/' });
    const openSpotlightSpy = vi.fn();
    window.addEventListener('grove:openspotlight', openSpotlightSpy);

    render(<AppHeader />);

    const searchBtn = screen.getByTestId('header-search-button');
    expect(searchBtn).toBeDefined();

    searchBtn.click();
    expect(openSpotlightSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('grove:openspotlight', openSpotlightSpy);
  });
});
