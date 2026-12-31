import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import SpotlightSearch from './SpotlightSearch';
import type { TechConfig } from '@/config/techIcons';

const mockScan: Record<string, TechConfig> = {
  root: { label: 'root', kind: 'folder', color: '#fff', icon: null },
  react: { label: 'react', kind: 'dep', version: '18.2.0', color: '#61dafb', icon: 'react' },
  typescript: { label: 'typescript', kind: 'devDep', version: '4.9.5', color: '#3178c6', icon: 'typescript' },
  'script:build': { label: 'build', kind: 'file', command: 'next build', color: '#10b981', icon: 'script' },
  'tsconfig.json': { label: 'tsconfig.json', kind: 'config', color: '#fbbf24', icon: 'gear' },
  src: { label: 'src', kind: 'folder', color: '#fb923c', icon: 'folder' },
};

describe('SpotlightSearch', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('is closed by default', () => {
    render(<SpotlightSearch />);
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
  });

  it('opens on ⌘K or Ctrl+K keypress and closes on Escape', () => {
    render(<SpotlightSearch />);

    // Press ⌘K to open
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.getByTestId('spotlight-overlay')).toBeDefined();
    expect(screen.getByTestId('spotlight-input')).toBeDefined();

    // Press Escape to close
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
  });

  it('closes when clicking the circular close button', () => {
    render(<SpotlightSearch />);

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.getByTestId('spotlight-overlay')).toBeDefined();

    const closeBtn = screen.getByTestId('spotlight-close-button');
    expect(closeBtn).toBeDefined();
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
  });

  it('opens on starbloom:openspotlight custom event', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    expect(screen.getByTestId('spotlight-overlay')).toBeDefined();
  });

  it('populates and filters real graph nodes from starbloom:scandata', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    // Should list indexed items
    expect(screen.getByTestId('spotlight-item-react')).toBeDefined();
    expect(screen.getByTestId('spotlight-item-typescript')).toBeDefined();
    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();

    // Filter by query "script"
    const input = screen.getByTestId('spotlight-input');
    fireEvent.change(input, { target: { value: 'build' } });

    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();
  });

  it('navigates items with ArrowDown/ArrowUp and selects on Enter', () => {
    const selectNodeSpy = vi.fn();
    const inspectSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectNodeSpy);
    window.addEventListener('starbloom:inspect', inspectSpy);

    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');

    // Press ArrowDown to navigate to second item
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    // Press Enter to trigger selection
    fireEvent.keyDown(input, { key: 'Enter' });

    // Should dispatch selectnode to initiate 3D orbital camera flight
    expect(selectNodeSpy).toHaveBeenCalledTimes(1);
    expect(inspectSpy).toHaveBeenCalledTimes(1);

    // Modal should close after selection
    expect(screen.queryByTestId('spotlight-overlay')).toBeNull();

    window.removeEventListener('starbloom:selectnode', selectNodeSpy);
    window.removeEventListener('starbloom:inspect', inspectSpy);
  });

  it('clicks on item to dispatch starbloom:selectnode and starbloom:inspect', () => {
    const selectNodeSpy = vi.fn();
    const inspectSpy = vi.fn();
    window.addEventListener('starbloom:selectnode', selectNodeSpy);
    window.addEventListener('starbloom:inspect', inspectSpy);

    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    const reactItem = screen.getByTestId('spotlight-item-react');
    fireEvent.click(reactItem);

    expect(selectNodeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { nodeId: 'react' },
      }),
    );
    expect(inspectSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: expect.objectContaining({ type: 'package', name: 'react' }),
      }),
    );

    window.removeEventListener('starbloom:selectnode', selectNodeSpy);
    window.removeEventListener('starbloom:inspect', inspectSpy);
  });

  it('shows empty state when no items match the query', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');
    fireEvent.change(input, { target: { value: 'non-existent-lib-xyz' } });

    expect(screen.getByTestId('spotlight-empty-state')).toBeDefined();
    expect(screen.getByText(/No matching nodes found for/)).toBeDefined();
  });

  it('filters items when clicking category tabs', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    // Check tabs exist
    expect(screen.getByTestId('spotlight-tab-all')).toBeDefined();
    expect(screen.getByTestId('spotlight-tab-dep')).toBeDefined();
    expect(screen.getByTestId('spotlight-tab-script')).toBeDefined();

    // Click Scripts tab
    const scriptsTab = screen.getByTestId('spotlight-tab-script');
    fireEvent.click(scriptsTab);

    // Only scripts should be visible
    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();
    expect(screen.queryByTestId('spotlight-item-typescript')).toBeNull();

    // Click All tab
    const allTab = screen.getByTestId('spotlight-tab-all');
    fireEvent.click(allTab);

    expect(screen.getByTestId('spotlight-item-react')).toBeDefined();
    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();
  });

  it('filters items via @ prefix in query and cycles layers on Tab key', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');

    // Type prefix "@deps"
    fireEvent.change(input, { target: { value: '@deps react' } });

    expect(screen.getByTestId('spotlight-item-react')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-typescript')).toBeNull();
    expect(screen.queryByTestId('spotlight-item-script:build')).toBeNull();

    // Clear and press Tab to cycle layers
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(input, { key: 'Tab' });

    // Next layer after 'all' is 'dep'
    expect(screen.getByTestId('spotlight-tab-dep').getAttribute('aria-selected')).toBe('true');
  });

  it('filters items via colon-style prefixes (with or without space)', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    const input = screen.getByTestId('spotlight-input');

    fireEvent.change(input, { target: { value: 'dep:react' } });
    expect(screen.getByTestId('spotlight-item-react')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-typescript')).toBeNull();
    expect(screen.queryByTestId('spotlight-item-script:build')).toBeNull();

    fireEvent.change(input, { target: { value: 'dev: type' } });
    expect(screen.getByTestId('spotlight-item-typescript')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();

    fireEvent.change(input, { target: { value: 'script:build' } });
    expect(screen.getByTestId('spotlight-item-script:build')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();

    fireEvent.change(input, { target: { value: 'config:' } });
    expect(screen.getByTestId('spotlight-item-tsconfig.json')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();
    expect(screen.queryByTestId('spotlight-item-src')).toBeNull();

    fireEvent.change(input, { target: { value: 'folder:src' } });
    expect(screen.getByTestId('spotlight-item-src')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-tsconfig.json')).toBeNull();

    fireEvent.change(input, { target: { value: 'dir:src' } });
    expect(screen.getByTestId('spotlight-item-src')).toBeDefined();
    expect(screen.queryByTestId('spotlight-item-react')).toBeNull();

    fireEvent.change(input, { target: { value: 'unknown:xyz' } });
    expect(screen.getByTestId('spotlight-empty-state')).toBeDefined();
  });

  it('resets layer filter from empty state reset button', () => {
    render(<SpotlightSearch />);

    act(() => {
      window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
      window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
    });

    // Click Configs tab
    const configsTab = screen.getByTestId('spotlight-tab-config');
    fireEvent.click(configsTab);

    const input = screen.getByTestId('spotlight-input');
    fireEvent.change(input, { target: { value: 'not-a-config' } });

    const resetButton = screen.getByTestId('spotlight-reset-filter');
    expect(resetButton).toBeDefined();

    fireEvent.click(resetButton);

    // Should reset active layer to 'all'
    expect(screen.getByTestId('spotlight-tab-all').getAttribute('aria-selected')).toBe('true');
  });

  it('includes active git ref when inspecting a config/file item and stops Escape propagation', () => {
    const inspectSpy = vi.fn();
    const bubbleEscapeSpy = vi.fn();
    window.addEventListener('starbloom:inspect', inspectSpy);
    window.addEventListener('keydown', bubbleEscapeSpy);

    try {
      render(<SpotlightSearch />);

      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:scandata', { detail: mockScan }));
        window.dispatchEvent(new CustomEvent('starbloom:branchchange', { detail: { ref: 'feature/test' } }));
        window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
      });

      const configItem = screen.getByTestId('spotlight-item-tsconfig.json');
      fireEvent.click(configItem);

      expect(inspectSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({ type: 'file', path: 'tsconfig.json', ref: 'feature/test' }),
        }),
      );

      act(() => {
        window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
      });
      expect(screen.getByTestId('spotlight-overlay')).toBeDefined();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByTestId('spotlight-overlay')).toBeNull();
      expect(bubbleEscapeSpy).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('starbloom:inspect', inspectSpy);
      window.removeEventListener('keydown', bubbleEscapeSpy);
    }
  });

  it('indexes root package.json even when its scan kind is group', () => {
    const inspectSpy = vi.fn();
    window.addEventListener('starbloom:inspect', inspectSpy);
    try {
      render(<SpotlightSearch />);
      act(() => {
        window.dispatchEvent(
          new CustomEvent('starbloom:scandata', {
            detail: {
              ...mockScan,
              'package.json': { label: 'package.json', kind: 'group', color: '#38bdf8' },
            },
          }),
        );
        window.dispatchEvent(new CustomEvent('starbloom:openspotlight'));
      });

      fireEvent.change(screen.getByTestId('spotlight-input'), { target: { value: 'package.json' } });
      const pkgItem = screen.getByTestId('spotlight-item-package.json');
      fireEvent.click(pkgItem);
      expect(inspectSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({ type: 'file', path: 'package.json', ref: 'WORKTREE' }),
        }),
      );
    } finally {
      window.removeEventListener('starbloom:inspect', inspectSpy);
    }
  });
});
