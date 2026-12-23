import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GitMenu } from './GitMenu';
import { resetDiffSelectorState } from './DiffSelector';

vi.mock('next/router', () => ({
  useRouter: () => ({ query: {} }),
}));

describe('GitMenu', () => {
  const defaultStatus = {
    remote: {
      name: 'origin',
      label: 'github.com/allegretti/starbloom',
      webUrl: 'https://github.com/allegretti/starbloom',
    },
    ahead: 0,
    behind: 0,
    available: true,
    user: { name: 'Daniel Allegretti', email: 'dan@example.com', username: 'allegretti' },
  };

  const branches = { local: ['main', 'feature'], remote: ['origin/main'] };

  it('renders GitMenu user chip button and opens unified popover on click', () => {
    render(<GitMenu branches={branches} status={defaultStatus} offline={false} />);

    // Renders user handle in tooltip
    const userButton = screen.getByRole('button', { name: /user menu for @allegretti/i });
    expect(userButton.getAttribute('title')).toBe('@allegretti');
    expect(userButton.getAttribute('aria-expanded')).toBe('false');

    // Popover is closed initially
    expect(screen.queryByLabelText('Branch')).toBeNull();
    expect(screen.queryByLabelText('Diff')).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();

    // Click to open
    fireEvent.click(userButton);
    expect(userButton.getAttribute('aria-expanded')).toBe('true');

    // First section: GITHUB USER with inline user details
    expect(screen.getByText('GITHUB USER')).toBeDefined();
    expect(screen.getByText('Daniel Allegretti')).toBeDefined();
    expect(screen.getByText('@allegretti')).toBeDefined();

    const profileLink = screen.getByRole('link', { name: /daniel allegretti/i });
    expect(profileLink.getAttribute('href')).toBe('https://github.com/allegretti');

    const menu = screen.getByRole('menu');
    expect(menu).toBeDefined();

    // Repository link at bottom of dropdown
    const repoItem = screen.getByRole('menuitem', { name: /repository/i });
    expect(repoItem.getAttribute('href')).toBe('https://github.com/allegretti/starbloom');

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

  it('renders No Git chip and popover when project is not a git repository', () => {
    const noGitStatus = {
      isGit: false,
      remote: null,
      ahead: 0,
      behind: 0,
      available: false,
      user: null,
    };
    render(<GitMenu branches={{ isGit: false, local: [], remote: [] }} status={noGitStatus} offline={false} />);

    expect(screen.getByText('Local (No Git)')).toBeDefined();

    const noGitButton = screen.getByRole('button', { name: /Local Directory/i });
    fireEvent.click(noGitButton);

    expect(screen.getByText('No Git repository detected')).toBeDefined();
    expect(screen.getByText(/git init && git add/)).toBeDefined();
    expect(screen.getByText(/3D tree, package inspection, scripts/)).toBeDefined();
  });

  it('renders multi-forge support correctly for GitLab remote', () => {
    const gitlabStatus = {
      remote: {
        name: 'origin',
        label: 'gitlab.com/acme/project',
        webUrl: 'https://gitlab.com/acme/project',
      },
      ahead: 1,
      behind: 0,
      available: true,
      user: { name: 'Sarah Connor', email: 'sarah@acme.com', username: 'sarahc' },
    };

    render(<GitMenu branches={branches} status={gitlabStatus} offline={false} />);

    const userButton = screen.getByRole('button', { name: /user menu for @sarahc/i });
    expect(userButton.getAttribute('title')).toBe('@sarahc');
    // Initials badge instead of avatar since GitLab does not provide public avatar URL
    expect(screen.getByText('SC')).toBeDefined();

    fireEvent.click(userButton);

    // Section 1: GITLAB USER
    expect(screen.getByText('GITLAB USER')).toBeDefined();
    expect(screen.getByText('Sarah Connor')).toBeDefined();
    expect(screen.getByText('@sarahc')).toBeDefined();

    const profileLink = screen.getByRole('link', { name: /sarah connor/i });
    expect(profileLink.getAttribute('href')).toBe('https://gitlab.com/sarahc');

    // Repository link: Repository (GitLab)
    const repoItem = screen.getByRole('menuitem', { name: /repository \(gitlab\)/i });
    expect(repoItem.getAttribute('href')).toBe('https://gitlab.com/acme/project');
  });

  it('renders clean fallback in GitMenu when local repo has no remote configured', () => {
    const localOnlyStatus = {
      isGit: true,
      remote: null,
      ahead: 0,
      behind: 0,
      available: false,
      user: { name: 'Local Dev', email: 'dev@localhost', username: null },
    };

    render(
      <GitMenu branches={{ isGit: true, local: ['main'], remote: [] }} status={localOnlyStatus} offline={false} />,
    );

    const userButton = screen.getByRole('button');
    fireEvent.click(userButton);

    // Section 1 shows user name
    expect(screen.getByText('Local Dev')).toBeDefined();
    // Section 3 shows Local repository (no remote configured)
    expect(screen.getByText('Local repository (no remote configured)')).toBeDefined();
    // Section 5 repository link is absent since repoUrl is null
    expect(screen.queryByRole('menuitem', { name: /repository/i })).toBeNull();
  });

  it('keeps I shortcut and diff result tracking active while dropdown is closed', () => {
    resetDiffSelectorState();
    const isolateSpy = vi.fn();
    window.addEventListener('starbloom:diffisolate', isolateSpy);
    try {
      render(<GitMenu branches={branches} status={defaultStatus} offline={false} />);

      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:diffresult', {
            detail: { baseRef: 'main', added: 2, removed: 0, modified: 1 },
          }),
        );
      });

      fireEvent.keyDown(window, { key: 'i' });
      expect(isolateSpy).toHaveBeenCalledWith(expect.objectContaining({ detail: { isolate: true } }));
    } finally {
      window.removeEventListener('starbloom:diffisolate', isolateSpy);
      resetDiffSelectorState();
    }
  });

  it('displays the active branch chip and diff badge on the GitMenu trigger', () => {
    resetDiffSelectorState();
    try {
      render(<GitMenu branches={branches} status={defaultStatus} offline={false} />);
      expect(screen.getByTestId('git-menu-branch').textContent).toContain('Working Tree');
      expect(screen.queryByTestId('git-menu-diff-badge')).toBeNull();

      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:diffresult', {
            detail: { baseRef: 'origin/main', added: 2, removed: 1, modified: 3 },
          }),
        );
      });
      expect(screen.getByTestId('git-menu-diff-badge').textContent).toContain('6');

      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:branchchange', { detail: { ref: 'feature' } }));
      });
      expect(screen.getByTestId('git-menu-branch').textContent).toContain('feature');
      expect(screen.queryByTestId('git-menu-diff-badge')).toBeNull();
    } finally {
      resetDiffSelectorState();
    }
  });
});
