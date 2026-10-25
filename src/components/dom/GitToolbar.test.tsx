import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GitToolbar, { GitMenu } from './GitToolbar';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

describe('GitToolbar and GitMenu', () => {
  const defaultStatus = {
    remote: {
      name: 'origin',
      label: 'github.com/allegretti/node-grove',
      webUrl: 'https://github.com/allegretti/node-grove',
    },
    ahead: 0,
    behind: 0,
    available: true,
    user: { name: 'Daniel Allegretti', email: 'dan@example.com', username: 'allegretti' },
  };

  const branches = { local: ['main', 'feature'], remote: ['origin/main'] };

  it('renders secondary navigation toolbar with GlobalNav tabs', () => {
    render(<GitToolbar branches={branches} status={defaultStatus} offline={false} />);

    // Renders navigation tabs
    expect(screen.getByText('Project')).toBeDefined();
    expect(screen.getByText('Timeline')).toBeDefined();
    expect(screen.getByText('Settings')).toBeDefined();
  });

  it('renders GitMenu user chip button and opens unified popover on click', () => {
    render(<GitMenu branches={branches} status={defaultStatus} offline={false} />);

    // Renders user handle in chip button
    expect(screen.getByText('allegretti')).toBeDefined();

    // Popover is closed initially
    expect(screen.queryByLabelText('Branch')).toBeNull();
    expect(screen.queryByLabelText('Diff')).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();

    const userButton = screen.getByRole('button', { name: /user menu for @allegretti/i });
    expect(userButton.getAttribute('aria-expanded')).toBe('false');

    // Click to open
    fireEvent.click(userButton);
    expect(userButton.getAttribute('aria-expanded')).toBe('true');

    const menu = screen.getByRole('menu');
    expect(menu).toBeDefined();

    // First item: link to repository
    const repoItem = screen.getByRole('menuitem', { name: /repository/i });
    expect(repoItem.getAttribute('href')).toBe('https://github.com/allegretti/node-grove');

    // Second item: link to user profile
    const profileItem = screen.getByRole('menuitem', { name: /github profile/i });
    expect(profileItem.getAttribute('href')).toBe('https://github.com/allegretti');

    // Clicking an item closes menu
    fireEvent.click(repoItem);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes dropdown menu on Escape key press', () => {
    render(<GitMenu branches={branches} status={defaultStatus} offline={false} />);

    const userButton = screen.getByRole('button', { name: /user menu for @allegretti/i });
    fireEvent.click(userButton);
    expect(screen.getByRole('menu')).toBeDefined();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes dropdown menu on click outside', () => {
    render(
      <div>
        <div data-testid='outside'>Outside element</div>
        <GitMenu branches={branches} status={defaultStatus} offline={false} />
      </div>,
    );

    const userButton = screen.getByRole('button', { name: /user menu for @allegretti/i });
    fireEvent.click(userButton);
    expect(screen.getByRole('menu')).toBeDefined();

    fireEvent.pointerDown(screen.getByTestId('outside'));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
