import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GitToolbar from './GitToolbar';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

describe('GitToolbar', () => {
  it('renders repository toolbar with selectors, user chip and github link', () => {
    const branches = { local: ['main', 'feature'], remote: ['origin/main'] };
    const status = {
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

    render(<GitToolbar branches={branches} status={status} offline={false} />);

    // Renders user handle
    expect(screen.getByText('allegretti')).toBeDefined();

    // Renders repo link
    expect(screen.getByText('github.com/allegretti/node-grove')).toBeDefined();

    // Selectors are mounted
    expect(screen.getByLabelText('Branch')).toBeDefined();
    expect(screen.getByLabelText('Diff')).toBeDefined();
  });
});
